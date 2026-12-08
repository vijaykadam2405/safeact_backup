# SafeAct Vision Console — developer setup

## Windows quick start (current application)

From CMD or PowerShell, open the project folder and run the setup script once:

```powershell
cd "C:\Users\vijay\Desktop\Projects\SafeAct"
.\setup.cmd
```

Then start the application:

```powershell
.\start.cmd
```

Open **http://localhost:5000** and keep the terminal open. Press **Ctrl+C** to stop.
Use `admindemo@actin.co.in` / `admin123` for the demo, or `user` / `user123` for a demo viewer. For an empty operational workspace, sign in as `admin@actin.co.in`. Choose a local password on first use when the API URL is unset. With an API URL, use the account provisioned on that server.

`setup.cmd` installs the exact dependencies from `console/package-lock.json`,
generates the ANPR styles, type-checks, and builds the application. `start.cmd`
selects the correct `console` directory automatically, refreshes the ANPR styles,
and starts Vite on local port 5000. Both scripts call `npm.cmd` directly to avoid
PowerShell script execution-policy errors. If port 5000 is already occupied,
startup reports an error instead of silently selecting a different port.

Run the integrated website using these root scripts. The ANPR pages live in
`console/src/features/anpr`. The older setup notes below describe the original console.

> Frontend structure and access foundations have been updated. Read
> [FRONTEND_STRUCTURE.md](docs/FRONTEND_STRUCTURE.md) and
> [IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md) for the current routes,
> demo sign-in, feature locations, plant scope and validation commands. Historical
> descriptions of a global configuration store, `src/views/`, or no frontend
> session below refer to the original console. Existing information is preserved.

Everything needed to get the console running and to understand what you are
looking at. Read "What is real and what is not" before changing anything.

---

## 1. Prerequisites

**Node 18.0+ or 20+.** Built and tested on Node 18.20.8 with npm 10.8.2.
Vite 5 declares `^18.0.0 || >=20.0.0`; anything older will fail to start.

```bash
node -v    # must be >= 18
```

Nothing else. No global CLI, no database, no Docker. There are only 3 runtime
dependencies and 5 dev dependencies.

## 2. Run it

```bash
cd console
npm install          # ~15 s, about 70 packages
npm run dev          # http://localhost:5000
```

Other scripts:

```bash
npm run build        # tsc -b && vite build  -> dist/
npm run typecheck    # tsc -b --noEmit
npm run preview      # serve the production build
```

The dev server binds `0.0.0.0`, so it is reachable from other machines on the
LAN as `http://<your-ip>:5000`.

> **If the port is unreachable from another machine**, check the host firewall
> before debugging Vite. On the Actin Ada box most ports are filtered; 5000 is
> open and 5180 is not, which cost an afternoon once. `npm run dev` printing
> "Network: http://..." only means it bound the interface, not that a packet
> can reach you.

## 3. What is real and what is not

**The console runs entirely on mock data.** There are no network calls. Every
figure you see comes from TypeScript modules under `src/registry/`.

This is the single most important thing to know, and **wiring it to the API is
the main job waiting to be done.** The backend exists, is running and is
documented; it is just not called yet.

| | state |
|---|---|
| UI, layout, routing, design system | complete |
| Data | mock, in `src/registry/` |
| State | in-memory, `src/state/console.tsx` |
| Auth | none in the UI (the backend has it) |
| Live video | placeholder tiles, no transport |
| Buttons like "Apply to plant", "Acknowledge" | inert |

Nothing in the UI is a blank placeholder screen. Where a capability is unbuilt
the interface says so explicitly rather than hiding it — that is deliberate,
not unfinished work.

## 4. Where things are

```
src/
  registry/        mock data + the domain model. Start here.
    types.ts         schema: modules, capabilities, models, licences
    models.ts        every ML model, its state and licence
    modules.ts       the six detection modules and their capabilities
    plant.ts         appliances, cameras, sample events
    fleet.ts         the plants on the map, evidence clips
    discovery.ts     review-queue types
    index.ts         the resolver that derives availability
  lib/capacity.ts  GPU and bandwidth budgeting
  state/console.tsx  <-- THE FILE TO REPLACE with API calls
  components/      StatusBar, ModuleRail, Inspector, PlantMap, Icon, primitives
  views/           FleetOverview, CommandDeck, ControlRoom, ModuleView,
                   EvidenceLibrary, ReviewQueue, ModelRegistry
  styles/          tokens.css (both themes) + per-area stylesheets
  data/india.json  simplified state boundaries for the map
public/discovery/  sample frames + proposals for the review queue
```

## 5. Routes

```
/                          fleet map — head office lands here
/site/:siteId              plant command deck
/site/:siteId/live         control room (plant floor, live wall)
/site/:siteId/module/:id   configure one detection module
/site/:siteId/evidence     clip review for one plant
/evidence                  clip review across all plants
/review                    discovery verification queue
/registry                  model reference
```

Plant ids are `chakan`, `wada`, `hosur`, `bhiwadi`, `sanand`, `kharagpur`.

The rail and the right-hand inspector appear only inside a plant. At fleet
level there is no single appliance to budget against and no module to
configure, so showing either would be furniture.

## 6. The idea behind the data model

Worth ten minutes before you touch `src/registry/`.

**Availability is derived, never stored.** Nothing says "this capability is
ready". It is computed from the models it requires:

```
unbuilt     a required model is absent or not in the registry
unlicensed  all models exist, but one cannot ship on its licence
degraded    all resolve, but one fails on this domain
available   switch it on
```

Add a model to `models.ts` and every capability naming it in `requires` lights
up on its own — no component changes. That property is the product's main
architectural claim, so please preserve it when swapping mock data for API
calls: the server computes the same thing, and the UI should render the
server's answer rather than recompute its own.

## 7. Design system

No UI framework, no CSS framework, no Tailwind. Plain CSS with custom
properties.

- All colour, type and spacing tokens are in `src/styles/tokens.css`.
- **Both themes are defined at token level.** The bare `:root` block is the
  complete light palette; `@media (prefers-color-scheme: dark)` and
  `:root[data-theme="dark"]` redefine only the tokens. Never put a colour
  literal inside a component rule — if it only exists inside a media block it
  will not apply in the un-stamped default state.
- **Colour is reserved for plant state.** Red, amber and green mean critical,
  warning and good. The petrol-teal accent is for interaction only, never
  decoration. This follows ISA-101 / IEC 63303 for industrial HMI, which is
  worth knowing because it is a sales point, not just taste.
- Fonts are IBM Plex (Sans, Sans Condensed, Mono) from Google Fonts, linked in
  `index.html`. Numbers use `font-variant-numeric: tabular-nums`.

## 8. Two conventions that look like bugs and are not

**Accuracy and mAP are never shown anywhere in the product.** The values exist
in the registry because training needs them, but no screen renders them and no
API endpoint serves them. An operator cannot act on a mAP, and a score printed
beside a safety check reads as confidence in that check, which it is not. If
you are tempted to surface a model score in the UI, don't.

**`src/data/india.json` uses Survey of India boundaries.** Do not regenerate it
from GADM, Natural Earth or OpenStreetMap. All three depict the Line of
Control, which is unacceptable to Indian customers and runs against Indian law
on depicting the national boundary. There is a warning comment in
`src/components/PlantMap.tsx`. The file is a 48 kB simplified outline that
ships with the bundle on purpose — no tile host, works offline, themes with
the rest of the UI.

## 9. The review queue

`/review` loads `public/discovery/proposals.json` and the frames beside it.
This is real output from the open-vocabulary pipeline: Grounding DINO asked
for "mobile phone" over office camera footage.

- The unit of decision is a **box**, not a frame.
- Keys: `A` correct · `R` wrong · `E` adjust · `S` unsure · `U` undo ·
  `← →` move without deciding.
- Verdicts persist to `localStorage`; the queue resumes where it left off.
- Frames with no proposal stay in the queue on purpose — confirming one is
  genuinely empty is a negative example, which is worth as much as a positive.

If the page says it cannot load proposals, the frames are missing from
`public/discovery/`. It degrades to a proper empty state rather than breaking.

## 10. First task

Replace `src/state/console.tsx` with calls to the control plane API.

The backend is a FastAPI service with interactive docs at `/docs` and
endpoints that already return exactly the shapes this UI needs — sites,
modules with derived availability, capacity load, capability toggles and
camera assignment. Ask for the `dev_backend_deepstream` branch and the API
host when you are ready to start; until then the mock data has the same shape.

Suggested order: the site list on the fleet page, then one plant's modules,
then the capability and camera toggles, then auth.
