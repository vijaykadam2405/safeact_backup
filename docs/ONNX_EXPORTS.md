# onnx_apache — exported detectors

Three generations live here. **Use the `_dyn` files.**

| suffix | batch | status |
|---|---|---|
| *(none)* | fixed 1 | original export, superseded |
| `_b8` | fixed 8 | superseded by `_dyn`, safe to delete |
| `_dyn` | **dynamic** | current |

Every file has a sibling `.classes.json` carrying class names, `id2label`,
preprocessing, output format, the TensorRT profile and the verification record.

---

## The dynamic set

Batch axis is symbolic, so one graph serves any batch size. Verified at 1, 2, 4
and 8 on CPU.

| model | classes | input | source checkpoint |
|---|--:|---|---|
| `d2_ppe_dyn` | 10 | `['batch',3,576,576]` | `runs/d2_rfdetr_m_e200/checkpoint_best_total.pth` |
| `d1_vehicles_dyn` | 4 | `['batch',3,576,576]` | `runs/d1_rfdetr_m/checkpoint_best_total.pth` |
| `d3_fire_smoke_dyn` | 2 | `['batch',3,576,576]` | `runs/d3_rfdetr_m/checkpoint_best_total_ada.pth` |
| `d2_multiview_dyn` | 10 | `['batch',3,576,576]` | `runs/d2_multiview_rfdetr/checkpoint_best_ema.pth` |
| `bodyparts_dyn` | 5 | `['batch',3,576,576]` | `runs/bodyparts_rfdetr/checkpoint_best_total.pth` |
| `anpr_plate_dyn` | 1 | `['batch',3,384,384]` | `number_plate/runs/rfdetr_det/checkpoint_best_ema.pth` |
| `anpr_rows_obb_dyn` | 1 | `['batch',3,384,384]` | `number_plate/runs/rfdetr_obb_v2/checkpoint_best_ema.pth` |

ANPR stage 3 (`number_plate/runs/v9_parseq/parseq.onnx`) already had a dynamic
batch axis and was not re-exported.

---

## Building an engine

Profile is **min 1 / opt 2 / max 8**. `opt` is what TensorRT tunes kernels for,
so it should be the batch actually run most of the time.

```bash
trtexec --onnx=d2_ppe_dyn.onnx --saveEngine=d2_ppe_dyn_b8_fp16.plan --fp16 \
  --minShapes=input:1x3x576x576 \
  --optShapes=input:2x3x576x576 \
  --maxShapes=input:8x3x576x576
```

Each `classes.json` carries its own `trtexec` line with the right resolution.

In DeepStream set `batch-size=8` in the nvinfer config; it must not exceed the
profile max. **Build the engine on the appliance that will serve it** — a plan
from one GPU architecture will not load on another, so a GB10 plan is useless
on the Ada and vice versa.

---

## How these were verified

A batch export can fail in ways a shape check cannot see, so the export scripts
assert four things and refuse to pass otherwise.

1. **Every row matches its own PyTorch reference.** Max confidence difference
   across all models was 1.3e-4.
2. **Rows differ from one another.** Guards against a collapsed batch
   dimension, where the graph builds, the shapes look right, and every row
   returns row 0's detections. In production that means cameras 2–8 silently
   report whatever camera 1 saw.
3. **It runs at every batch size in the profile**, not just the traced one.
4. **Decisions are identical across batch sizes** — same detection count, same
   classes, boxes within half a pixel.

Point 4 is deliberately not a bitwise comparison of logits. ONNX Runtime picks
different GEMM kernels per batch size, so float accumulation order differs and
raw logits drift by about 1e-4 — roughly 3e-5 of confidence after sigmoid, far
below any threshold anyone sets. An earlier version of the check compared
logits directly and failed a model that was entirely correct.

### Two caveats

`anpr_rows_obb_dyn` shows `matched 0/0`: the PyTorch comparison is skipped for
the oriented head because `predict()` returns a different structure. It is
verified on everything else — the `angles` output exists, rows are independent,
decisions are stable across batch sizes.

The oriented head only exists in the **patched rfdetr in the `numplate` conda
env**. `RFDETR_OBB=1` does nothing in `rfdetr-arm`, where the flag is absent
from the source. Exporting from the wrong env produces a plausible-looking
graph with no `angles` output, silently dropping the rotation. The export
script refuses rather than writing that file.

---

## Housekeeping

`d2_multiview.onnx` (no suffix) is the **yolo26x export** — AGPL, misfiled in a
directory called `onnx_apache`. `d2_multiview_dyn.onnx` is the genuine
Apache-2.0 RF-DETR model. Delete the old one.

Scripts: `../tools/export_rfdetr_dynamic.py` (current),
`export_rfdetr_batch.py` (fixed batch), `export_obb_batch.py`,
`export_rfdetr_onnx.py` (original batch-1).
