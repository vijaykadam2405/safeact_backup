# SafeAct Vision — AIML tasklist status

Audit date **2026-10-16**. Supersedes the "Not done / known gaps" section of
`reports/MODELS_HANDOFF.md` (2026-09-21), which is now stale in two places: ONNX exports
*do* exist, and the multi-view RF-DETR *was* trained.

Scored against the 27-class canonical taxonomy in `data/annotations_canonical_v2.json`.

---

## 1. Done — model trained, Apache-2.0, exported

| module | model | metric | weights | ONNX | TRT engine |
|---|---|--:|---|:-:|:-:|
| D1 vehicles | RF-DETR-M | test mAP **0.7533** | `.61:~/safeact_models/runs/d1_rfdetr_m` | ✅ | ❌ |
| D2 people + PPE | RF-DETR-M | test mAP **0.5099** | `.61:runs/d2_rfdetr_m_e200` | ✅ | ✅ |
| D2 multi-view PPE | RF-DETR-M | val mAP **0.4547** | `.61:runs/d2_multiview_rfdetr/checkpoint_best_ema.pth` | ❌ | ❌ |
| D3 fire / smoke | RF-DETR-M | test mAP **0.4674** | `.61:runs/d3_rfdetr_m` | ✅ | ❌ |
| Body parts | RF-DETR | val mAP **0.405** | `.61:runs/bodyparts_rfdetr` | ✅ | ❌ |
| ANPR ① plate det | RF-DETR-Nano | mAP50-95 **0.7037** | `.61:~/number_plate/runs/rfdetr_det` | ✅ | ❌ |
| ANPR ② row det (OBB) | RF-DETR-Nano + angle head | mAP50-95 **0.9358**, 0.47° err | `.61:runs/rfdetr_obb_v2` | ✅ | ❌ |
| ANPR ③ recognizer | PARSeq | exact-match **95.4%**, CER 1.38% | `.61:runs/v9_parseq` | ✅ | ❌ |
| Concrete defects | ResNet-50 patch classifier | val acc **94.4%** | `.66:~/concrete/runs/patchclf_precast3.pt` | ❌ | ❌ |

Canonical classes with a shipped Apache model: **17 of 27.**

```
person truck car bus lcv license_plate helmet safety_vest gloves safety_shoes
face_shield face_mask spill fire smoke industrial_vehicle blur_person
```

---

## 2. Not done — classes with no model at all

**10 of 27.** Every one of these is blocked on *data*, not on GPU or architecture.

| class | state | note |
|---|---|---|
| `forklift` | AGPL-only | `yolo_forklift_copy.pt` (YOLO, 2 cls) is wired into the deployed backend. Unshippable. No dataset, no Apache replacement. |
| `loader` | zero | heavy equipment, no images, no labels |
| `excavator` | zero | " |
| `jcb` | zero | " |
| `crane` | zero | " |
| `trailer` | zero | D1 has truck/car/bus/lcv only |
| `precast_element` | zero | **keystone for the concrete work** — without it a defect cannot be attributed to a panel |
| `crack` | classifier only | patch classifier, ConViD domain, no detector, no plant images |
| `honeycomb` | classifier only | " |
| `edge_damage` | zero | ConViD's nearest class (spalling) was dropped — it is rebar corrosion, not edge damage |

---

## 3. Not done — engineering, not new models

1. **TensorRT engines for everything but D2.** D1, D3, body parts and all three ANPR
   stages have ONNX but no engine. No x86 DeepStream image exists on Ada at all.
2. **Export `d2_multiview_rfdetr` to ONNX.** Trained and validated; never exported.
   Until it is, the only multi-view weights in the backend are the AGPL `d2_multiview_x`.
3. **Body-parts plant fine-tune.** Open-Images domain; finds ~0 feet and 7 hands across
   393 plant frames, so the "feet visible + no shoes" rule cannot fire.
4. **`clean` class for the concrete classifier.** Blocks deployment — the model cannot
   say "this area is fine", so coverage percentages are meaningless. `train.py --clean-dir`
   is wired and waiting on plant photos.
5. **`d2_person_n`** person detector — weights directory is empty on Ada; not integrated.
6. **Label Studio projects 8 and 10** still at 0 annotations.

---

## 4. Licence landmines still in the deployed backend

- `yolo_forklift_copy.*`, `yolo11n.*`, `yolo26ppe14kdata.*` — Ultralytics **AGPL-3.0**,
  with built TensorRT engines, sitting in `safeact_v2/backend/models/`.
- `buffalo_l/` (InsightFace `det_10g`, `w600k_r50`, `genderage`) — the code is MIT but the
  model zoo weights are published for **non-commercial research**. Needs a licence read
  before any face-recognition feature ships.
- `onnx_apache/d2_multiview.onnx` is **not** Apache — it is the yolo26x export and is
  misfiled under that directory name.
