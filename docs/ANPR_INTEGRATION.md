# ANPR as a native SafeAct module

## Application integration

Access & ANPR now renders inside the same `app` grid and `PlantShell` as other
SafeAct pages. `StatusBar`, plant selection, account, theme switch, `ModuleRail`
and breadcrumbs remain visible on every ANPR page. Module sections are ordinary
in-app tabs; there is no second website, browser router, login or sidebar.

The 22 supplied page components and StepBar were copied from `anpr code/src/`
into `console/src/features/anpr/` and adapted. The original reference remains
unchanged. `LegacyAccessAnpr.tsx`, exported design data and assets remain as
reference material; the active module does not render the old design canvas.

## Code map

| File/folder | Responsibility |
| --- | --- |
| `console/src/app/routes.tsx` | Shared shell and permission boundary |
| `console/src/features/anpr/AccessAnpr.tsx` | Module tabs and lazy page routes |
| `features/anpr/navigation.ts` | Supplied navigation mapped to plant/module routes |
| `features/anpr/pages/` | Adapted supplied dashboard, records, reports, cameras and workflows |
| `features/anpr/components/StepBar.tsx` | Reused workflow progress |
| `features/anpr/components/SavedRecords.tsx` | Previously saved records and new gate transactions |
| `features/anpr/state/AnprProvider.tsx` | Plant-scoped local collections, draft values, activity and file selection |
| `features/anpr/state/weight.ts` | Inbound validation/net weight calculation |
| `features/anpr/native-base.css` | Responsive layout and semantic shared styling |
| `console/scripts/build-anpr-styles.mjs` | Compile scoped supplied utilities against SafeAct tokens |
| `console/src/styles/anpr-native.css` | Generated CSS imported only by ANPR |

Paths beginning `features/` in the table are relative to `console/src/`.

## Design system

The module inherits SafeAct's typography, surfaces, borders, radius and light/dark
theme. Supplied utility classes are compiled with Tailwind as a development-only
tool and scoped to `.anpr-module`; no Tailwind reset or GateTrack global theme is
loaded. Palette values and chart fills use `tokens.css` variables. Page content
flows at usable text sizes instead of scaling a 1,700px design canvas.

`npm run build` regenerates the module CSS. When changing classes during local
development, run `node scripts/build-anpr-styles.mjs` to refresh that stylesheet.

## Routes and behaviour

All routes start with `/site/:siteId/module/access/`:

- `dashboard`: supplied analytics, yard count, operational summaries and charts.
- `inbound/capture → verify → material → review`: entry workflow.
- `outbound/capture → documents → weight → match → review`: exit workflow.
- `cameras`, `vehicles`, `vehicles/new`, `vehicles/:id`.
- `drivers`, `drivers/new`, `drivers/:id`.
- `security`, `reports`, `audit`, `users`, `transaction/:id`, `settings`.

Earlier `captured` and `detail` routes are retained. The original source's
`/gate/entry/*`, `/gate/exit/*` and root directory navigation are mapped internally
by the navigation adapter. Browser Back/Forward stay in the existing router.

Admin has full access. User sees only granted analytics/reports; operational
records are excluded from the shared dashboard. There is no module-specific role
or sign-in. Report export remains admin-only.

Vehicle and driver registration updates their directories. Users and blacklist
changes persist across page navigation. Inbound weight/notes and outbound
driver/documents/weight draft values are plant-scoped. Inbound review reflects
edited gross/net values. Confirmation requires the review checkbox; outbound
documents and weight steps have meaningful required-field checks. Local gate
confirmations create transaction and activity records. CSV report export works.

Local image/PDF selection retains the supplied document panels. Selecting a file
does not upload it or verify its contents; image captures show a local preview.
Recognition, camera feeds, document validity and sensor results remain demo data.
No physical gate opens. Some detailed historical summaries retain the supplied
example records until backend data contracts are connected.

New state uses `safeact:anpr:v2:<siteId>`. Previous v1 data is not overwritten;
retained records appear in the appropriate page's saved-records table.
Passwords and document contents are not persisted in ANPR storage.

## Verification

- `npm run build`: generated styles, strict TypeScript and production bundling.
- `npm run test:foundations`: shared permissions, credentials and plant ownership.
- `npm run test:anpr`: navigation adapters, all 22 source pages inside the shared
  shell, shared-dashboard restrictions and token-based CSS isolation.
- `node scripts/verify-anpr.mjs`: retained original design/asset integrity.

The ANPR pages are lazy-loaded individually; charts are shared between dashboard
and reports. Existing non-ANPR pages retain their styles and routes.

Final checks passed: strict production build, 64 ANPR integration checks across
22 pages, 79 foundation checks, and retained design/asset verification. Browser
checks covered the shared shell, capture-to-review navigation, edited gross/net
weight propagation, review confirmation gating, camera expansion, configuration,
light/dark themes and a 390px viewport. No runtime errors were observed in that
verification tab. Test weight edits were restored to the supplied default.
Preview screenshots are saved under `docs/screenshots/anpr-integrated-*.png`.
