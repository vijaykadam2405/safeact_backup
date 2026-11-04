# Access & ANPR frontend

> The active module now reuses the supplied page components within the SafeAct
> shell. See [ANPR_INTEGRATION.md](ANPR_INTEGRATION.md) for current architecture,
> routes, design tokens and verification. The design-renderer details below are
> retained as historical reference; that standalone shell is no longer active.

## Foundation migration update

The existing implementation is now under `console/src/features/anpr/` and uses
the shared SafeAct Admin/User demo session. Routes enforce per-recipient analytics
and report grants; operational pages require administration of the selected
plant. Effective sharing is managed at `/site/:siteId/access`. Earlier ANPR
preview grants remain preserved as historical records and no longer grant access.
See `FRONTEND_STRUCTURE.md` and `IMPLEMENTATION_STATUS.md` for the supplied
source-based ANPR merge plan and the work that remains.

The supplied GateTrack design is integrated at `/site/:siteId/module/access`.
The existing SafeAct category links open the workspace; the sidebar returns to
the selected plant. Other SafeAct modules retain their existing pages.

## Design references

- Figma: https://www.figma.com/design/CdDMEzb9KyHhpFadrtoSc8/safeact-anpr
- Published interaction reference: https://node-chorus-59873381.figma.site
- The supplied link selects background rectangle `38:2`. Screens are separate
  frames on Page `0:1`.

Figma MCP design contexts were imported as editable DOM layout data and native,
module-scoped CSS. This is not an iframe or a screenshot of the design. Assets
are local in `console/public/anpr/assets`; design data is in
`console/public/anpr/design`. No Tailwind dependency was added.

`console/scripts/import-anpr.mjs` accepts the JSON design-context export used for
the import. `download-anpr.mjs` saves its asset URLs locally and creates an asset
manifest. The resulting application runs from committed local data and assets;
it does not require a Figma connection or temporary Figma URLs at runtime.

## Screens

- Dashboard: gate metrics, activity, verdicts, material flow, watchlist, expiry
  notices, recent vehicle entries, security summary.
- Inbound: capture, recognition result, identity/documents, material/weighbridge,
  full review, authorization confirmation.
- Outbound: capture, recognition, driver picker and document uploads,
  weighbridge, transaction match, final review, authorization confirmation.
- Nine-camera monitor, with camera expansion and offline state.
- Vehicle registry, registration, profile and registration confirmation.
- Driver directory, registration, profile and registration confirmation.
- Blacklist registry and add/reactivate/deactivate interactions.
- Daily/monthly/yearly reports and CSV export.
- Audit registry with additional actions recorded in the current plant.
- Users, Admin/User role selection and shared insight grants.
- Transaction timeline/detail, demo sign-in and integration settings.

## Behavior and integration boundaries

This is frontend-only. Camera images, ANPR results, document validity, timestamps,
initial records and weighbridge readings are fixtures from the supplied design.
Capture follows the designed demo states. Uploads select local image/PDF files;
they are not uploaded to any service. A file attachment does not verify the
document's contents. No gate opens and no hardware is controlled.

New records, grants and audit entries are stored under the versioned plant key
`safeact:anpr:v1:<siteId>` in browser local storage. File contents and passwords
are not persisted. Filters and draft form fields are session state.

The frontend supports only Admin and User. Admin manages the selected plant.
The User preview is limited to explicitly granted, read-only insights. This is
a permission-preview workflow, not production authentication; APIs must enforce
permissions and plant isolation when integration is added.

The supplied 1920px desktop layout is retained. Smaller workspaces scale the
design canvas to keep the layout intact, with independent navigation and scrolling.
Long review pages scroll and the weighbridge continuation footer remains reachable.

## Run and validate

From `console`: `npm run dev`. Run `npm run build` for TypeScript and production
bundling. The Access & ANPR workspace is lazy-loaded, and each design page loads
only when opened. `node scripts/verify-anpr.mjs` checks all local design assets,
screen references and imported native CSS.

Before production, connect authentication, server-enforced permissions, plant
data, signed media URLs, ANPR results, document verification, weighbridge events,
entity APIs, transaction persistence and audit APIs. The design contains sample
dates and values that must be replaced by those integrations.
