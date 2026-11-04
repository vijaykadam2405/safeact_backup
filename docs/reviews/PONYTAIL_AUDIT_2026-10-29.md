# SAFECT / SafeAct repository review — 29 October 2026

**What this repo does:** SafeAct is a React frontend for plant dashboards, detection-module configuration, discovery review, and evidence browsing. Access & ANPR now renders the supplied React pages inside the main application's router, navigation, and design tokens. The available ANPR source is a UI prototype: capture uses timers and fixed recognition results; the workspace contains model-registry metadata but no executable OCR/model inference service or model weights.

**Assumed load:** the existing six-plant demo, one administrator using a desktop browser, potentially two tabs, and repeated vehicle visits. No production throughput or camera inference benchmark is claimed.

**Method:** applied [Ponytail's audit skill](https://github.com/DietrichGebert/ponytail/blob/main/skills/ponytail-audit/SKILL.md), pinned to commit `96608e078b2d5ea607c5c3b8b5a54d1c1fba6846`. Read its main, audit, and review instructions from a temporary checkout; did not install hooks, run its installer, or alter global configuration. Reviewed active routes, access checks, state/persistence, workflow handlers, directories, reporting, discovery review, build/style integration, and tests, with comparison against the supplied ANPR prototype. Source locations below are relative to `console/` unless otherwise stated.

**Scope honesty:** this is a detailed source and workflow audit, not a claim that every generated CSS line, copied fixture, PDF, image, dependency, and inactive legacy implementation received an independent manual line-by-line inspection. `source-inventory.csv` records the enumerated source files and hashes; it is an inventory, not proof of manual coverage. The critical data paths were traced with line references, and six defects have executable isolated reproductions.

The inventory contains 118 source/style/script files and 25,326 lines: 76 main application files, six build/verification scripts, four legacy reference files, one generated stylesheet, and 31 supplied prototype files. Dependency directories, production output, binary design references, and JSON data assets are outside that source-line total.

No functional application fixes were made. Added only review artifacts; the normal build refreshed generated output. Preserve existing frontend content while repairing its data bindings and behavior. Keep the two application roles, Admin and User, with full application-wide Admin access and username/password sign-in.

## Checks and evidence

| Check | Result | What it establishes |
| --- | --- | --- |
| `npm run build` in `console/` | Passed | TypeScript and production bundling succeed |
| `npm run test:foundations` | 79 passed | Permission rules, fixture ownership, and capacity calculations |
| `npm run test:anpr` | 64 passed | Navigation mapping, 22 page SSR renders, shell and token checks |
| `node docs/reviews/reproduce-anpr-audit.mjs` | 6 defects reproduced | Wrong-record rendering, discarded draft, weight units, malformed storage |
| `npm audit --json` in `console/` | 5 affected package entries: 2 high, 3 moderate | Dependency advisory inventory, not proof of an exploitable application route |

Build and tests were run concurrently; one Vite test server printed a WebSocket-port-in-use warning, but all assertions and the production build completed successfully. Existing tests do not exercise a complete user transaction. The audit reproduction script uses an in-memory storage Map, never the user's browser data. See `reproduction-results.json` and `npm-audit-2026-10-29.json` beside this report.

## Must fix

### 1. [P1] Confirmation routes permit incomplete visits

Location: `src/features/anpr/AccessAnpr.tsx:67`, `:73`; `pages/gate/entry/ReviewConfirm.tsx:549`; `pages/gate/exit/ExitSuccess.tsx:366`.

**What this is:** entry and exit confirmation are directly addressable routes. The route permission checks whether the user can operate the module, not whether the visit completed its required steps.

**Problem:** on an empty draft, open `/site/chakan/module/access/outbound/review`, tick confirmation, and authorize exit; the handler checks only that checkbox. Entry review similarly has default valid weights and no capture/identity prerequisites, so an operator can create a successful record without the preceding workflow.

**Fix:** validate a shared visit draft at each transition and again inside confirmation. Redirect incomplete direct links to the first missing step and persist a stable confirmation/transaction ID to prevent repeated submission after reopening the route.

**If we skip it:** the frontend can report a completed visit whose identity, documents, and weights were never captured for that visit. This is a frontend workflow defect even while physical gates remain simulated.

### 2. [P1] Outbound review discards the entered driver, material, and weights

Location: `src/features/anpr/pages/gate/exit/WeightComparison.tsx:103`; `ExitReview.tsx:80`, `:178`, `:187`; `ExitSuccess.tsx:204`, `:238`, `:284`, `:292`.

**What this is:** driver and weighbridge steps save fields under `exitWeight.*`, but both subsequent review screens render independent literal examples.

**Problem:** save driver `AUDIT DRIVER`, material `AUDIT MATERIAL`, gross `35000`, and tare `10000`; the final review still renders Rajesh Kumar and Iron Ore with the fixed example weights. Changing the uncontrolled exit-tare input on ExitReview also does not recalculate its fixed comparison. The reproduction script confirms the saved draft is ignored.

**Fix:** render both reviews from the same selected visit and derive weight differences and check statuses from that data. Retain every existing card and field; replace its literal values with the appropriate bindings.

**If we skip it:** an operator confirms information different from what they entered, while a fixed PASS hides discrepancies. This prevents the module from behaving as one coherent application.

### 3. [P1] Transaction details show unrelated completed data for any ID

Location: `src/features/anpr/pages/TransactionDetail.tsx:22`, `:36`, `:41`, `:44`.

**What this is:** the URL controls the displayed transaction ID, but the plate, timeline, driver, material, and closed status remain fixed.

**Problem:** `/site/chakan/module/access/transaction/DOES-NOT-EXIST` renders a CLOSED TRANSACTION for plate MH 12 AB 1234 instead of not-found. A newly recorded entry likewise opens unrelated completed history; this is reproduced by the audit script.

**Fix:** resolve the ID against saved visit snapshots and deliberately identified demo transactions, and render an explicit not-found state when it is absent. Persist the fields required by the detail page when confirming the visit.

**If we skip it:** transaction history presents fabricated associations and statuses. A correct-looking ID cannot establish which vehicle or visit the page represents.

### 4. [P1] Exit creates a new record instead of closing the selected entry

Location: `src/features/anpr/pages/gate/entry/ReviewConfirm.tsx:549`; `pages/gate/exit/ExitSuccess.tsx:366`; `pages/vehicles/VehiclesList.tsx:151`; `pages/gate/exit/MatchTransaction.tsx:48`.

**What this is:** entry appends an Inside summary; exit independently appends a new Exited summary with a fresh random ID. The exit capture screen simulates finding a fixed vehicle.

**Problem:** enter a vehicle and then exit it: the original Inside transaction remains open beside an unrelated exit record. Clicking Process Exit for another vehicle passes neither its identity nor a visit ID, so the flow still opens the fixed RJ14 example.

**Fix:** carry a selected visit ID through exit capture, matching, weights, and confirmation, and close that existing visit. Model entry/exit events under that visit; require an explicit policy if a dispatch can exist without a prior entry.

**If we skip it:** inside-yard occupancy and visit history cannot reconcile, and selecting one vehicle can initiate another vehicle's demo flow.

### 5. [P1] Previous-visit uploads and verification flags are reused

Location: `src/features/anpr/state/AnprProvider.tsx:13`, `:58`; `pages/gate/exit/ExitDriver.tsx:112`, `:114`, `:163`; `pages/gate/exit/ExitSuccess.tsx:118`.

**What this is:** the persisted draft is a single plant-wide field dictionary, rather than state belonging to a specific visit. Start New only navigates, and choosing another driver does not clear the previous uploads.

**Problem:** complete uploads/checks for one driver, start another exit, or choose another driver in the same draft: `exitDriver.uploads` and `exitWeight.verif` remain populated. The later vehicle can inherit earlier document completion and verification.

**Fix:** introduce an explicit new-visit/reset action, namespace draft state by visit ID, and invalidate dependent checks when vehicle or driver identity changes. Preserve completed history while clearing only the active draft.

**If we skip it:** a checkmark can describe an earlier person or vehicle. Repeated operation makes the workflow less trustworthy even if the first visit appeared correct.

### 6. [P1] Blacklist changes do not affect gate clearance

Location: `src/features/anpr/pages/Security.tsx:19`, `:42`; `pages/gate/entry/IdentifyVerify.tsx:164`, `:177`, `:258`; `pages/gate/exit/ExitSuccess.tsx:212`.

**What this is:** Security persists blacklist records, while gate pages render literal Clear/Cleared labels without reading that collection.

**Problem:** add the demo plate RJ 14 CV 0002 as an active blacklist entry, then open its verification and final confirmation screens: their clearance labels and authorization handlers do not consult the new restriction. This was traced statically across the collection writer and gate readers.

**Fix:** normalize plates once and derive gate clearance from the same blacklist collection. Block local confirmation or require an explicit, recorded Admin override according to the intended policy.

**If we skip it:** the Security page changes data but has no effect on the workflow it is supposed to govern.

### 7. [P1] Weight-unit selection produces incorrect tolerance decisions

Location: `src/features/anpr/pages/gate/exit/WeightComparison.tsx:143`, `:157`, `:163`, `:169`, `:181`.

**What this is:** selectable kg/metric-ton values are compared numerically with a tolerance expressed in kg, without unit conversion.

**Problem:** gross 30 MT minus tare 10 MT, declared 15 MT, and tolerance ±200 kg displays Within Tolerance: the code compares the number 5 with 200 instead of 5,000 kg with 200 kg. The audit script reproduces this; additionally, `canProceed` does not require a tolerance approval despite the displayed Approval Required message.

**Fix:** normalize all comparable weights to kilograms, validate finite positive readings, and derive display values from the selected unit. Define and implement the exception approval needed before advancing outside tolerance.

**If we skip it:** switching units changes the clearance decision by a factor of 1,000, and approval warnings have no enforced workflow consequence.

### 8. [P1] Registration silently drops collected information

Location: `src/features/anpr/pages/vehicles/AddVehicle.tsx:58`, `:76`, `:78`; `pages/drivers/AddDriver.tsx:54`, `:72`, `:74`.

**What this is:** vehicle and driver forms collect more information than their save handlers retain.

**Problem:** vehicle registration number is required and shown on the success dialog but omitted from the saved vehicle; registration date, model, fuel, chassis, and engine are also dropped. Driver address, alternate contact, birth date, blood group, and emergency contact are dropped; uploads retain completion flags temporarily rather than a durable document-to-record association.

**Fix:** define complete vehicle/driver record types and save all collected fields and document metadata under the correct entity. For frontend-only work, clearly communicate any attachment lifetime; durable file contents need a deliberately chosen local storage mechanism or a later backend.

**If we skip it:** users see successful registration and lose entered information when they leave the form. Existing detail pages cannot recover those values.

## Should fix

### 9. [P2] Users & Access Management is disconnected from login and authorization

Location: `src/features/anpr/pages/Users.tsx:73`, `:84`, `:101`, `:114`; `src/auth/demoCredentials.ts:3`; `src/auth/SessionProvider.tsx:10`.

**What this is:** the ANPR user table and central session accounts are separate stores.

**Problem:** Add User collects username, password, page permissions, and action permissions but persists none of them; changing Active to Inactive only changes the ANPR table. The central login still recognizes only its two fixed demo credentials, while shared access offers other plant-labelled identities with no matching login credentials.

**Fix:** use one canonical frontend account/permission model, with the existing Admin/User roles, or explicitly label these rows as demonstration profiles pending authentication integration. Preserve username/password sign-in and do not add plant selection to login.

**If we skip it:** creating, disabling, or granting permissions to a visible user appears to succeed without changing actual access. Demo credentials themselves are an acknowledged prototype boundary, not a newly discovered production authentication mechanism.

### 10. [P2] Valid but malformed stored JSON can crash the application

Location: `src/features/anpr/state/AnprProvider.tsx:13`, `:70`; `src/auth/SessionProvider.tsx:28`; `src/lib/storage.ts:1`; `src/registry/discovery.ts:83`.

**What this is:** storage parsing catches invalid JSON but trusts the parsed shape using TypeScript casts.

**Problem:** an ANPR collection `{ vehicles: {} }` crashes `.filter`, and session `{ userId: 123 }` crashes `.startsWith`; both are reproduced. An older/incompatible persisted shape or an interrupted/manual migration can therefore prevent normal startup even though JSON parsing succeeds.

**Fix:** validate persisted versions and object/array/string fields at each storage boundary, with a recoverable fallback and a visible recovery message. Add small boundary tests for missing, null, and wrong-type fields.

**If we skip it:** a browser can remain unusable until its saved state is repaired or cleared, risking unnecessary loss of local work.

### 11. [P2] Two ANPR tabs can overwrite each other's saved changes

Location: `src/features/anpr/state/AnprProvider.tsx:11`, `:33`; compare `src/auth/SessionProvider.tsx:54`.

**What this is:** each tab loads one complete ANPR snapshot once and later writes its whole local copy. ANPR has no cross-tab storage subscription or conflict check.

**Problem:** open tabs A and B at the same plant; add a vehicle in A, then edit a blacklist row in B. B writes its older collections snapshot and can remove A's newly saved vehicle; this is a static read/write-path reproduction, not a browser concurrency test.

**Fix:** add revision-aware writes and cross-tab refresh/conflict handling, or use transactional local storage suitable for records. A storage event alone should not silently discard unsaved local edits.

**If we skip it:** ordinary multi-tab use can lose unrelated records without an error message.

### 12. [P2] Driver links use names and unknown IDs open the wrong person

Location: `src/features/anpr/pages/drivers/DriversList.tsx:125`; `DriverDetails.tsx:17`; `pages/gate/exit/ExitDriver.tsx:112`.

**What this is:** list navigation creates a name slug while detail lookup falls back to `drivers[0]`. Exit selection also uses its own fixed driver list instead of the persisted directory.

**Problem:** two drivers with the same name share the same detail URL, and an unknown ID displays Rajesh Kumar rather than not-found, as reproduced. A driver registered in the directory is not automatically available in the exit selector.

**Fix:** navigate and look up immutable IDs, remove the first-record fallback, and use the canonical driver collection in exit selection. Preserve readable names as display text.

**If we skip it:** operators can view or select the wrong person, and newly registered records remain isolated from the main gate flow.

### 13. [P2] Add Another does not reliably start a fresh registration

Location: `src/features/anpr/pages/drivers/AddDriver.tsx:64`, `:98`; `pages/vehicles/AddVehicle.tsx:100`; `src/features/anpr/navigation.ts:19`.

**What this is:** the driver success action navigates back to the route it is already on, while the vehicle action resets only some fields.

**Problem:** after saving a driver, Add Another maps to the same `/drivers/new` route, so React retains `saved=true` and the existing generated ID. For vehicles, transporter, capacity, and technical fields remain from the preceding registration.

**Fix:** provide explicit complete form-reset functions and regenerate the driver ID for each new record. Clear all entity-specific fields and attachments together.

**If we skip it:** a user is stuck on a success dialog or accidentally carries one entity's details into another registration.

### 14. [P2] Important enabled buttons have no action

Location: `src/features/anpr/pages/gate/entry/IdentifyVerify.tsx:287`; `pages/drivers/DriverDetails.tsx:42`; `pages/Security.tsx:73`; `src/components/Inspector.tsx:153`; `src/features/evidence/EvidenceLibrary.tsx:192`; `src/features/control-room/ControlRoom.tsx:111`.

**What this is:** several visible controls are plain buttons without a handler or enclosing submit behavior.

**Problem:** Flag for Review, Deny Entry, Revoke Gate Access, Security Export CSV, configuration apply/export, and evidence/alarm acknowledgements do nothing when clicked. Some were inherited from the supplied UI; placing them in the shared shell does not complete their behavior.

**Fix:** connect the necessary frontend actions to shared state and activity records. Where integration is deliberately pending, keep the information and visibly mark/disable the action with an explanation.

**If we skip it:** operators cannot tell whether a refusal, revocation, acknowledgement, or export actually occurred.

### 15. [P2] Discovery Undo deletes a previous verdict instead of restoring it

Location: `src/features/discovery/ReviewQueue.tsx:46`, `:80`, `:95`.

**What this is:** the undo stack stores only the item key, not the verdict being replaced.

**Problem:** revisit an already accepted proposal, reject it, then Undo. The handler deletes the verdict entirely rather than restoring the accepted decision; this follows directly from the stored history and delete operation.

**Fix:** store `{ key, previousVerdict }` for each decision and restore that previous value, deleting only when none existed. Exercise an existing-verdict edit/undo as a meaningful regression test.

**If we skip it:** revising and undoing a decision loses prior review work and changes completion counts unexpectedly.

### 16. [P2] Passing checks do not cover the transaction behavior that is broken

Location: `scripts/verify-anpr-integration.mjs:33`, `:48`; `scripts/verify-foundations.mjs:1`.

**What this is:** the current suite verifies pure rules and server-rendered pages without completing interactive visits.

**Problem:** all 143 checks pass alongside the six audit reproductions. There is no tested sequence covering entry-to-exit linking, edited review values, new-visit resets, registration retention, blacklist enforcement, or repeated confirmation.

**Fix:** add focused interaction tests for those state transitions and a small complete-visit browser test. Keep render checks, but do not treat them as transaction acceptance tests.

**If we skip it:** the same defects can return while every existing test remains green.

### 17. [P2] Installed dependencies have outstanding security advisories

Location: `package.json:18`, `:25`, `:28`; `package-lock.json`; `vite.config.ts:8`; evidence `npm-audit-2026-10-29.json`.

**What this is:** the installed dependency graph contains five affected package entries: Vite and PostCSS high, esbuild and both React Router entries moderate.

**Problem:** Vite is configured with `host: true` on this Windows workspace, which makes its development-server advisories relevant to deployment/developer exposure review. PostCSS's source-map issues require attacker-controlled CSS input; React Router's SSR hydration advisory does not describe this client-only BrowserRouter app, and no applicable user-controlled redirect was demonstrated. These counts are not five confirmed application exploits.

**Fix:** plan supported patched dependency updates and rerun build and workflow tests; review actual advisory preconditions first. Avoid blindly applying `npm audit fix --force`, because the suggested Vite and router changes cross major versions; restrict the development server to localhost when LAN access is unnecessary.

**If we skip it:** known development/build-tool exposure remains, and future code may make currently unexercised runtime advisory paths reachable. Relevant primary advisories: [Vite on Windows](https://github.com/advisories/GHSA-587h-7wmj-h5pm), [PostCSS](https://github.com/advisories/GHSA-6g55-p6wh-862q), [React Router redirects](https://github.com/advisories/GHSA-wrjc-x8rr-h8h6).

## Nice to have

### 18. [P3] Historical documentation contradicts the current implementation

Location: `README.md:138` in `console/`, historical lower sections; `src/features/anpr/LegacyAccessAnpr.tsx`; `scripts/verify-anpr.mjs`.

**What this is:** the repository retains the old renderer, old verification script, and historical explanations alongside the active integrated frontend.

**Problem:** the README's current introduction describes Admin/User sessions, while later historical text describes the earlier prototype. Searches confirm that the active router imports AccessAnpr, while only the retained legacy renderer imports the old design runtime/styles; the legacy verification script checks those old design files.

**Fix:** label historical sections and scripts clearly and document the authoritative entry points. Preserve the supplied source and design assets as reference rather than deleting frontend information to reduce the file count.

**If we skip it:** future edits and verification can target code that is no longer used, and new contributors can follow outdated assumptions.

## Current structure and flow

```text
SafeAct/
├── console/                       Main runnable application
│   ├── src/app/                   Routing and global providers
│   ├── src/auth/                  Admin/User demo session and permissions
│   ├── src/layouts/               Shared fleet/plant shell and breadcrumbs
│   ├── src/components/            Status bar, navigation, inspector, primitives
│   ├── src/state/                 Plant configuration and capacity state
│   ├── src/registry/              Models, modules, plants, evidence, proposals
│   ├── src/features/
│   │   ├── anpr/
│   │   │   ├── AccessAnpr.tsx     Active native module routes
│   │   │   ├── navigation.ts      Original route -> plant module mapping
│   │   │   ├── state/            Local ANPR draft/collections + inbound weight
│   │   │   ├── components/       Step indicator and preserved saved records
│   │   │   └── pages/            22 supplied pages adapted into the main app
│   │   └── ...                   Fleet, plant, evidence, discovery, etc.
│   ├── src/styles/               Shared tokens and scoped ANPR utilities
│   └── scripts/                  Build generation and verification
├── anpr code/                     Original supplied prototype and design PDFs
└── docs/reviews/                  This audit and reproducible evidence
```

Current application path: username/password login → SessionProvider → plant-scoped ConsoleProvider → StatusBar/PlantShell/ModuleRail → AccessAnpr → permission-gated page → plant-keyed local ANPR state. The shell, route adapter, and design-token integration are already in place. The defects are primarily in the shared business data behind the pages, rather than a remaining external-page link.

Required coherent visit path: new visit → capture/manual demo plate → canonical vehicle/driver lookup → blacklist/document checks → material and normalized weights → review of that same draft → confirmed saved visit → exit matching that visit → exit weights/checks → closure of the same visit → transaction detail from the saved snapshot.

## Recommended page-by-page repair order

1. Define typed vehicle, driver, visit, attachment metadata, weight, and activity records; add validated storage and explicit new-visit/reset actions. Keep this within the existing ANPR feature and provider rather than introducing a second application.
2. Repair inbound Capture and Identify & Verify: bind the active identity, canonical directories, blacklist, refusal/review actions, and progression conditions.
3. Repair Material / Weight and Review & Confirm: retain entered values, normalize units, revalidate on confirmation, and save the complete visit once.
4. Repair Transaction Detail immediately so confirmed entries can be verified against their own snapshot.
5. Repair outbound capture/match, driver documents, weighbridge, comparison, and final confirmation in order; close the selected visit and invalidate checks when identities change.
6. Repair vehicle/driver registration, details, stable-ID links, edits, and complete resets. Preserve all existing form information.
7. Connect Security and Users to canonical frontend state; retain only Admin/User roles and the existing shared shell.
8. Derive dashboard/report/audit data consistently from saved transactions while retaining clearly identified demo fixtures. Then address discovery Undo, dependency updates, and documentation.

For a later implementation, small additions under the existing feature are enough: `state/types.ts` for record shapes, `state/validation.ts` for persistence/workflow boundaries, and `state/visits.ts` for pure visit transitions. Reuse `state/weight.ts`, the existing provider, pages, navigation adapter, and SafeAct components. This is a proposal; these source files were not added during this review.

**Verdict:** fix visit identity, step validation, review bindings, and transaction snapshots first. Visual integration succeeds, but end-to-end transaction correctness is incomplete; do not treat passing render checks as proof that gate workflows are finished.

**Lean:** no deletion or dependency-removal estimate is justified by this audit. The supplied reference assets are intentionally preserved, and no cleanup is required to repair the critical flows.

**Not checked:** every line of generated/vendor code or inactive duplicate implementations; visual regression at every viewport/theme; actual browser click/upload and two-tab automation; original prototype's independent React 19/Vite 8 build; real cameras, weighbridges, gate hardware, model inference, backend authentication, durable server storage, multi-operator consistency, or production load. No exploit testing against external systems was performed. The original pasted attachment was not re-audited line by line in this pass; conclusions concern the available workspace source.
