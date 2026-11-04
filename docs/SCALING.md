# FINAL VERDICT -- cameras per box

Workload: PPE, single-pass pass 1 (`PPE_MODEL=pgie`), 1080p HEVC, DeepStream.
Spark figures are MEASURED on an idle DGX Spark. Ada figures are EXTRAPOLATED -- see caveat.

| configuration | Spark (measured) | Ada, 3 GPUs (extrapolated) | what binds |
|---|---|---|---|
| 1 fps live + 6 fps pass 2 | **~100** | ~150 | Spark: compute. Ada: network |
| 2 fps live + 8 fps pass 2 | **~55** | ~100 | Spark: compute. Ada: network |
| 5 fps live, no pass 2 | **~40** | ~100 | both: compute + decode |

Per single RTX 4500 Ada GPU, divide the Ada column by 3: ~50 / ~33 / ~33.

## What these rest on (Spark, all measured on an idle box)

| config | cams | delivered | inference/s | GPU |
|---|---|---|---|---|
| `decode_key`, 1s GOP | 64 | 0.99 fps | 63.4 | **43%** |
| `decode_key`, 1s GOP | 128 | 1.08 fps | 138.5 | ~90% |
| `decode_key`, 2s GOP | 64 | 0.53 fps | 34.1 | 20% |
| `drop-frame-interval=5` | 16 | 4.94 fps | 79.1 | 35% |
| `decode_all` + `interval=4` | 24 | 3.77 fps (missed 5) | 90.4 | 96% |

1 fps scales linearly: 0.53 fps -> 20%, 0.99 fps -> 43%. 2 fps is 2x that, so 64 cams at
2 fps lands near 86% and leaves too little for an 8 fps second pass -- hence ~55.

## Required settings per configuration

| configuration | decoder | camera GOP | nvinfer |
|---|---|---|---|
| 1 fps | `dec-skip-frames=2` | **1 second** | `interval=0` |
| 2 fps | `dec-skip-frames=2` | **0.5 second** | `interval=0` |
| 5 fps | `drop-frame-interval=5` | unchanged | `interval=0` |

5 fps cannot use `decode_key`: it would need a 0.2s GOP, which is absurd on bitrate. It falls
back to full decode + `drop-frame-interval`, which is why it is the most expensive per camera
(2.5x the cost per camera of the 1 fps config).

## Why the Ada column is weaker evidence

There is NO DeepStream image on the Ada and none of these configs has been run there. The
column is scaled from native PyTorch microbenchmarks (Ada 140.7 fps vs Spark 169.3 fps
full-frame, so 0.83x per GPU) multiplied by 3 GPUs. Three things could invalidate it:

  - 3-GPU scaling is unverified; DeepStream needs one pipeline per GPU and that is untested
  - the Ada's NVDEC capacity was never measured (the Spark's ~990 fps ceiling may not transfer)
  - in practice the Ada's GPUs are shared with other users

Treat Ada as indicative. Build the x86 image and measure before quoting it to a customer.

## Two limits that bite before compute does

**Network.** ~3.8 Mbps/camera measured on the wire (2.83 Mbps file bitrate plus RTSP/TCP
overhead). A 1 Gbps link carries ~184 cameras at a sane 70% utilisation. The Spark numbers
above are all under that, so the Spark is compute-bound. The Ada's 3 GPUs have more compute
than its single 1 Gbps NIC can feed, which is why its column says "network".

A 1s GOP raised bitrate 67% in our test (2.83 -> 4.74 Mbps), which would cut the network
ceiling to ~109 cameras. BUT that test re-encoded at constant quality; a real camera set to
CBR holds bitrate and loses a little per-frame quality instead. **Check the cameras' rate
control mode before believing the +67%** -- on CBR it largely disappears.

**One pipeline process tops out at 128 cameras.** 192 sources all attached and the pipeline
reached PLAYING, but no buffer ever reached the probe. Past 128, shard into multiple pipeline
processes on the same GPU (untested, but there was 33% idle GPU at 128 so it should hold).
Also raise the container's file-descriptor limit (`--ulimit nofile=65536`) past ~64 cameras,
or startup dies on "Too many open files".

# Scaling past 15 cameras per box

Measured baseline: **15 cameras** (Spark GB10) and **12 per GPU** (RTX 4500 Ada) for PPE at
1 fps live with 20% reserved for pass 2. This document is the plan to move that by an order
of magnitude, ordered by measured or literature-backed return.




## Is 80 cameras in reach? Two ceilings

Scaling single-pass to 64 cameras on the idle Spark exposes a second wall. Both ceilings below
are measured with publisher health verified across the sample window.

| cameras | interval | inference/s | decode fps | stream fps | publishers |
|---|---|---|---|---|---|
| 32 | 11 (~2 fps) | 57.0 | 684 | 21.4 / 25 | ok |
| 48 | 11 | 57.1 | 685 | 14.3 / 25 | ok |
| 64 | 11 | 56.2 | 674 | 10.5 / 25 | 64 alive, host cpu 15% |
| 64 | **95 (~0.26 fps)** | 10.3 | **988** | 15.4 / 25 | **64 -> 64 -> 64** |

  - **INFERENCE ceiling ~57 forwards/s.** Identical at 32, 48 and 64 cameras. Past ~32 the box
    does no more work, it just falls further behind real time.
  - **DECODE/pipeline ceiling ~990 fps of 1080p.** The 674-685 figures were inference
    backpressure: throttling inference 8x lifted decode to 988, where it stops. GPU stayed at
    95-96% while inference ran at only 10/s, so the silicon is busy decoding and moving
    frames, not inferring. ~990 fps is ~40 cameras at a full 25 fps source.

This supersedes the earlier "decode is not the bottleneck" finding, which was measured at
16-32 cameras and is correct only below ~38.

### The answer (superseded by Lever 0 -- see above)

The analysis below assumes full decoding. With `dec-skip-frames=2` the decode wall is removed
entirely and 64 cameras fit in 18% of the box at the camera's key-frame rate. Kept for the
reasoning about the two ceilings.

**Not at 1080p25 with full decode. Yes at a reduced source frame rate, or with decode_key.**

80 cameras at 25 fps demands 2000 fps of decode against ~990 -- 2x short, and thinning
inference does not help, because DeepStream decodes every frame regardless of `interval`.

| requirement | why | cost |
|---|---|---|
| source at ~8-12 fps | 80 x 8 = 640 fps decode, inside the 990 ceiling | a camera setting, free |
| live inference ~0.5 fps/cam | 80 x 0.5 = 40/s, inside 57 (45.6 after reserve) | one event noticed per 2s |

Both fit the two-pass design: pass 1 only has to NOTICE, and pass 2 re-scores the recorded
clip at 8 fps from the full-rate video smart record kept. A violation lasting over two seconds
is still caught.

Dropping to the 704x576 sub-stream is the other route to the decode budget (~7x fewer pixels)
but it is the wrong one: at that resolution people classify as `blur_person` and are never
PPE-checked. Lower frame rate at full resolution preserves the product; lower resolution
destroys it.

### Measurement protocol, learned the hard way

An earlier version of this test reported the same ~966 fps from a run whose ffmpeg publishers
had all died mid-window (`publishers 0, gpu 0%`), killed by a cleanup issued while the run was
still in flight. The number happened to be right; the evidence was worthless. Every capacity
run now samples publisher count before AND after the window and prints all three, so a
collapsing source set cannot pass as a result.

## Measured on an IDLE Spark (.66), 2026-10-12

A second DGX Spark was available with nothing running on it (GB10, 0% util, no GPU
processes). The DeepStream image was copied over and the same pipeline, models and office
clips were used. These are the first camera numbers not taken on a contended box.

1080p HEVC office streams, live pass at interval=11 (~2 fps on a 25 fps source):

| config | cameras | stream fps | decode | inference/s | GPU util |
|---|---|---|---|---|---|
| cascade (`PPE_MODEL=rfdetr`) | 16 | 16.6 / 25 — dropping 34% | 265 fps | 22.1 | 95% |
| single-pass (`PPE_MODEL=pgie`) | 16 | **24.9 / 25 — no drop** | 398 fps | 33.2 | **39%** |
| single-pass | 32 | 21.4 / 25 — dropping 14% | 684 fps | 57.0 | ~100% |
| single-pass | 48 | 14.3 / 25 — dropping 43% | 685 fps | 57.1 | ~100% |

Inference rate is identical at 32 and 48 cameras (57.0 vs 57.1/s) while the stream rate
collapses. That flat line IS the ceiling: beyond ~32 cameras the box does no more work, it
just falls further behind real time. Decode also plateaus at ~685 fps, confirming once more
that decode is not the constraint -- it stops rising only because inference stops consuming.

Single-pass raises the inference ceiling from ~22/s to ~57-60/s — a **2.6x** gain, which
matches the 2.4x per-frame cost reduction measured independently on the D2 plant split. The
two measurements were taken by completely different methods and agree, which is the main
reason to trust either.

Saturation is pinned: the hard ceiling is **~57 inferences/s**, reached between 32 and 48
cameras. Usable figures with 20% held for pass 2:

| live rate | cascade | single-pass |
|---|---|---|
| 2 fps | ~12 | **~23** |
| 1 fps | ~24 | **~46** |

The earlier contaminated runs on .61 reported ~24 inferences/s for BOTH configs, which is
what measuring someone else's leftover GPU looks like: the ceiling did not move no matter
how much work was removed, because the ceiling was never ours.

## Measurement hazard: the Spark is not idle

Every DeepStream camera-capacity number taken on 2026-10-12 is invalid as a per-box figure.
With no SafeAct process running at all, `nvidia-smi` reported **96% utilisation**:

    62,418 MiB  VLLM::EngineCore
     4,208 MiB  geoloc.cli pano-feats
       723 MiB  serve_demo.py --port 8130   (the colleague's pipeline)
       447 MiB  uvicorn tools.serve_models

The tell was that cascade-at-16-cameras and single-pass-at-32-cameras both converged on
~22-24 inferences/s. Removing the entire secondary GIE did not move the ceiling, because the
ceiling was never ours — we were measuring the slice vLLM left behind. Utilisation read 95%
even at four cameras.

What survives:
  - the ACCURACY results (D2, both splits) -- those ran on Ada GPU 2 at 2% load, clean
  - the PyTorch microbenchmarks taken while the Spark read 0% util (full-frame 169.3 fps,
    cascade 25.1 fps)
  - the Ada per-GPU numbers (GPU 2, clean): full-frame 140.7 fps, cascade 19.4 fps

What does not: every DeepStream per-camera figure, and the 15-camera headline derived from it.

Before quoting any camera count, stop vLLM and the geoloc job, confirm `nvidia-smi` reads
near 0%, and re-run. On a quiet GPU the single-pass full-frame cost (12.0 ms/img measured on
D2 plant) implies roughly 80-110 cameras per GPU at 1 fps before DeepStream overhead -- which
is the number worth measuring properly.

## Where the time actually goes

Three candidate bottlenecks, all tested:

| suspect | verdict | evidence |
|---|---|---|
| video decode | **not the bottleneck** | 391 fps of 1080p HEVC sustained on 16 cameras with inference throttled; NVDEC handles 250+ 1080p streams per engine |
| GPU memory | **not the bottleneck** | 2,983 MiB for a 4-camera pipeline, 3,299 MiB for 8, on a 121 GB box |
| inference | **this is the wall** | 24 cascade inferences/s ceiling; 95% util at 16 cameras |

And within inference, one thing dominates: the **per-person crop cascade**. It costs 6.7-8x a
single full-frame pass because every detected person triggers another forward (two, with the
body-part model). Cost scales with occupancy, not resolution.

This kills one attractive idea up front: **dedicating a GPU to decode buys nothing.** Decode
is already ~2% of the budget and runs on fixed-function NVDEC silicon that the SMs do not
contend for. Splitting it off moves work that was never the problem.


## Lever 0: stop decoding frames we never look at  (measured: decode cost -> ~0)

`nvinfer`'s `interval` skips INFERENCE only. The decoder still decodes every frame, because
P/B frames reference earlier ones -- you cannot skip arbitrary frames of a compressed stream
without breaking the reference chain. That is why decode stayed pinned at ~990 fps however
hard inference was throttled, and why it became the wall past ~38 cameras.

`nvurisrcbin` exposes the decode-side control: **`dec-skip-frames`**
(0 decode_all, 1 decode_non_ref, 2 decode_key). `decode_key` skips the work rather than doing
it and discarding the result.

64 cameras, full 1080p25 source, publishers verified 64/64/64 throughout:

| config | delivered fps/cam | inference/s | GPU util |
|---|---|---|---|
| decode_all, interval=11 | 10.5 / 25 (dropping) | 56.2 | 95% |
| **decode_key, interval=0** | **0.54** | **34.6** | **18%** |

64 cameras now cost 18% of the box instead of saturating it, and 1017 of 1086 probe samples
carry detections, so the live pass is genuinely working rather than idling.

**The live frame rate becomes the camera's I-frame interval.** These cameras use a ~2s GOP,
giving 0.54 fps. For a 1 fps live pass, set the camera's I-frame interval to 1 second -- a
setting on the camera, not a code change.

**Pass 2 is untouched.** Smart record taps the ENCODED stream ahead of the decoder, so clips
remain full 25 fps no matter what the decoder skips. This is what makes the trade free: the
live pass sees one crisp I-frame per GOP, and the second pass still has every frame.

### Cost

Tracking degrades at 0.5-1 fps -- objects move a long way between frames, and
`config_tracker_lowfps.yml` was tuned for interval-based skipping, not for this. Re-tune
before relying on track continuity (counting, dwell, near-miss). Detection-only rules (PPE,
fire/smoke) are unaffected.

## Lever 1: pass 1 does not need the cascade  — VALIDATED, and better than expected

**Status: implemented. `PPE_MODEL=pgie`.**

The prediction was that single-pass would be cheaper but slightly worse, and that the gap
would be worst on plant footage where people are small. The measurement says the opposite:
the crop cascade is *both* more expensive *and* less accurate.

D2 test, 469 reviewed images (stock-heavy, large people):

| method | ms/img | worn-gear recall | violation recall | precision |
|---|---|---|---|---|
| cascade | 30.3 | 48.3% | 90.5% | 96.1% |
| single pass | 12.8 | **84.0%** | 89.6% | **97.4%** |

D2 plant-only split, 264 images, GT person height median 92px — the deployment case:

| method | ms/img | worn-gear recall | violation recall | precision |
|---|---|---|---|---|
| cascade | 28.8 | 35.0% | 84.9% | 87.6% |
| single pass | 12.0 | **84.7%** | 82.4% | **94.5%** |

So on the footage that matters: **2.4x cheaper, +49.7 pts worn-gear recall, +6.9 pts
precision, -2.5 pts violation recall.**

### Why the cascade loses

`d2_rfdetr_m_e200` is trained on **full frames**. Feeding it a person crop upscaled to 576
is out of distribution — a 92px-tall person becomes a 6x upscale of a blurry patch, stripped
of the scene context the model learned on. It then fails to recognise gear that is plainly
there, and a helmet it cannot see becomes a reported violation.

This also corrects an earlier conclusion of ours. The multi-view experiment found crops beat
frames (0.336 -> 0.536) — but that was a model **trained on crops**. The cascade only pays if
the model it feeds was trained for it. Ours was not, so every crop forward was spending
compute to make the answer worse.

Two consequences worth holding on to:

- The Apache-2.0 `d2_multiview_rfdetr` checkpoint (trained on frames + crops + mosaics, never
  exported to ONNX) is the model that would make a cascade worth running. Until it is wired,
  there is no reason to run one.
- The measured speedup depends on occupancy, because the cascade cost scales with people per
  frame: 2.4x on D2 plant (sparse), 8.05x on office frames at 5.7 people/frame. Busy scenes
  gain the most, which is also where capacity hurts most.

### The one real cost

Violation recall drops 2.5 pts (84.9% -> 82.4%). That is the number to watch: those are
violations pass 1 never flags, so pass 2 never sees them. It is a genuine loss, not something
pass 2 recovers. Against it: precision rises 6.9 pts, so pass 2 receives materially less
garbage, and the saved compute buys roughly 6x the cameras — which catches far more
violations in aggregate than 2.5 pts of per-frame recall loses.

## Lever 2: temporal filtering before the detector  (literature: 51-97% of frames)

Reducto (SIGCOMM '20) filters frames on cheap low-level difference features before any
inference, adapting the threshold to content, and reports filtering 51-97% of frames while
holding query accuracy. FrameHopper and LtC are the same idea with learned policies.

A precast plant is a near-ideal case: long stretches where a bay is empty or static. Unlike
the generic case we also have a cheap oracle — we already run a person detector, so the filter
only has to answer "has anything moved in a region where a person was or could be".

Conservative planning assumption: **1.5-2x**, not the paper's 10x, because our live pass is
already down at 1-2 fps and has skipped most of the redundancy that Reducto harvests.

## Lever 3: spatial multiplexing across cameras  (literature 4.75x; we measured 2.79x single-camera)

We already measured mosaic packing at **2.79x** with violation retention rising 47% -> 70%,
on one camera. MOSAIC (arXiv 2305.03222) does it *across* cameras: pack critical regions from
6 streams onto one canvas, **4.75x throughput at under 1% accuracy loss** on a Jetson TX2.

This composes with Lever 1 rather than competing with it, but only partly — both reduce the
number of forwards per person, so do not multiply them naively. Where it genuinely adds is
pass 2, which is crop-based by nature and is exactly the workload mosaic was designed for.

## Lever 4: a smaller model  (RF-DETR Nano, ~1.95x)

Published RF-DETR latencies: Nano 2.32 ms @384, Small 3.52 ms @512, Medium 4.52 ms @576 —
so Nano is **1.95x** Medium, at 48.4 vs 54.7 COCO mAP50:95. For a recall-only pass-1 detector
that is a good trade, and it stacks cleanly with Lever 1 because it shrinks the same forward.
Keep Medium for pass 2, where accuracy is what we are paying for.

This is also the biggest remaining lever for the fire/smoke target: D3 at Nano/320 instead of
Medium/576.

## Lever 5: INT8 / FP8  (do not budget for this yet)

Generic INT8 is worth 1.3-2x and FP8 ~2x on transformer workloads — but **DETRs quantize
badly**. Quantizing queries collapses their representational capacity, and TensorRT's entropy
calibration has been observed to reject every transformer layer in a model and silently fall
back to FP16. The fixes exist in research (AQ-DETR's auxiliary queries, I-LW-DETR's
integer-only design) but are not production paths.

Treat as a research spike with a real chance of returning nothing. Do not put it in a plan a
customer sees.

## GPU specialisation, revisited

The decode-GPU idea does not pay. What *does*, specifically on the 3-GPU Ada:

- **GPU 0+1: pass 1** across all cameras. Two independent DeepStream pipelines, one per GPU,
  each with its own `gpu-id` on streammux and every nvinfer.
- **GPU 2: pass 2 only.** This replaces the 20% soft reserve with a hard physical one, removes
  the contention we measured (two pipelines on one GPU drove util to 95% and halved both), and
  lets pass 2 run Medium at full accuracy without ever stealing from the live pass.

On the single-GPU Spark the 20% software reserve stays, with MPS worth testing — it raises
utilisation but adds intra-SM contention, so it needs measuring rather than assuming.

## Where this lands

Staged, with compounding discounted — these levers overlap and must not be multiplied naively:

| stage | change | Spark, PPE @1fps | confidence |
|---|---|---|---|
| now | cascade in pass 1 | 15 | measured |
| 1 | single-pass pass 1 | pending live measurement | **accuracy validated on D2** |
| 2 | + motion gating | +1.5-2x on stage 1 | literature |
| 3 | + Nano pass 1 | +~1.95x on stage 2 | literature |

Fire/smoke-only on the same path is roughly 6x lighter again, so the 50-camera target stops
being the question well before stage 2.

**That gating experiment has run.** Single-pass holds violation recall within 2.5 pts on
plant footage while improving precision and worn-gear recall substantially, so stage 1 is
cleared and implemented. Levers 2-4 are now the open work, in that order.

The honest caveat on the headline camera count: the ~80 figure was extrapolated from the
8.05x office-frame ratio. The plant ratio is 2.4x, so the realistic stage-1 number is lower
and depends on scene occupancy. The live DeepStream measurement is what settles it.

## Sources

- Reducto, SIGCOMM 2020 — https://dl.acm.org/doi/10.1145/3387514.3405874
- MOSAIC, arXiv 2305.03222 — https://arxiv.org/abs/2305.03222
- CrossRoI, arXiv 2105.06524 — https://arxiv.org/pdf/2105.06524
- RF-DETR (ICLR 2026), arXiv 2511.09554 — https://arxiv.org/pdf/2511.09554
- AQ-DETR, AAAI — https://ojs.aaai.org/index.php/AAAI/article/view/29487
- Edge Video Analytics survey, arXiv 2211.15751 — https://arxiv.org/pdf/2211.15751
