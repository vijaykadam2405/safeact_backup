# SafeAct frontend architecture and implementation map

> ANPR now uses the supplied source pages in the shared SafeAct shell. Its current
> structure is documented in [ANPR_INTEGRATION.md](ANPR_INTEGRATION.md). ANPR page,
> component and state directories marked planned in the original map below now
> exist. The active ANPR pages and assets live inside `console/`.

## Current role rule

For API sessions, the frontend reads permissions per site from the backend session. See [the API and environment layout](../console/README.md#environment-and-api-ownership).

In demo mode there are two roles: **Admin** and **User**. Admin has full access across
every plant, module, page and action. Plant selection scopes the displayed data,
not Admin authority. User sees only explicitly shared insights. There are no
separate plant-admin or reviewer roles. Discovery review remains a feature page.
This rule supersedes narrower administrative scope in the original migration plan.

This is the implementation guide for the frontend-only production experience.
Existing information, fixtures, map geometry, model definitions, capacity details,
review tools, and ANPR designs must remain available. The integrated ANPR feature
contains the supplied screens, and the standalone project was removed after verification.

## 1. Application boundaries

- `console/` is the single runnable SafeAct frontend and build target.
- `docs/` contains architecture, feature specifications and integration notes.
- No backend, inference, video recording, hardware control or training service is
  implemented here. Local demo actions must not imply those services ran.

## 2. Directory structure

The first migration creates the app, layouts, auth and feature boundaries while
moving existing views intact. Entries marked **planned** are added when their
behaviour is implemented; empty placeholder directories are not deliverables.

```text
SafeAct/
├── SETUP.md
├── docs/
│   ├── FRONTEND_STRUCTURE.md       This architecture and migration map
│   ├── IMPLEMENTATION_STATUS.md     Implemented work, checks, remaining work
│   ├── ANPR_FRONTEND.md             Existing design-based integration notes
│   └── ...                         All existing engineering references
└── console/
    ├── package.json                One frontend dependency/build contract
    ├── vite.config.ts
    ├── tsconfig.json
    ├── scripts/                    Existing design import/verification scripts
    ├── public/
    │   ├── anpr/assets/             Existing local design assets
    │   ├── anpr/design/             Existing exported editable design data
    │   └── discovery/               Existing proposal JSON and review images
    └── src/
        ├── main.tsx                Mounts the router and application providers
        ├── App.tsx                 Small application entry component
        ├── app/
        │   ├── providers.tsx       Application-wide session provider
        │   └── routes.tsx          Route composition, guards, legacy aliases
        ├── auth/
        │   ├── types.ts            Admin/User, session, grant, permission types
        │   ├── permissions.ts      Pure plant-scoped permission rules
        │   ├── SessionProvider.tsx Local demo identity/grants, storage feedback
        │   ├── RequireAccess.tsx   Route-level permission boundary
        │   └── Login.tsx           Explicit frontend demo sign-in
        ├── layouts/
        │   ├── Breadcrumbs.tsx     Shared navigation context
        │   ├── FleetShell.tsx      Authorised multi-plant page layout
        │   └── PlantShell.tsx      Selected plant shell and access context
        ├── components/             Existing shared UI; preserve exports/content
        │   ├── StatusBar.tsx
        │   ├── ModuleRail.tsx
        │   ├── Inspector.tsx
        │   ├── PlantMap.tsx
        │   ├── Icon.tsx
        │   └── primitives.tsx
        ├── features/
        │   ├── home/FleetOverview.tsx
        │   ├── plants/PlantOverview.tsx
        │   ├── command-deck/CommandDeck.tsx
        │   ├── modules/ModuleView.tsx
        │   ├── control-room/ControlRoom.tsx
        │   ├── evidence/EvidenceLibrary.tsx
        │   ├── discovery/ReviewQueue.tsx
        │   ├── model-registry/ModelRegistry.tsx
        │   ├── administration/SharedAccess.tsx
        │   └── anpr/
        │       ├── AccessAnpr.tsx   Preserved existing renderer during migration
        │       ├── design.ts       Existing design lookup and loader
        │       ├── AnprLayout.tsx  planned: supplied GateTrack shell integration
        │       ├── routes.tsx      planned: explicit nested operational routes
        │       ├── types.ts        planned: vehicle/driver/visit/document types
        │       ├── state/          planned: shared entry/exit drafts and records
        │       ├── components/     planned: supplied StepBar and reusable panels
        │       └── pages/          planned: supplied page components, adapted
        │           ├── Dashboard.tsx, GateCameras.tsx, Reports.tsx
        │           ├── Security.tsx, AuditLogs.tsx, TransactionDetail.tsx
        │           ├── vehicles/   List, registration, selected vehicle details
        │           ├── drivers/    Directory, registration, selected driver
        │           └── gate/
        │               ├── entry/  Capture → verify → material/weight → review
        │               └── exit/   Capture/match → driver → weight → confirmation
        ├── state/
        │   └── console.tsx         Plant-keyed configuration and persistence
        ├── registry/               Existing domain definitions remain canonical
        │   ├── types.ts
        │   ├── models.ts
        │   ├── modules.ts
        │   ├── inferenceKinds.ts
        │   ├── index.ts            Dependency availability resolver
        │   ├── plant.ts            Original camera/config/event fixtures
        │   ├── fleet.ts            Original plants/evidence/category fixtures
        │   └── discovery.ts        Proposal/annotation schema and helpers
        ├── data/
        │   ├── india.json          Preserve existing map boundaries
        │   └── plants.ts           Explicit plant fixture ownership
        ├── services/               planned: typed data contracts/mock adapters
        ├── lib/
        │   ├── capacity.ts         Existing estimates, accepting plant cameras
        │   └── storage.ts          Safe JSON storage shared by new state
        └── styles/
            ├── tokens.css          Existing themes/tokens
            ├── app.css, fleet.css, floor.css, review.css
            ├── foundation.css      Session, sharing, overview, responsive UI
            └── anpr.css, anpr-design.css
```

## 3. Ownership and imports

1. `app/` composes features, layouts and providers; business logic stays outside.
2. `features/` owns complete product workflows. A feature can import shared UI,
   auth, registry, state and data. It must not create a second browser router.
3. `auth/permissions.ts` owns permission decisions. Components do not infer
   access from labels, hidden buttons, browser URL fragments or arbitrary grants.
4. `state/console.tsx` owns configuration for the selected plant, never a single
   global assignment reused by every plant. Plant switching remounts that scope.
5. `registry/` remains the source of model/capability definitions. Model lifecycle
   and per-plant deployment are distinct concepts.
6. Fixture ownership is explicit. The original Chakan camera list is not silently
   presented as the verified inventory of every other plant.
7. New persistence uses versioned keys containing the plant identifier. Discovery
   also needs the review-run identifier; ANPR drafts also need the visit identifier.
8. Shared components must not import a feature's page or maintain a separate role.

## 4. Routes and page flow

| URL | Page | Access |
| --- | --- | --- |
| `/login` | Demo sign-in/session selection | Public |
| `/` | Home map, authorised totals and attention list | Signed-in |
| `/site/:siteId` | Plant overview or shared summary | Admin or analytics grant |
| `/site/:siteId/command` | Category cards plus existing supporting details | Plant admin |
| `/site/:siteId/live` | Control room | Plant admin |
| `/site/:siteId/evidence` | Evidence room, locked to this plant | Plant admin |
| `/site/:siteId/review` | Discovery review | Plant admin |
| `/site/:siteId/registry` | Model reference and later deployment history | Plant admin |
| `/site/:siteId/access` | Shared access administration | Plant admin |
| `/site/:siteId/module/:moduleId` | Existing generic module configuration | Plant admin |
| `/site/:siteId/module/access/*` | ANPR specialised workspace | Permission per subpage |
| `/evidence`, `/review`, `/registry` | Retained entry URLs, scoped/redirected safely | Plant admin |

ANPR subpages use the same session. `dashboard` requires the module analytics
grant and `reports/*` the reports grant for a shared User; all operational and
configuration pages require administration of this plant. Grants name a source
plant and recipient identity/home plant, with optional expiry and revocation.

## 5. Existing view migration map

| Original | Destination | Preservation rule |
| --- | --- | --- |
| `views/FleetOverview.tsx` | `features/home/` | Keep map, totals, category bars, ranking |
| `views/CommandDeck.tsx` | `features/command-deck/` | Keep cards, events and camera load |
| `views/ModuleView.tsx` | `features/modules/` | Keep checks, assignments, dependency details |
| `views/ControlRoom.tsx` | `features/control-room/` | Keep all monitoring information |
| `views/EvidenceLibrary.tsx` | `features/evidence/` | Keep filters, verdicts, pass-2 metadata |
| `views/ReviewQueue.tsx` | `features/discovery/` | Keep shortcuts, undo, box editing, export |
| `views/ModelRegistry.tsx` | `features/model-registry/` | Keep all technical columns and inference table |
| `views/anpr/*` | `features/anpr/` | Preserve existing screens, assets and local records |

## 6. Supplied ANPR integration checklist

The supplied project declares React 19, `react-router` 8, Vite 8, Tailwind 4,
Lucide and Recharts. The console declares React 18, React Router DOM 6 and Vite 5.
Do not concatenate package manifests or mount the supplied RouterProvider inside
SafeAct. Adapt imports/routes and validate the chosen compatible dependency set.

- Retain dashboard activity, verdict, material-flow, overstay, expiry and security
  information; retain vehicle/driver records, documents, reports and audit fields.
- Replace root-absolute navigation with the selected plant/module base.
- Use the shared Admin/User contract. Existing security/operator labels can remain
  job designations; they do not introduce additional permission roles.
- Carry one entry/exit draft across pages. Detail pages resolve selected IDs.
- Replace unconditional validation flags with actual required-field rules.
- Distinguish timer-based recognition/upload demos from integrated service results.
- Scope Tailwind/global styling to avoid changing existing console pages.
- Keep the current design renderer available until source-based replacements
  preserve their information and are visually/behaviourally verified.

## 7. Implementation sequence and verification

1. Document structure first, then move views intact and extract routes/layouts.
2. Establish shared demo session, scoped grants and plant-owned configuration.
3. Connect overview/navigation/evidence to that scope, keeping existing content.
4. Integrate supplied ANPR components and connected drafts incrementally.
5. Expand remaining workflows, reports, diagnostics and audit views.

Each increment must pass TypeScript/production build and appropriate meaningful
checks. Permission tests cover direct routes, wrong recipients, expiry/revocation
and administrative scope. Plant-switching checks ensure one plant's settings do
not change another's. UI verification covers retained information, navigation,
forms, mobile/desktop layouts and explicitly labelled demo limitations.
