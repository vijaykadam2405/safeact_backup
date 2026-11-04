# SafeAct platform — component breakdown

From a single-plant console template to a multi-plant product with a real
backend, live video, RBAC, triggers, physical alarms and an open-vocabulary
discovery flow.

Written 2026-10-21. Nothing below is built yet except where marked.

---

## The constraint that decides the architecture

**You cannot run this from one central server, and the reason is arithmetic we
already measured.**

A camera costs **3.81 Mbps** on the wire. A 32-camera plant is **122 Mbps
sustained**, every hour of every day. Three plants saturate a gigabit link
before anyone opens a live view. Backhauling raw video to a head office is not
a cost problem, it is a physics problem.

So inference runs **at the plant**, on an appliance sitting on the camera LAN,
and only three things cross the WAN:

| crosses the WAN | roughly |
|---|---|
| events and metadata | a few kB per event |
| clips, on demand or on violation | 2–5 MB each |
| live video, only while someone is watching | 1 stream, peer-to-peer |

That gives a **central control plane plus an edge agent per plant**. Every
component below is shaped by that split, and the first open question at the
bottom is whether the control plane is cloud-hosted or sits in your head office.

```
   HEAD OFFICE / CLOUD                        PLANT (x N)
 ┌────────────────────────┐              ┌───────────────────────────┐
 │  Control plane API     │◄──outbound───│  Edge agent               │
 │  Postgres + Timescale  │   mTLS, the  │   ├ DeepStream supervisor │
 │  Object store (clips)  │   plant dials│   ├ engine builder        │
 │  Web console           │   home       │   ├ rule + trigger engine │
 └────────────────────────┘              │   ├ device/alarm driver   │
            ▲                            │   └ local event buffer    │
            │ WebRTC, only while watching│  mediamtx ── cameras      │
            └────────────────────────────┴───────────────────────────┘
```

The edge dials out. No inbound firewall rule per plant, which matters because
plant IT will not open ports for you.

---

## Components

Twelve. Grouped by what blocks what, not by how interesting they are.

### C1 · Tenancy and the plant hierarchy
**Blocks: everything.**

- `Organisation → Site (plant) → Zone → Camera`, with `Appliance` attached to a site.
- Every row in the system carries a `site_id`; every query is scoped by it.
- Level-1 navigation becomes a **site picker**: an org-wide overview first
  (all plants, their alarm counts, their health), then into one plant.
- Head-office users see many sites; a plant supervisor sees one.

Deliverable: schema, migrations, a seeded two-plant fixture.

### C2 · Registry, moved from TypeScript to the database
**Depends on C1.**

The console's `src/registry/*` is the right shape and the wrong home. Same
tables, same derived-availability rule, but editable at runtime and per-site:

- `inference_kind`, `model`, `module`, `capability`, `capability_model`
- A model is **global**; whether it is *deployed* is **per site**, because the
  Chakan appliance and the Wada appliance hold different engines.
- Availability stays derived, now in SQL. The rule does not change.

This is what keeps the system agnostic once it is a product: adding a model is
an API call, not a redeploy.

### C3 · Control plane API
**Depends on C1, C2.**

FastAPI, because the DeepStream side has to be Python anyway (pyds) and your
existing services on `.61` already are.

- OpenAPI schema → generated TypeScript client, so the frontend never
  hand-writes a fetch.
- Resources: sites, cameras, appliances, modules, capabilities, assignments,
  triggers, devices, alert rules, events, clips, users, roles.
- `GET /sites/{id}/desired-state` is the one the edge agent polls.

### C4 · Identity and RBAC
**Depends on C3.**

Roles are **scoped**, not global. The same person is an admin at one plant and a
viewer at another.

| role | can |
|---|---|
| platform admin | everything, all orgs |
| org admin | manage sites, users, models |
| plant manager | configure modules, triggers, devices for their site |
| supervisor | acknowledge alarms, review clips, no config |
| operator | live views and alarm acknowledgement only |
| annotator | discovery verification queue only |

Enforced server-side per endpoint; the frontend only *hides* what the server
already refuses. Audit log on every config change, because a disabled safety
check needs a name and a timestamp against it.

### C5 · Edge agent and DeepStream orchestration
**Depends on C3. The hardest component.**

A desired-state reconciler, the same idea as a Kubernetes controller:

1. Poll the control plane for the site's desired configuration.
2. Diff against what is running.
3. Generate `nvinfer` / `nvstreammux` / tracker configs from the registry.
4. Bin-pack cameras into pipeline processes, **respecting the 128-stream
   ceiling** — above it a single pipeline attaches every source and then stops
   flowing buffers, which we hit and diagnosed.
5. Start, stop and reshard processes. Never restart a pipeline that did not change.
6. Report health: per-camera fps, publisher state, GPU, engine versions.

Sub-piece: an **engine builder**. ONNX is portable, TensorRT engines are not —
an engine built on the Ada will not load on GB10. Engines build on the
appliance that will serve them, get cached and versioned.

The capacity model currently in the frontend moves here and becomes
authoritative; the UI then renders a number the backend owns.

### C6 · Event pipeline and storage
**Depends on C3, C5.**

- Edge writes events to a **local buffer first** so a WAN outage loses nothing,
  then ships them. Plants lose connectivity; the plant must keep detecting.
- Central store: Postgres + **TimescaleDB hypertable** on events (already
  running on `.61`), with retention and continuous aggregates for the dashboards.
- Clips to object storage (MinIO is already deployed), with lifecycle expiry.
- Idempotent ingest keyed on `(site, camera, event_uuid)` so a retry after a
  dropped connection cannot double-count a violation.

### C7 · Live video
**Depends on C5.**

- **mediamtx** at each plant — already proven here, it is what the camera
  emulator runs on — re-publishing camera RTSP as **WebRTC**.
- The browser peers directly with the plant where the network allows, and falls
  back to a relay when it does not.
- Detection overlays arrive on a separate WebSocket and draw on a canvas above
  the video, so the video path stays untouched and cheap.
- Grid view uses periodic JPEG snapshots, not N live streams. Twelve live
  WebRTC streams in one browser tab is not a product.

### C8 · Triggers
**Depends on C2, C6.**

What turns a detection into something worth someone's attention.

- Condition builder: class, confidence floor, zone polygon, dwell time,
  object count, **and defect-specific terms** — percent of panel area, tile
  count, defect class.
- Debounce and cool-down, so one crack does not raise two hundred alarms.
- Schedule: shift hours, so an empty night shift does not alarm on absence.
- Severity mapping, which is what the alarm layer keys on.
- Zone editor in the frontend: draw polygons over a camera snapshot.

### C9 · Alerting and physical devices
**Depends on C8.**

Two halves, and the physical half is the one with teeth.

**Device registry** — stack lights (R/Y/G), buzzers, hooters, PLC relays,
andon boards, plus the soft channels (email, SMS, WhatsApp, Teams).

**Driver abstraction**, because every plant has different hardware:
`MQTT` · `Modbus TCP` · `HTTP webhook` · `ONVIF relay output` · `GPIO`.
One interface, a driver per transport.

**Signal mapping** — the thing you asked for: detection or trigger → device →
signal. Colour (red / amber / green), tone, pattern (steady, pulse, double),
duration. Configured per site, because a buzzer that means evacuate at one
plant means shift change at another.

Plus: an alarm **state machine** (raised → acknowledged → cleared, with
escalation on no-ack), and a **test-fire button** per device. Nobody commissions
a stack light they cannot test from the UI.

### C10 · Discovery studio (open-vocabulary)
**Depends on C3, C6. The novel component.**

Lets a client say what they want to detect in words, and get a model.

1. **Describe** — "spilled grout", "missing anchor bolt", "ladder not tied off".
2. **Harvest** — pull frames from the chosen cameras, recent recordings first,
   sampled for diversity rather than taken consecutively.
3. **Propose** — run the open-vocabulary stack on those frames:
   - **Grounding DINO** (Apache-2.0) — text to boxes
   - **SAM 2** (Apache-2.0) — boxes to masks
   - **OWLv2** (Apache-2.0) as a second opinion where DINO is unsure
   - *Avoid YOLO-World: it ships under Ultralytics AGPL.*
4. **Verify** — a human queue. Accept, reject, adjust. Sampled by uncertainty
   and diversity so the reviewer sees the informative frames, not a hundred
   near-identical ones. Scene-grouped from the start, because near-duplicate
   leakage is exactly how the concrete classifier first read 99.7% and meant 88.5%.
5. **Train** — distil a small student (RF-DETR-Nano) off the verified set.
6. **Gate** — evaluate on a held-out, scene-grouped split. Accuracy is used
   *here*, to decide promotion. It is still never shown in the operator UI.
7. **Promote** — register as a model, create a capability, offer it to cameras.
   From C2, that is a row insert, and the console lights it up on its own.

The verification UI is a build-or-reuse decision — Label Studio is already
running on `.61`.

### C11 · Frontend rework
**Depends on C3, C4.**

Current state: a working template with the right information architecture and
an in-memory store.

- ~~Remove accuracy and mAP from the product~~ **done**
- Site picker as level 1; all routes become `/site/:siteId/...`
- Org overview page above it
- Replace `state/console.tsx` with the generated API client and React Query
- Auth, and RBAC-aware rendering
- New surfaces: live view, clip review, zone editor, trigger builder, device
  manager, discovery studio, audit log
- Optimistic config edits with a real `Apply to plant` that posts desired state

### C12 · Operations
- Compose files for control plane and for the edge bundle
- Migrations and seeding
- Edge agent update channel — plants are remote and nobody is driving out to Wada
- Metrics, logs, and an on-call view of which plants have stopped reporting

---

## Dependency order

```
C1 tenancy
 └─ C2 registry in DB
     └─ C3 control plane API
         ├─ C4 RBAC ────────────────┐
         ├─ C5 edge agent + DeepStream
         │    ├─ C6 events + storage
         │    │    └─ C8 triggers
         │    │         └─ C9 alerting + devices
         │    └─ C7 live video
         └─ C10 discovery studio
                                    └─ C11 frontend (needs C3 + C4)
                                        C12 ops, throughout
```

Suggested phases:

| phase | components | gets you |
|---|---|---|
| **1** | C1, C2, C3, C4, C11 partial | multi-plant console on real data, with login |
| **2** | C5, C6 | pipelines actually driven from the UI; real events |
| **3** | C7, C8 | live views and triggers — the first demo that sells |
| **4** | C9 | physical alarms on the floor |
| **5** | C10 | the differentiator |

---

## Open decisions

These change the work materially, so they are worth settling before phase 1.

1. **Where does the control plane live** — cloud, or a head-office server?
   Cloud is easier to operate and needs plant internet. On-prem HQ keeps data
   inside the company and needs a VPN or a reverse tunnel per plant.
2. **Build on the existing `safeact_v2` services, or start clean?** `.61`
   already runs TimescaleDB, RabbitMQ, MinIO, Envoy and a DeepStream pipeline
   container. Reusing that is faster and inherits its assumptions; starting
   clean costs weeks and owes nothing to them.
3. **Authentication** — local accounts, or corporate SSO (Azure AD / Google)?
4. **Verification UI for C10** — reuse the deployed Label Studio, or build it
   into the console? In-app is a better product; Label Studio is free today.
5. **Alarm hardware already on site** — which of MQTT, Modbus or relay outputs
   do the plants actually have? This decides which driver gets written first.
