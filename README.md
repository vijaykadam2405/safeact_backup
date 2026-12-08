# SafeAct Vision Console

SafeAct is a plant operations console for configuring cameras and detection models,
monitoring safety and quality, reviewing evidence, and managing vehicle gate visits.
The React and TypeScript application lives in `console/`. Vite builds it, React
Router selects the workspace, and React Context carries session and plant state.

## How operators use SafeAct

1. Sign in and open a plant from Fleet Overview or the System Map. The six demo
   sites are Chakan, Wada, Hosur, Bhiwadi, Sanand and Kharagpur. They share the
   same screens. The site ID in the URL selects that plant's records.
2. Register a plant with its name, city, state and exact coordinates. Name
   matching ignores case and repeated spaces. The location picker supports
   Google Maps with a configured key, alternative map search and coordinate
   entry. The fleet map groups nearby plant markers for individual selection.
3. In Control Room, use Live Wall, Cameras, Models & Detections, or Health &
   Diagnostics. Camera inventory and assignments belong to a plant. Model
   definitions and their detection classes belong to the fleet catalogue.
4. Open a detection workspace to review plant activity. PPE & Personnel,
   Industrial Vehicles, Surface & Weld Defects, Instrument Reading and Metrology
   have dashboard, incident/proof, policy or calibration, camera and sub-model
   views. Empty sections can display a dash when there are no observations.
5. Access & ANPR covers inbound and outbound gate workflows, weighing,
   transactions and their detail pages, gate cameras, vehicles, drivers,
   security, reports, activity, users and sub-models.
6. Evidence Room supports evidence review. Discovery Review includes a Chakan
   sample proposal run. Shared Access manages grants for eligible plant views.

## Data, permissions and integration status

| Administrator | Sign-in and data |
| --- | --- |
| `admindemo@actin.co.in` | Use the existing demo password `admin123`. Opens the sample plants, cameras, models and gate records. The legacy local username `admin` opens the same demo account. |
| `admin@actin.co.in` | Opens the operational workspace. In browser-local mode, choose and confirm a password of at least 12 characters on first sign-in. Plants, cameras and model definitions start empty and persist separately from demo data in this browser. |

With `VITE_SAFEACT_API_URL` unset, add a plant from Fleet Overview, configure its cameras
in Control Room, and register models in Model Registry. A locally saved camera stays
offline until a real camera service is connected. Monitoring and gate views retain their navigation and sections when operational records are unavailable. Clearing site storage removes the
local configuration and password. Local sign-in provides no server-side access control.

With an API URL configured, the demo email still opens the local demonstration.
The operational email must be provisioned on the server with the intended site permissions.
Site membership, camera inventory and connection probes come from the API. The current
site adapter reads the server directory. Plant creation must be performed on the server.
Model definitions still use browser storage. The HTTP camera adapter currently has no
batch saves, deletion or assignment writes.

The Vercel presentation deploy uses `npm run build:demo` from `console/`. It accepts only
`admindemo@actin.co.in`, uses local demo fixtures and disables the operational API.
For local operational development, use the normal dev or build command.

## Where the code and settings live

- `console/src/main.tsx` mounts the app. `src/app/routes.tsx` defines pages and
  guards. All subsequent source paths in this list are relative to `console/`.
- `src/features/` contains the fleet and plant workflows. `src/auth/` holds
  sessions and permission checks. `src/state/` and `src/hooks/` coordinate reads
  and updates. `src/domain/`, `src/data/` and `src/registry/` define records,
  fixtures, model capabilities and validation.
- `src/services/contracts.ts` defines the service interface. `src/services/index.ts`
  chooses the adapters. HTTP transport, login and cameras live in
  `src/services/api/`; local implementations live in `src/services/mock/`.
- `src/config/env.ts` reads the two public build settings documented in
  the private `console/.env`: `VITE_SAFEACT_API_URL` and `VITE_GOOGLE_MAPS_API_KEY`. Backend
  CORS settings belong on the API server. Private environment values are
  excluded from the project manifest.

## Run, test and hand off

On Windows run `.\setup.cmd` from the project root to install and build, then
run `.\start.cmd` and open http://localhost:5000. From `console/`, run
`npm.cmd run typecheck` and `npm.cmd run build`. The test scripts cover
foundations, domain logic, ANPR integration, PPE logic and PPE browser workflows.

The December 8, 2026 cleanup removed seven unreferenced components and shared
the proof timestamp formatter across five viewers. The cleanup build, 260
automated checks and 35 PPE browser checks passed before the seven-file
deletion. TypeScript and manifest verification passed after deletion.

See [SETUP.md](SETUP.md) for startup, [the frontend map](docs/FRONTEND_STRUCTURE.md)
for architecture, [implementation status](docs/IMPLEMENTATION_STATUS.md) for
coverage, and the [backend engineering handoff](output/pdf/SafeAct-backend-engineering-handoff.pdf)
for the proposed backend.

## Configuration and integrity

The [console README](console/README.md) describes the API adapters, public environment variables and backend CORS settings.

From the project root, run `npm.cmd --prefix console run md5:check` to compare the working tree with [SafeAct.md5](SafeAct.md5). After an intentional change, run `npm.cmd --prefix console run md5:update`, review the manifest diff, and check again.

The update command copies this README into the top of the manifest as readable
comments, followed by the file count and checksums. Update the README when
features or integrations change so the next manifest includes the new description.

The manifest covers application source, shipped public assets, scripts, dependency/build files, deployment configuration and selected setup/engineering handoff documents. Logs, private environment files, installed packages, build output, historical QA evidence and the manifest itself are excluded. Hashes describe exact file bytes, including line endings. MD5 detects accidental changes here; it does not authenticate a release.
