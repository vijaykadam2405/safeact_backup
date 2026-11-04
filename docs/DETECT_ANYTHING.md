# Detect Anything — open-vocabulary discovery

Component C10 of the platform plan. Lets a client describe something in words
and get a deployable detector, without us running a labelling project.

Researched 2026-10-21. Design, not yet built.

---

## What the client does

1. Types what they want: *"spilled grout"*, *"missing anchor bolt"*, *"ladder not tied off"*.
2. Picks cameras and a time window.
3. Reviews a queue of candidate boxes — accept, reject, adjust.
4. Gets a model, offered to those cameras.

What they never do is describe a class to us in a meeting, wait three weeks,
and get a model trained on somebody else's idea of what they meant.

---

## The stack

The field settled in 2026 around five open-vocabulary models. Only some are
usable for us, and licence decides as much as accuracy.

| model | role here | licence |
|---|---|---|
| **Grounding DINO** | the accuracy ceiling for text-to-box | Apache-2.0 |
| **OWLv2** | faster second opinion where DINO is unsure | Apache-2.0 |
| **SAM 2** | boxes to masks, for defect-shaped things with no crisp edge | Apache-2.0 |
| **Florence-2** | multi-task fallback: captioning, grounding, region proposal | MIT |
| **RF-DETR** | the **student** we actually deploy | Apache-2.0 |

**YOLO-World is excluded.** It is the obvious candidate and it ships under
Ultralytics AGPL, the same reason we dropped Ultralytics everywhere else.

**Why RF-DETR as the student** rather than deploying the teacher: Grounding
DINO is far too heavy to run on 30 live cameras, and the open-vocabulary models
are unpredictable on a narrow domain in a way a fine-tuned detector is not.
RF-DETR leads the RF100-VL domain-transfer benchmark, which measures exactly
this — adapting to a new domain from few labels — and it is already the
architecture behind every production model we have.

This teacher-to-student pattern is the same one Autodistill popularised; we are
not inventing it, we are putting a review step and a promotion gate in it.

---

## Pipeline

Two stages, and the split matters: **everything up to the annotations is about
finding the right frames to show a human. Only then does anything train.**

```
STAGE 1 — get good annotations out of footage we already hold
  describe ──► time window ──► candidate frames ──► de-duplicate ──►
  box proposals ──► human in the loop ──► final annotations

STAGE 2 — turn annotations into a deployable model
  train RF-DETR-Nano ──► gate on a held-out split ──► promote to the registry
```

### 1 · Describe
Free text, a class name, and whether the thing is an object (box) or a texture
(mask). Texture routes through SAM 2 and trains a patch classifier rather than
a detector, which is what the concrete work already does.

### 2 · Time window
**The client says when.** They know their own plant: "the grout spills happen
during the morning pour, roughly 06:00 to 09:00" is worth more than any
sampling heuristic we could write, and it cuts the search space by an order of
magnitude before a single GPU cycle is spent.

Input is a date range, a time-of-day window, and the cameras. The harvester
only looks inside it.

### 3 · Candidate frames
Pull frames from recorded footage inside that window. Decode at a low rate —
there is no reason to extract 25 fps of a scene that changes over minutes.

### 4 · De-duplicate — before a human sees anything
Compare every candidate against every other and drop the near-identical.
**This step is not optional and it goes before review, not after.**

The method is the one already written and proven on ConViD:

- **dHash** each frame, 8x8, and compare by Hamming distance
- link frames below the distance threshold, and link frames close in time from
  the same camera
- union-find the links into scenes, then keep the best frame per scene

> On ConViD, 1,635 images turned out to be **344 distinct surfaces**. The patch
> classifier first read 99.7% accuracy; the honest figure was 88.5%. The whole
> gap was near-duplicates landing on both sides of the split.

A fixed camera pointed at a slow process is a near-duplicate generator, so this
is the single step that decides whether the final number means anything. Doing
it before review also respects the reviewer: nobody should be asked to draw the
same box two hundred times.

`prepare_grouped.py` and `leakcheck.py` on `.66` already implement this and can
be lifted directly.

### 5 · Box proposals
Run Grounding DINO over the surviving frames. Where its score sits in the
uncertain band, ask OWLv2 and keep where the two agree. SAM 2 turns boxes into
masks for texture classes.

Batch GPU work, out of shift hours, on the plant appliance or the Ada.

### 6 · Human in the loop
The reviewer gets **frames with proposals already drawn**, and accepts, rejects
or adjusts. Adjustment matters: a teacher that systematically clips the bottom
of an object teaches the student to do the same, and accept/reject alone cannot
correct it.

Queue order is by uncertainty, not by score. Showing a reviewer the hundred
most confident proposals teaches the model nothing it did not already know.

The scene grouping from step 4 carries through to the split, so a frame and its
near-twin can never land on opposite sides.

### 7 · Train
Fine-tune RF-DETR-Nano on the final annotations, warm-started from the nearest
existing SafeAct model rather than from COCO where one exists.

### 8 · Gate
Evaluate on the held-out, scene-grouped split. Promotion needs a floor on
recall and precision for the class, plus a human sign-off.

**Accuracy is used here and only here.** It decides promotion; it is still
never rendered anywhere in the operator product.

### 9 · Promote
Insert an `MLModel` row and a `Capability` row, origin `discovered`. The
derived-availability rule does the rest: the capability appears, un-greyed, on
every camera the client picks. No deploy, no code change — already proven by
moving `weld-defect` from absent to available and watching Defects go 2/8 to
3/8.

## Where it sits in the product

Discovery is not a seventh detection module. Modules answer "what should this
camera look for"; this answers "how do we make a new thing to look for". It
touches the product in four places and owns none of them outright.

### 1 · Entry — plant level, `/site/:id/discover`

A discovery run starts at a **plant**, because that is where the footage and
the cameras are, and because the client supplying the time window is a plant
person who knows when the morning pour happens.

In the rail it belongs under a new **Build** group, below Detection modules
and above Reference — adjacent to the modules it will feed, but visibly not
one of them.

### 2 · Work — the review queue, `/review`

The reviewer is frequently a different person who does nothing else: the
`annotator` role already exists in the backend and carries exactly one
permission, `discovery:review`. That role should land on the queue at login
and never see a command deck.

So the queue gets its own route rather than living inside the studio page, and
it spans plants: one reviewer may clear work for several sites.

### 3 · Output — a capability inside an existing module

**This is the important one.** A promoted detector does not create a parallel
system. At describe time the client picks which module the new thing belongs
to — "spilled grout" goes into Defects, "ladder not tied off" into PPE — and
promotion inserts an ordinary `Capability` row there.

Everything then comes free: camera assignment, the capacity budget, triggers,
alarm routing, the evidence library. A discovered detector is configured with
the same checkbox as `helmet`, because by the time it reaches an operator
there is no useful difference between them.

Where nothing fits, it lands in a **Custom detections** module, which is just
another module row.

### 4 · Record — the model registry

The promoted model appears in the registry like any other, tagged
`origin: discovered`. The backend already models this — `Origin.DISCOVERED` in
`app/models/registry.py`.

The registry is also where somebody at head office answers "what did Chakan
teach it last month, and can Wada use that too".

### Scope: starts at a plant, becomes a fleet asset

Harvesting is per plant. The resulting model is **global**, like every other
model — whether it is deployed is per site, which is what
`SiteModelDeployment` is for. A detector trained on Chakan's grout spills is
offered to Wada as soon as it promotes, and Wada decides whether to switch it
on.

## Where it runs

Discovery is **batch and bursty**; live inference is **continuous**. They have
no business sharing a budget.

- Proposal and training run out of shift, on the plant appliance or the Ada.
- Neither `open-vocab-detector` (3.5) nor `promptable-segmenter` (2.8) may ever
  be assigned to a live camera. Those cost units are in the registry so the
  budget maths stays honest about what a discovery run consumes, not so they
  can be switched on.
- Only the distilled student, at roughly 0.6 units, reaches a live pipeline.

---

## What will go wrong

Worth stating before building, because each has a cheap mitigation and an
expensive discovery.

- **Vague prompts.** "Unsafe behaviour" returns noise. Constrain to things with
  a visual referent, and show the client their own proposals early so a bad
  prompt dies in minutes.
- **The client approves near-duplicates.** Handled by scene grouping, above.
- **Class collision.** A discovered "helmet" competing with D2's helmet. Check
  the new class against existing vocabularies at describe time.
- **Too few positives.** Rare events are exactly what clients want to detect
  and exactly what the cameras have not recorded. Give the queue a running
  count and an honest "not enough yet" rather than training on 40 boxes.
- **Teacher bias inherited wholesale.** Grounding DINO misses what it was never
  pretrained on, and the student cannot recover what the teacher never
  proposed. The human queue is the only correction, which is why it accepts
  *adjusted* boxes and not just accept/reject.

---

## Build order

Stage 1 first, and most of the work is there.

1. **Harvester** — time window in, candidate frames out. No models involved.
2. **De-duplicator** — port `prepare_grouped.py` and `leakcheck.py` from `.66`.
   Stage 1 is worthless without it.
3. **Proposal service** — Grounding DINO on the Ada, batch, results to the
   object store.
4. **Review queue** — in-app against the Label Studio already running on `.61`.
   In-app is the better product; Label Studio is free today.
5. **Training and the gate.**
6. **Promotion into the registry.**

Steps 2 and 4 decide the quality of the result. Steps 3 and 5 are plumbing
around models that already exist.

---

Sources consulted: [Roboflow, best object detection models
2026](https://blog.roboflow.com/best-object-detection-models/) ·
[Open-vocabulary detection comparison](https://www.forasoft.com/learn/ai-for-video-engineering/articles-ai/open-vocabulary-detection-grounding-dino-florence-2-rtdetr-rfdetr)
· [Grounding DINO 1.5](https://arxiv.org/pdf/2405.10300)
