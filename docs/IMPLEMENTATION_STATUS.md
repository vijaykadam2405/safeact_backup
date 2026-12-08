# Frontend implementation status

The current frontend includes optional HTTP adapters for login, session/site discovery, individual camera configuration and connection probes. Other service domains continue to use the demo adapter. See [environment and API ownership](../console/README.md#environment-and-api-ownership) for the integration boundary and CORS requirements. Historical implementation notes below describe the work at the time they were written.

## Module workspaces

PPE & Personnel retains its safety overview, incident review, zone requirements,
coverage and configuration. Industrial Vehicles, Surface & Weld Defects,
Instrument Reading and Metrology each have a plant-scoped overview, evidence
view, camera coverage and configuration. System Map and Command Deck link to
these workspaces. Camera coverage uses Control Room assignments. Events are
plant-scoped samples, and an empty view means no matching sample was supplied.

## ANPR native integration

The supplied 22 page components and StepBar are integrated into SafeAct's layout,
router, design tokens and Admin/User permissions. The separate GateTrack shell
and scaled design canvas are no longer used by the active route. Module pages
load individually. Local collections, selected-file handling, review validation,
inbound weight calculation and report export are connected. Old saved records
remain accessible. See [ANPR_INTEGRATION.md](ANPR_INTEGRATION.md) for details and
the remaining demo/service boundaries. The standalone folder and local snapshots
were removed after the integrated pages were verified. Active ANPR and Discovery
assets are in `console/public`.

## Login form update

The login page now contains username and password fields with password visibility,
required-field validation and invalid-credential feedback. It has no account,
role or plant selector. The entered credentials determine the session role.
Public frontend demo credentials: `admin` / `admin123`, `user` / `user123`.
Passwords are not written to browser storage. These are local demo fixtures, not
server authentication. User plant membership remains internal to permission data.

## Role simplification update

Admin now has full application access to all six plants and every page/action.
The sign-in list has one Admin account and plant-associated User demo accounts.
Previously saved plant-admin demo sessions migrate to Admin on reload. Repeated
own-plant/Admin banners were removed from plant pages. Users remain limited to
explicitly shared insights, with no change to expiry or revocation behaviour.
There is no reviewer role; discovery review is a page available to Admin.
Plant configuration and records remain isolated when switching plants.

## Increment 1 — structure, access and plant foundations

The detailed architecture was written first in `FRONTEND_STRUCTURE.md`.
Existing page components were moved into feature folders; their content was
retained. The integrated ANPR/design and Discovery assets remain in the frontend.

Implemented:

- Small `App.tsx`, route composition in `app/routes.tsx`, shared providers and
  extracted fleet/plant layouts and breadcrumbs.
- Two-role demo sign-in: Admin of one plant, or User receiving shared insights.
  This is explicitly a local frontend session, not production authentication.
- Central permissions used by direct routes, navigation, plant selection, state
  mutations and the existing ANPR renderer. No module-local admin escalation.
- Recipient-specific, source-plant-specific read-only sharing for plant analytics,
  ANPR analytics and ANPR reports. Optional expiry, revocation and activity history.
- Plant overview and own/shared workspace labels. Home retains the original map,
  summaries, ranking and categories, filtered to authorised analytics.
- Plant-keyed configuration persistence with guarded camera/capability changes,
  original Chakan inventory ownership and explicit empty inventory for other plants.
- Existing command-deck events/camera load and generic module details retained.
- Evidence queries cannot override the route's plant; filters/counts use that scope.
- Original discovery run remains available in Chakan, with an explicit no-run
  state elsewhere, instead of presenting the same run as every plant's data.
- Capacity counts only actively used cameras and includes the cost of required
  models even when a dependent check's baseline is disabled.
- Existing ANPR screens use the SafeAct session, grant-specific navigation and
  direct-route guards. Previous ANPR preview grants remain historical records;
  effective access is managed in SafeAct plant administration.
- React key-spread warning in the existing ANPR renderer corrected.

## Validation

From `console/`:

```text
npm run build
npm run test:foundations
node scripts/verify-anpr.mjs
```

The foundation script checks administrative plant scope, sharing identity/home
plant matching, expiry boundary, invalid expiry, revocation, read-only rules,
fixture ownership, armed-camera accounting and shared inference costs (32 checks).
The ANPR script validates 56 design screens, 189 editable controls and 1,109 assets.

Browser checks performed against the local dev app:

- Admin sign-in, own-plant dashboard and navigation.
- Grant plant/ANPR analytics and reports specifically to Wada User.
- Sign in as that User; see the permitted shared dashboard and ANPR charts.
- Direct administration and evidence URLs are denied for the shared User.
- Admin evidence route ignores a conflicting `?site=wada` parameter.
- Revoke the test grant; recipient loses access and sees the no-access home state.

The test grant was revoked and its creation/revocation audit history retained.

## Next increments (not completed by this foundation migration)

1. Adapt the supplied source-based ANPR page components into the existing module,
   preserving every field, chart, document panel and workflow interaction.
2. Connect complete entry/exit drafts, selected vehicle/driver IDs and transaction
   records; replace fixed examples and unconditional validation flags.
3. Expand dashboard trends, control-room selection/filters, evidence playback and
   review actions, discovery run/class management and missing-object annotation.
4. Add model version/deployment history, general user management, unified audit
   views and complete capacity apply/manifest interactions.
5. Add typed frontend service contracts and mock adapters for future API wiring.
6. Complete responsive/accessibility and end-to-end workflow verification for
   each expanded feature.

No backend, inference, recording, training or gate-control work was performed.
Existing camera/evidence media and ANPR recognition remain demo representations.
