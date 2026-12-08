# SafeAct Vision Console

Current frontend structure: [architecture and migration map](../docs/FRONTEND_STRUCTURE.md).
Implemented foundations and remaining work: [implementation status](../docs/IMPLEMENTATION_STATUS.md).
Sign in with `admindemo@actin.co.in` and `admin123`. The current development and production builds both use the demo workspace.
Existing pages now live under `src/features/`, with routing in `src/app/routes.tsx`.

Single entry point for every SafeAct detection module: ANPR, PPE, industrial
vehicles, surface and weld defects, instrument reading and metrology.

```bash
npm install
npm run dev        # http://localhost:5000
npm run build      # tsc -b && vite build -> dist/
npm run typecheck
npm run test:foundations
npm run test:anpr
```

React 18 · TypeScript · Vite 5 · react-router. Shared design tokens live in
`src/styles/tokens.css`. ANPR reuses the supplied page components, Lucide icons
and Recharts within SafeAct's shell. Its scoped utility CSS is compiled against
those same tokens at build time. See [ANPR integration](../docs/ANPR_INTEGRATION.md).

## Environment and API ownership

Use one local file, `console/.env`. On a fresh checkout, create it with the entries below. Leave them empty for demo mode and the default map fallback. Vite reads public settings at startup and embeds them at build time. Restart after a local change, or rebuild for deployment. Keep passwords, infrastructure tokens and private keys outside `VITE_*`.

```dotenv
VITE_SAFEACT_API_URL=
VITE_GOOGLE_MAPS_API_KEY=
```

| Location | Responsibility |
|---|---|
| `src/config/env.ts` | Enforces demo mode and reads the optional Google Maps browser key. |
| `src/services/api/config.ts` | Selects backend mode when the normalized API URL is populated. |
| `src/services/api/http.ts` | Sends JSON requests, bearer tokens and revision headers. Handles timeouts, errors and response headers. |
| `src/services/api/auth.ts` | Backend login, session restoration and site memberships. |
| `src/services/api/users.ts` | Operational user-directory and membership adapter, inactive in the demo build. |
| `src/services/api/cameras.ts` | HTTP camera inventory, individual create/update and connection probes. |
| `src/services/contracts.ts`, `src/services/index.ts`, `src/services/mock/` | Shared contracts, adapter selection and demo implementations. Models, analytics and sharing still use the demo service. The HTTP camera adapter has limited batch, deletion and assignment support. |

For a separate backend origin, configure CORS **on the backend**. Allow the exact deployed frontend origin and the local development origin where applicable (for example `http://localhost:5000` or `http://127.0.0.1:5000`). Handle OPTIONS preflights for GET, POST, PATCH and PUT. Allow Authorization, Content-Type, If-Match and Idempotency-Key request headers. Expose ETag, Location and X-Request-ID so the frontend can read them. Vite's dev-server settings and Vercel's SPA rewrite do not configure a remote API.

---

## The one idea to understand

**The console knows nothing about any particular model.** It reads a registry,
derives what is available, and renders whatever it finds. Availability is never
written down — it is computed:

```
capability.availability =
    unbuilt     if any required model is absent or unregistered
    unlicensed  if any required model cannot ship on its licence
    degraded    if any required model fails on this domain
    available   otherwise
```

So dropping a trained model into `src/registry/models.ts` lights up every
capability that names it, updates the module's readiness, un-greys its toggle
and changes the capacity budget. No component is touched.

This is why the registry is the thing to edit, and the components are not.

---

## Adding things

**A new model** — append to `src/registry/models.ts`:

```ts
{
  id: 'weld-defect',
  name: 'Weld defects',
  kind: 'detector',                       // from inferenceKinds.ts
  arch: 'RF-DETR-M · 4 class',
  classes: ['porosity', 'undercut', 'spatter', 'incomplete_fusion'],
  metric: { value: 0.61, display: '0.610', label: 'test mAP' },
  licence: 'apache-2.0',
  status: 'exported',
  artefacts: { weights: 'runs/weld_rfdetr_m', host: '192.168.6.61' },
}
```

The "Weld defects" capability already names `weld-defect` in its `requires`, so
it becomes switchable the moment this entry exists.

**A new capability** — append to the module's `capabilities` in
`src/registry/modules.ts`. Name the models it needs in `requires`; everything
else is derived.

**A new module** — append a `ModuleDef`. It appears in the rail, on the command
deck and in the registry's "used by" column on its own. Pick an `icon` from
`IconId` (add a path to `src/components/Icon.tsx` for a new one).

**A new way of running inference** — add to
`src/registry/inferenceKinds.ts`. A kind declares what it consumes, what it
emits, and its cost relative to the PPE detector baseline of 1.0. This is how
the system takes a model that is not a box detector — a tiled patch classifier,
a keypoint-geometry gauge reader, a symbol decoder, a pure rule — without any
special-casing.

**A new appliance or camera** — `src/registry/plant.ts`.

---

## Capacity budgeting

The status bar is live, not decorative. Every figure traces to a measurement in
`SCALING.md`:

| quantity | value | where it came from |
|---|---|---|
| Spark cost | 0.672 % per camera-unit-fps | 64 cameras at 1 fps measured 43% GPU on an idle GB10 |
| Ada cost | 0.448 % per camera-unit-fps | extrapolated from native PyTorch — no x86 DeepStream image exists yet |
| Ingest | 3.81 Mbps per camera | measured on the wire, including RTSP/TCP overhead |
| Shard limit | 128 streams | above this a single pipeline attaches sources but stops flowing buffers |

A capability that shares an inference pass with another in the same module costs
only its own overhead — reading helmets off a detector already running for
person presence is free. That is what `sharesPassWith` encodes.

Pass 2 is deliberately **not** in the budget. It re-scores only the clips pass 1
flags, at 6–9 fps, so it is event-driven rather than continuous.

---

## Layout

| Directory under `src/` | Contents |
|---|---|
| `app/`, `layouts/` | Routes, providers and application shells |
| `auth/` | Session state and permission guards |
| `components/` | Shared navigation, controls and visual components |
| `features/` | Plant and fleet pages, camera workflows and detection modules |
| `config/`, `services/` | Public build settings, data contracts and adapters |
| `data/`, `registry/`, `domain/` | Plant directory, fixtures, model definitions, types and validation |
| `state/`, `hooks/`, `lib/` | Shared state, subscriptions, persistence helpers and calculations |
| `styles/` | Common styles and generated ANPR stylesheet |
