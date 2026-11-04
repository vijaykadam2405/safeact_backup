# SafeAct — AI Handoff and Project Context

**Handoff date:** 30 October 2026  
**Working directory:** `C:\Users\vijay\Desktop\Projects\SafeAct`  
**Application directory:** `C:\Users\vijay\Desktop\Projects\SafeAct\console`

## 1. Product purpose

SafeAct Vision is an industrial safety and plant-operations dashboard. It is
intended to give a plant admin visibility over camera-based safety detection,
evidence, live-control-room information, model/module configuration, and a
vehicle Access & ANPR workflow.

The current application is a **frontend demo only**. It contains no production
API, authentication service, database, live camera transport, ANPR inference
service, or file upload backend. All records are fixtures in TypeScript and
browser-local state. Do not describe demo buttons, recognitions, recordings, or
access control as production-connected.

## 2. User's product direction and non-negotiable requirements

The user has repeatedly made the following decisions:

1. Keep the existing frontend information. Change, rearrange, and improve it;
   do not remove information unless the user explicitly asks to remove that
   text/component.
2. There are only two roles: **Admin** and **User**.
   - Admin has full access for its plant.
   - User has only the explicitly shared read-only analytics/reports access.
   - Do not divide users into plant-specific types on the login screen.
   - Login remains a simple username/password form.
3. Integrate ANPR inside the SafeAct website. It must reuse the SafeAct layout,
   navigation, styling system, plant scope, and authorization rather than feel
   like a separate application or merely link to another website.
4. The provided `anpr code` folder is source/reference material. Its functional
   screens have been brought into `console/src/features/anpr`; the original
   folder should be retained rather than used as a second app.
5. Work page-by-page and preserve context between each requested refinement.
6. For top bars, remove only the explicitly-requested telemetry blocks;
   retain SafeAct branding, the selected plant identity, plant selector,
   account identity, sign-out, and theme switch.

## 3. Current implementation state

### Shared shell

- The top bar shows SafeAct Vision, selected plant name/location/shift,
  authorized plant selector, account, sign-out, and theme toggle.
- **Removed globally from the top bar:** Inference Load, Ingest, Streams Armed,
  and Appliance. This was an explicit user request.
- The left rail is SafeAct's main navigation and is plant-scoped.
- A full right-side **Plant Information** inspector exists on standard module
  pages. It now starts collapsed and is opened with the hamburger-style
  `Plant information` button. This change should remain. It applies only where
  an inspector exists, not on intentionally full-width pages.

### Home / fleet overview

- The top status bar has SafeAct branding and session controls only; the prior
  Actin Industrial / plant-online / camera-armed / critical-open summary was
  removed.
- The `Home · Fleet overview` title and introductory sentence were removed.
- The analysis/dashboard layout was adjusted so the main summary/map content
  aligns and the attention/category panels appear as the supporting column.

### Command deck

- Removed the Live Events and Load by Camera sections at the user's request.
- Top-bar telemetry is now absent here as it is globally.
- The Plant Information inspector uses the hamburger control.

### Control room

- Top-bar telemetry is now absent.
- The former red active-alarm banner was removed.
- The header metrics are now: `cameras clear`, `people detected`, `PPE alerts`,
  and `active alerts`.
- The right sidebar contains Shift Summary and Recent Events.
- Removed the subtitle: `Chakan · live camera wall · demo view updates at 1 fps`.
- Important: **the camera wall was not removed.** Chakan has the supplied
  detailed camera inventory and displays tiles. Other plants currently have no
  detailed camera fixtures, so their existing, intentional empty state says
  `No camera inventory supplied`.

### Evidence

- Removed this requested descriptive text:
  `Every supplied clip for this plant, with the pass-2 verdict against each...`
- Evidence clips and their verdict data remain.

### Access & ANPR

- ANPR is integrated at `/site/:siteId/module/access/*`, inside the main SafeAct
  application and SafeAct navigation. It is lazy-loaded, but not external.
- It contains Overview, inbound/outbound gate flow, gate cameras, vehicles,
  drivers, security, reports, activity, users, transaction details, and
  configuration.
- Native ANPR styling is in `console/src/styles/anpr-native.css`; generated
  reference/design styling is in `anpr-design.css` and `anpr.css`.
- ANPR state is browser-local through `AnprProvider`; camera/ANPR records are
  supplied fixture data. There is no real OCR, video, weighbridge, or server.

## 4. Why the Wada Control Room screenshot is empty

The user recently saw Wada's Control Room showing 0/0 and believed the camera
wall had been removed. This is not a regression from the layout changes.

- `console/src/data/plants.ts` intentionally returns the detailed `CAMERAS`,
  assignments, and events only for `chakan`.
- For every other site it returns `cameras: []`, then filters only that plant's
  existing evidence records.
- `console/src/features/control-room/ControlRoom.tsx` renders the empty state
  when the supplied detailed camera list is empty.
- `console/src/registry/fleet.ts` still says Wada has 16 cameras as an overall
  **plant summary**. That number does not include feed metadata (names, zones,
  per-camera configuration) required to construct the live-wall tiles.

If the desired product behaviour is that Wada and every other plant should show
a camera wall, the next task is to add real camera fixture data (or API data)
per plant. Do **not** fake the wall by reusing Chakan's camera names without
the user's instruction.

## 5. Project structure

```text
SafeAct/
  anpr code/                   Original standalone/reference ANPR source
  console/                     Active SafeAct React app — edit here
    src/
      app/                      App providers and router
      auth/                     Demo session, roles, permissions, login
      components/               Shared UI: status bar, rail, inspector, map
      data/                     Per-plant fixture selection
      features/
        home/                   Fleet overview
        plants/                 Plant overview
        command-deck/           Command deck
        control-room/           Camera-wall/control room
        evidence/               Evidence library
        modules/                Detection module configuration
        anpr/                   Integrated Access & ANPR workspace
        administration/         Shared access management
        discovery/              Discovery review queue
        model-registry/         Model registry screen
      layouts/                  FleetShell and PlantShell
      lib/                      Storage, capacity/load calculation
      registry/                 Domain fixture models, plants, cameras, events
      state/                    Browser-local console configuration state
      styles/                   Token and feature CSS
    scripts/                    Build and fixture verification scripts
    public/                     Static files, ANPR design assets, review frames
  docs/                         Product, architecture, ML/backend planning docs
  setup.cmd                    One-time install/build setup for Windows
  start.cmd                    Windows development server launcher
  SETUP.md                     Quick-start and older background documentation
```

## 6. Route map

| Route | Purpose | Access |
|---|---|---|
| `/login` | Username/password demo login | Public |
| `/` | Fleet/home overview | Signed-in user |
| `/site/:siteId` | Plant overview | Plant viewer |
| `/site/:siteId/command` | Command deck | Admin |
| `/site/:siteId/live` | Control room / camera wall | Admin |
| `/site/:siteId/evidence` | Plant evidence | Evidence permission |
| `/site/:siteId/review` | Discovery review | Discovery permission |
| `/site/:siteId/registry` | Model registry | Registry permission |
| `/site/:siteId/access` | Shared-access management | Admin |
| `/site/:siteId/module/:moduleId` | Detection module configuration | Admin |
| `/site/:siteId/module/access/*` | Integrated Access & ANPR | Permission-specific |

Legacy `/evidence`, `/review`, and `/registry` paths redirect into the signed-in
user's home plant workspace.

## 7. Data, state, and permissions

### Data sources

- `src/registry/fleet.ts`: high-level plants and evidence items.
- `src/registry/plant.ts`: detailed Chakan appliance, camera, assignment, and
  event fixtures.
- `src/registry/modules.ts` and `models.ts`: detection modules, capabilities,
  models, availability and licensing concepts.
- `src/data/plants.ts`: scopes the detailed data by `siteId`.

### State

- `src/state/console.tsx`: active plant configuration, enabled capabilities,
  assigned cameras, appliance, FPS and derived capacity load.
- `src/auth/SessionProvider.tsx`: demo session and cross-plant shared grants.
- `src/features/anpr/state/AnprProvider.tsx`: local ANPR records/state.
- Changes persist only in browser `localStorage`; they are not shared between
  people or devices and are not server records.

### Demo accounts

| Username | Password | Role / default plant |
|---|---|---|
| `admin` | `admin123` | Admin, Chakan |
| `user` | `user123` | User, Wada |

The current `user` account is deliberately generic in the login screen. The
application can create fixtures for named users internally, but they are not
separate login identities unless authentication is later implemented.

### Permission model

- Admin: full access only at the admin's scoped plant.
- User: `plant.view` plus only shared grants for analytics, ANPR analytics, or
  reports.
- Grant and revoke screens update browser-local state.
- This is UI authorization, not backend security. Production must enforce every
  permission on the server/API.

## 8. Important active files

| File | Why it matters |
|---|---|
| `console/src/app/routes.tsx` | Top-level routes, plant scope, ANPR integration |
| `console/src/components/StatusBar.tsx` | Global top bar; the requested telemetry removal is here |
| `console/src/layouts/PlantShell.tsx` | Plant layout and collapsible Plant Information control |
| `console/src/components/Inspector.tsx` | Right-side Plant Information content |
| `console/src/features/control-room/ControlRoom.tsx` | Camera wall, counts, empty-state logic |
| `console/src/data/plants.ts` | Explains Chakan-only detailed camera fixtures |
| `console/src/features/anpr/AccessAnpr.tsx` | ANPR shell and sub-route integration |
| `console/src/auth/SessionProvider.tsx` | Login/session/grant state |
| `console/src/state/console.tsx` | Configuration state and capacity derivation |
| `console/src/styles/app.css` | Shared structural/layout CSS |
| `console/src/styles/floor.css` | Control-room CSS |
| `console/src/styles/anpr-native.css` | Integrated ANPR styling |

## 9. Running the application on Windows

Use PowerShell exactly as follows:

```powershell
cd "C:\Users\vijay\Desktop\Projects\SafeAct"
.\setup.cmd       # first time, or after dependency changes
.\start.cmd
```

Open `http://localhost:5000`. Keep the terminal open. Press `Ctrl+C` to stop.

Why earlier commands failed:

- `cd /d ...` is CMD syntax, not PowerShell syntax.
- PowerShell requires `./` or `.\` before a script in the current folder.

For an already-set-up project, only run `.\start.cmd` from the project root.
The scripts use `npm.cmd`, avoiding common PowerShell execution-policy issues.

## 10. Validation commands

Run from `SafeAct\console` when the user asks for validation:

```powershell
npm run typecheck
npm run test:foundations
npm run test:anpr
npm run build
```

`setup.cmd` already runs the production build. The current project root does
not have a `.git` directory, so `git status` and `git diff` do not work there.

## 11. Remaining work / recommended next steps

1. **Confirm visual intent page-by-page before removing any UI.** The user is
   sensitive to content disappearing. Explain whether a view is empty due to
   missing fixture data versus an actual code change.
2. **Populate all plants with detailed camera fixtures** if control-room walls
   are required for Wada, Hosur, Bhiwadi, Sanand and Kharagpur. Prefer actual
   source data from the user/backend.
3. **Review ANPR end-to-end against the original reference source** in `anpr
   code`. Ensure each desired screen and interaction made it into
   `console/src/features/anpr`, then remove dead legacy code only after explicit
   confirmation and a regression check.
4. **Replace fixture/localStorage layers with APIs** when backend details are
   provided: session/auth, plant list, cameras, live events/evidence, module
   availability, configuration mutations, access grants, and ANPR records.
5. **Connect ANPR/inference/video services** only with confirmed API contracts.
   Current image/video and inference UI remains presentation/demo data.
6. **Keep roles simple**: Admin vs User. Do not add a third Review role or a
   plant-selection role picker unless the user requests it.

## 12. Documentation caveat

`SETUP.md` contains useful architecture background but also older statements
that predate the current login and feature-based source tree. The most reliable
description of current behaviour is the source files listed in section 8 and
this handoff. The supporting planning documents live under `docs/`, including
`ANPR_INTEGRATION.md`, `ANPR_FRONTEND.md`, and `FRONTEND_STRUCTURE.md`.

## 13. Platform update (Phases 0-4, 30 October 2026)

**Correction to sections 3 and 7:** Admin is application-wide (see `console/src/auth/permissions.ts`); plant selection scopes data only. Roles remain Admin and User; `auth/roles.ts` holds permission presets so future roles are data.

New generic layers (no plant-specific logic; all demo data comes from `services/mock/seed.ts` and is generated for every plant):

- `domain/`: pure types and rules (model definitions, cameras, analytics, sharing, validators).
- `services/`: typed contracts and the demo adapter. Swap `services/index.ts` for an HTTP adapter to connect a backend.
- `hooks/data.ts`: data hooks over the services.
- Command Deck: model catalogue, one schema-driven model detail page, add-model wizard (`features/command-deck`).
- Control Room: tabs Live wall, Cameras, Model assignment, Health (`features/control-room`).
- Plant Overview: widget registry (`features/plants/widgets.tsx`) with URL filters; recipients only get widgets covered by their shared scopes.
- Sharing: policies, requests, groups, audit, direct grants (`features/administration`). A policy creates session grants, which the route guards enforce.

Cameras are unified: `state/console.tsx` loads the camera list from `services` for every plant (a supplied inventory in `data/plants.ts` keeps its names in the seed). Module "cameras running this module" is now derived from Control Room model assignments (one store, `CameraAssignment.moduleId`); groups snapshot members at creation; everything is browser-local and is UI authorization only. Checks: `npm run test:domain` (56), `test:foundations`, `test:anpr`. A pre-change copy of `src` is in `_snapshots/`.

### Clean-up (3 November 2026)

Unused files were moved, not deleted, to `_removed/` at the project root (safe to delete once you are happy): the 77 design PDFs and 5 PNGs from `anpr code/src/imports`, the unused legacy ANPR renderer (`LegacyAccessAnpr.tsx`, `anpr.css`, `anpr-design.css` and the three import/download/verify scripts), and the generated Figma screenshots and prototype. `public/anpr` and `features/anpr/design.ts` stay because the ANPR "Design Specs" tab uses them. Dead CSS (status-bar gauges, plant health card, unused event-row styles), the unused font link in `index.html`, and unused helpers (`auth/roles.ts`, `toCameraSummary`, `getModel`, `clearRole`) were removed. `ModelCatalogue.tsx` is no longer shown on the Command deck, so model detail pages are reachable only by direct URL.
