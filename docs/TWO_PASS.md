# Two-pass violation capture

Pass 1 runs live on every camera at a low frame rate and only has to *notice* an event.
Pass 2 re-runs the recorded seconds around that event at 6–9 fps, inside a reserved slice of
the GPU, and decides whether the event was real — then hands the review UI smooth boxes.

```
 nvurisrcbin ──> PGIE ──> tracker ──> SGIE ──> probe ──> violation.#
  (smart record)                                 │
      │  start-sr on session START               │  payload.clip, pass2_pending
      └──> clips/cam-N_…mp4 ────────────────────>│
                                                 v
                                        pass2/worker.py
                                     (re-score at 6–9 fps)
                                                 │
                                   payload.pass2 + clip.object_key
                                                 v
                                  services/recording  ·  review/server.py
```

## Why two passes

One pass cannot be both wide and confident. Across 50 cameras the GPU affords 1–2 fps each —
enough to catch a violation, not enough to evidence it: one or two frames, no motion context,
and boxes that jump in playback. Pass 2 spends a reserved ~20% of the GPU on only the clips
that already tripped a rule, which is rare enough to be cheap and late enough to be queued.

## Running it

```bash
# 1. live pipeline (writes clips, publishes clip events)
PGIE_MODEL=rfdetr PPE_MODEL=rfdetr SMART_RECORD=on \
SMART_REC_DIR=/workspace/deepstream/clips \
python3 pipeline_stream.py rtsp://cam0 rtsp://cam1 …

# 2. pass-2 worker (separate process, outside the DeepStream container)
SAFEACT_MODELS=/home/calua/safeact_models \
RABBITMQ_URL=amqp://… \
python pass2/worker.py --fps 8 --budget-fps 14
#   …or without a broker, to score whatever lands in a directory:
python pass2/worker.py --watch /path/to/clips --fps 8

# 3. review UI
python review/server.py --port 8140 --live-ws ws://127.0.0.1:8120/ws

# 4. retention
python deepstream/purge_clips.py --hours 6 --max-gb 20       # loop; --once for cron
```

## Settings that matter

| env | default | what it does |
|---|---|---|
| `SMART_RECORD` | `on` | `off` disables capture entirely |
| `SMART_REC_CACHE` | `15` | seconds held in the rolling pre-trigger cache |
| `SMART_REC_DURATION` | `10` | seconds recorded after the trigger |
| `SMART_REC_COOLDOWN` | `30` | minimum seconds between recordings on one camera |
| `PASS2_FPS` | `8` | rate pass 2 re-scores at |
| `PASS2_BUDGET_FPS` | `14` | rate cap — pass 2's share of the GPU (~20% of 72.7 fps measured) |
| `PASS2_CONFIRM_FRAMES` | `3` | frames with a violation needed to confirm |
| `CLIP_RETENTION_HOURS` | `6` | age at which clips are purged |
| `CLIP_MAX_GB` | `20` | disk cap; whichever limit binds first wins |
| `PPE_PART_GATING` | `on` | body-part gate (see below) |

## Three things that silently break smart record

Each of these fails with no exception, no error log, and `start-sr` reporting success. All
three are now handled in `smart_record.py`; they are written down because every one of them
cost a full debug cycle.

1. **`type` must be `source-type-rtsp`, set *before* the uri.** `nvurisrcbin` builds its record
   context inside `populate_rtsp_bin()`, which runs when the uri is assigned. Properties
   written after that are accepted by the setter and never read.
2. **`start-sr` needs a non-NULL session-id pointer.** `NvDsSRStart` opens with
   `g_return_val_if_fail(sessionId != NULL, …)` and the signal returns `void`, so a NULL there
   means every trigger "succeeds" and records nothing. PyGObject marshals a `gpointer` from
   only `None` or a `PyCapsule` — so we pass a capsule wrapping a real `guint32`.
3. **`smart-rec-status` is the only honest confirmation.** Check it after every trigger.

`sr-done` is *not* used to learn the filename: it hands over a raw `NvDsSRRecordingInfo*` and
the `pyds` build in this image exposes no cast for it. A size-stable directory watch is the
reliable path and needs nothing from pyds.

## The body-part gate

A missing helmet only means something if a head is visible. `violations.py` and
`standalone/engine.py` produce three outcomes, not two: **missing** (part visible, gear
absent), **unassessable** (part not visible — no claim), **present**.

This is not cosmetic. On one 19-second clip:

| | missing claims | "no claim" |
|---|---|---|
| gate off | 1,674 | 0 |
| gate on | 524 | 1,150 |

Without the parts model, every gated item falls through to *missing* and a worker facing away
from the camera is reported bare-headed. `Engine` now raises if the checkpoint is absent
rather than quietly continuing — the ungated run above is what silent fallback looks like.


## A frame budget silently blinds the tracker

`PGIE_INTERVAL` is how the live pass gets down to 1-2 fps, and on its own it breaks detection
completely. The stock tracker config has:

    probationAge: 2          a target needs 2 frames to become valid
    earlyTerminationAge: 1   a TENTATIVE target is killed after missing ONE frame

With `interval=11` detections arrive 12 frames apart, so every new target is terminated before
it can ever reach probation. Measured on four 1080p office cameras:

| config | probe samples reporting persons=0 |
|---|---|
| interval=11, stock tracker | 110 of 112 |
| interval=0, stock tracker | 5 of 56 |
| interval=11, `config_tracker_lowfps.yml` | 39 of 56 |

The same model finds 5.8 people/frame on that footage. The pipeline logs no error, nvinfer
reports no problem, the streams run at full rate -- it just stops seeing anyone.

`pipeline_stream.py` now selects `config_tracker_lowfps.yml` automatically whenever
`PGIE_INTERVAL` or `PPE_INTERVAL` is non-zero (`earlyTerminationAge: 32`, covering intervals
to ~30). The colleague's `config_tracker.yml` is untouched and still used at full rate.
Residual gaps remain at 39/56 -- shadow-tracking tuning past this point is open work.

## Known limits

- **Clips inherit the stream they were recorded from.** At 704×576 sub-stream most people
  classify as `blur_person` (median 26 px) and are never PPE-checked. Smart record should run
  on the main stream for anything but load testing.
- **Pass 2 is cascade-bound, not budget-bound, on crowded clips.** A 19-person clip scored
  117 frames in 45.7 s — about 2.6 fps achieved against a 14 fps budget. The limiter is the
  per-person crop cascade, so the reserved share is not currently the bottleneck.
- **The first frames of a clip may decode with errors.** The pre-roll cache starts mid-GOP, so
  ffmpeg reports `Could not find ref` until the first keyframe. Cosmetic; those frames are
  simply not scored.
- **No MinIO upload from the pipeline.** The DeepStream image has no boto3; the pass-2 worker
  does the upload and republishes with `clip.object_key`, which is what `services/recording`
  catalogues on.
