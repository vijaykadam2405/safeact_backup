# Cement / concrete surface defect data

## Licence screening (done)

| dataset | size | classes | annotation | licence | verdict |
|---|---|---|---|---|---|
| [ConViD](https://data.mendeley.com/datasets/fx3rthfjhy/4) | ? | honeycombing, voids, cracks, spalling | classification | **CC BY 4.0** | usable; files not retrievable via API |
| [SDNET2018](https://digitalcommons.usu.edu/all_datasets/48) | 56,000 | crack / no-crack | patch classification | **CC BY 4.0** | usable; host blocks scripted download |
| [Roboflow SHM](https://universe.roboflow.com/shm-agftj/concrete-defect-detection-pl8ed/dataset/2) | 1,680 | crack, hole, honeycomb, pitting, spalling | **bounding boxes** | **CC BY 4.0** | usable; needs a free API key |
| [GYU-DET](https://pmc.ncbi.nlm.nih.gov/articles/PMC12215046/) | 11,123 | crack, spalling, seepage, honeycomb, exposed rebar, holes | YOLO bbox | CC BY-**NC-ND** | **REJECT** -- non-commercial AND no-derivatives |
| [CODEBRIM](https://zenodo.org/records/2620293) | 7,729 patches | crack, spallation, exposed rebar, efflorescence, corrosion | multi-label | custom | read the licence before use |

GYU-DET is the richest set by a wide margin and the one we cannot touch. Same shape of trap as
the AGPL Ultralytics weights: attractive, well-built, and legally unusable in a product.

## The domain gap matters more than the licence

Every public set above is weathered outdoor infrastructure -- bridges, decks, hydraulic
structures. A precast plant is a different visual domain:

| public datasets | precast plant |
|---|---|
| years of weathering, rain staining | concrete days old |
| outdoor daylight | indoor / shed lighting |
| efflorescence, corrosion, seepage (ageing) | honeycombing, bugholes, edge damage (manufacturing) |
| opportunistic handheld angles | repeatable inspection geometry |

We already learned this the expensive way on D2: benchmarked on stock photos where people fill
62% of the frame, deployed on plant frames that are 91% background, and the result was
misleading until we re-measured on plant-only data. Public concrete data should be treated as
**pretraining only**. The model that ships will be trained on plant images.


## ConViD: inspected (downloaded 2026-10-14)

`mahadev@192.168.6.66:~/concrete/data/convid/` and copied to
`calua@192.168.6.61:/home/calua/safeact-data/convid/`.

**1,635 unique images** (1,672 files, 37 exact duplicates), **no annotation files of any
kind** -- the labels are the folder names. ~3072x3072, 12 MP phone photos, CC BY 4.0.

| class | images | relevance to precast |
|---|---|---|
| Spalling | 576 | **low** -- degradation with corroded rebar, an ageing defect, not a manufacturing one |
| Honeycomb | 511 | medium -- right defect, but surfaces are painted/site concrete |
| crack | 365 | good |
| VOID (bugholes) | 220 | **high** -- bugholes on fair-faced formed concrete, exactly a precast surface |

Note the zip ships TWO top-level folders whose names differ only by em-dash encoding, and
Spalling appears in both (475 + 101). They are genuinely distinct images -- zero overlapping
filenames, zero overlapping md5 -- so the counts are real, not double-counted.

### The important structural finding

Every image is a CLOSE-UP with the defect filling much of the frame. That is the D2 trap
again: stock-style framing where the target dominates, versus a plant panel where a 5 mm
bughole occupies a handful of pixels in a wide shot. A detector trained on this framing will
not transfer to a panel-wide inspection photo.

**So do not treat ConViD as detector training data.** Two things it IS good for:

1. **Patch classifier pretraining.** Tile a panel image into patches, classify each patch,
   aggregate into a defect map. ConViD's framing matches a patch almost exactly.
2. **Backbone initialisation** before fine-tuning on annotated plant images.

Tile-and-classify is arguably the better architecture here regardless. Bugholes and
honeycombing are *texture regions*, not discrete objects -- there is no natural bounding box
around "this area is porous". It also removes the need to draw boxes during annotation:
labelling a grid of patches is far faster than drawing instances, which matters when the
interns are the bottleneck.

**What is still missing:** nothing in ConViD is factory precast. Painted kerbs, site slabs
and weathered structures. It buys a head start on texture, not on domain.


## Patch classifier -- built and trained (2026-10-15)

On `.66`: `~/concrete/tools/` (code), `~/concrete/runs/` (checkpoints).

| script | purpose |
|---|---|
| `prepare_grouped.py` | index ConViD into a LEAKAGE-FREE scene-grouped split |
| `train.py` | fine-tune the patch classifier (torchvision ResNet-50, BSD-3 weights) |
| `infer.py` | tile a panel photo -> per-tile defect map, coverage JSON, overlay JPG |
| `leakcheck.py` | audit any split for near-duplicate leakage |
| `make_precast3.py` | drop 'spalling' to leave the precast-relevant classes |

### The validation score was a lie the first time

A per-image random split gave **99.7%** validation accuracy. The audit found **11.7% of val
images were near-duplicates of a training image** -- `20251114_132226.jpg` against
`20251114_132246.jpg`, the same wall 20 seconds apart. Worst in `void`: 12 of 36 val images,
a third of the smallest class.

ConViD's 1,635 images are only **344 distinct scenes** (4.8 photos each; it is almost entirely
burst capture). Splitting by scene instead of by image drops leakage to **0 of 434** and the
honest accuracy to **88.5%**. Always run `leakcheck.py` on a new split.

### Results, scene-grouped split

4-class:

| class | prec | recall | F1 |
|---|---|---|---|
| void | 96.2% | 100.0% | 98.0 |
| honeycomb | 96.2% | 78.9% | 86.7 |
| crack | 100.0% | 65.0% | 78.8 |
| spalling | 76.5% | 99.4% | 86.5 |

`spalling` behaved as a sink -- near-perfect recall, poor precision, absorbing 32 cracks and
18 honeycombs as "none of the above". It is also the one class a precast plant does not need,
being years-in-service degradation rather than a manufacturing defect.

3-class, spalling removed -- **94.4%** overall:

| class | prec | recall | F1 | vs 4-class |
|---|---|---|---|---|
| honeycomb | 96.9% | 98.9% | **97.9** | +11.2 |
| void | 83.3% | 100.0% | 90.9 | -7.1 |
| crack | 100.0% | 83.0% | **90.7** | +11.9 |

Mean F1 across the three classes that matter: **87.8 -> 93.2**. Use `patchclf_precast3.pt`.

Note the sink did not disappear, it moved: `void` precision fell to 83.3% as 14 cracks were
reassigned to it. At tile scale a thin crack and a line of bugholes are both dark marks on
grey concrete. A `clean`/`other` class should absorb those properly.

### Still blocking deployment

No `clean` class. ConViD contains only defects, so the model assigns every tile to one and
cannot report "this area is fine" -- which is most of a real panel. `infer.py --min-conf`
marks low-confidence tiles `uncertain` as a stopgap and prints a warning on every run;
coverage percentages are not yet meaningful. `train.py --clean-dir` wires in a fifth class as
soon as photos of good panels exist. **A few hundred clean-panel photos are worth more right
now than any number of additional defect images.**

## Capture protocol -- get this right before shooting

Bad capture cannot be fixed by annotation or training. The cheapest intervention available
right now is to shoot correctly the first time.

**Resolution and distance.** The smallest defect that matters sets everything. A bughole is
typically 2-10 mm. To detect it reliably you want it at least ~15 px across, so you need
roughly 0.3 mm/px: about 1.5 m from the surface with a 12 MP phone, or a fixed camera framing
no more than ~1.5 m of panel width across a 4K sensor. Shoot the largest resolution available
and do NOT let the phone downscale.

**Coverage, not beauty.** Photograph defective AND clean panels. A dataset of only defects
teaches a model that everything is a defect -- the same failure as the office footage where
every frame contained a violation and "100% recall" meant nothing. Target at least 30-40%
clean surfaces.

**Lighting.** Honeycombing and bugholes are depth defects: they read as shadow, not colour.
Flat frontal light hides them. Capture each surface twice where practical -- once under
ambient, once with raking light from one side (a hand lamp at a shallow angle). If the plant
has fixed inspection lighting, record what it is so the capture matches deployment.

**Record per image:** element type (panel / beam / column), surface (formed / trowelled),
age in days, and whether the element was accepted or rejected by QC. The accept/reject call
is the actual business label and it is free to capture now, expensive to reconstruct later.

**Volume to aim for.** 300-500 annotated images across the defect classes is enough to know
whether this is tractable. 50 is not. Favour variety of element, lighting and defect severity
over sheer count of near-identical shots.

## What is blocked and what unblocks it

- **Roboflow SHM** (the only bounding-box set with a clean licence): needs a free Roboflow
  API key. Account -> Settings -> API key, then it downloads in COCO/YOLO format directly.
- **SDNET2018 and ConViD**: both hosts refuse scripted downloads (403 / empty API). They need
  a browser session -- either a manual download, or a Chrome instance connected to this
  session so the browser can be driven.

Worth noting ConViD's record reports zero attached files through the Mendeley public API
across all four versions, so it may be metadata-only. Verify in a browser before planning
around it.
