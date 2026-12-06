# PPE & Personnel dashboard

Implemented as a focused frontend feature at `/site/:siteId/module/ppe`. ANPR supplies the reference pattern of an operational overview with separate supporting sections; the PPE content is designed around safety supervision rather than vehicle movement.

## Research and design decisions

The dashboard is industry-informed, not a statement of statutory compliance. The plant's EHS team must define its actual requirements from a task and area hazard assessment.

| Finding | Design response | Primary reference |
| --- | --- | --- |
| PPE selection depends on the work and its hazards. A universal equipment checklist is insufficient. | Area-specific example requirements, an editable matrix, and an assessment-reference field for changes. Gloves, shields and masks are not automatically mandatory everywhere. | [HSE: Managing risk using PPE](https://www.hse.gov.uk/ppe/managing-risk-using-ppe.htm), [HSE: Using the right type](https://www.hse.gov.uk/ppe/using-the-right-type-of-ppe.htm) |
| PPE is a lower-order control, not a replacement for eliminating or engineering out hazards. | A contextual explanation makes the dashboard a support tool for supervision, rather than a declaration that the plant is safe. | [NIOSH: Hierarchy of controls](https://www.cdc.gov/niosh/hierarchy-of-controls/about/index.html) |
| Safety programs should track action on hazards, not just retrospective incident totals. | An attention queue, separate acknowledgement and resolution, corrective-action notes, and an actor/time history. | [OSHA: Leading indicators](https://www.osha.gov/leading-indicators/), [OSHA: Program evaluation](https://www.osha.gov/safety-management/program-evaluation) |
| PPE selection and equipment standards require their own assessment/testing. | Observed equipment presence is explicitly separated from fit, suitability, equipment certification and respiratory protection. | [DGFASLI: PPE testing and BIS context](https://dgfasli.gov.in/en/PPE-Testing) |

The use of visibility gaps, an assessable-event denominator, and explicit camera coverage is an engineering design decision: camera observations with missing information should not inflate apparent protection. None of the references specifies this dashboard or mandates its layout, metrics, example equipment matrix or alert priorities.

## Sections

- **Safety overview:** observed PPE adherence, person-events, open PPE exceptions, visibility gaps and critical hazard signals. The trend and outcome doughnut use the selected window and scope. The dashboard ranks work areas by open PPE cases and identifies coverage gaps.
- **Exceptions & response:** search, observation type, priority and status filters; ten-row pagination; a detail dialog with raw equipment observations, corrective-action notes and chronological local review history. Acknowledging a case does not resolve it. Resolve/false-positive actions require a note.
- **Zones & requirements:** required-item matrix and assessment-reference history. Changes are applied only on Save; Cancel discards the draft. Requirements are examples awaiting plant EHS review, not an automatic legal policy.
- **Monitoring coverage:** all registered cameras in the selected scope, their PPE assignment, demo inventory state, available output classes, and reasons for missing assessment. Links open the existing assignment/camera editors.
- **Model configuration:** the original PPE configuration component is retained, including all eight capability entries, camera selection and underlying model cards. Degraded body-part gating and unavailable fall/work-at-height models are not presented as functioning safeguards.

The overview includes filters for observation window, area and camera. Tabs use dedicated nested routes; scope filters remain in the URL. CSV export includes the plant, window, denominator and demo provenance, with the current exception filters applied to its case rows. Metric definitions and source references are available through the information dialog.

## Metric definitions

**Observed PPE adherence** = events where every required item is observed worn / events where every required item can be assessed. A partial view is excluded from this denominator. Empty or wholly unassessable scopes show a dash, never an invented 100%.

**Person-events** count separate observation episodes. They are not unique workers, attendance, current occupancy, or worker performance scores.

**Open PPE exceptions** count New/Acknowledged cases about required equipment that was not observed. These are potential exceptions requiring review, not adjudicated legal violations.

**Visibility needs review** counts episodes containing an unknown required item. It can overlap potential exceptions; the trend instead uses mutually exclusive outcomes so its bar totals reconcile with observed events.

**Critical hazard signals** count unresolved sample fire/smoke observations. These are kept separate from PPE adherence and prioritized in the attention queue. Fire/smoke availability is independent of the person-presence toggle.

Equipment percentages use assessable required-item checks for that equipment. Items not required by the selected example policy have no percentage. No coverage, no assigned person detector, disabled classes, blocked licensing or unavailable/degraded models cannot produce a positive person-assessment result.

## Deliberately excluded

- Vehicle counts, plates, gate movements and material weights: belong to ANPR.
- Model training accuracy, mAP and speculative runtime figures: not operator safety outcomes.
- Unique identities, named worker scoring or repeat-offender leaderboards: not supplied by the model or needed for this dashboard.
- Injury rates, lost-time statistics, statutory compliance scores or a universal safety rating: cannot be inferred from these camera observations.
- Hearing protection, respirator fit, certification checks, fall detection or harness verification presented as available: unsupported by the current reliable model outputs.
- Live streams, model execution, automatic camera recording and emergency notifications are outside this frontend task. Reviewers can attach and preview one original photo or clip per incident. Captures are saved in this browser by plant and case reference, with no upload service.

## Implementation boundaries

All samples are visibly marked **DEMO**, with a fixed reference of **18 November 2026, 14:00 IST**. The 8-hour view covers the preceding shift; 24-hour and 7-day windows use the same reference. Mock observations are deterministic and generated only from eligible plant cameras/classes. There is no real inference or camera recording.

Review decisions and policy revisions use browser-local `safeact:ppe-dashboard:v1:<plantId>` storage. Changes are plant-scoped; raw observations remain derived and unchanged by a review decision. Case IDs include the flagged equipment set so changing a policy does not silently reuse a closed decision for a newly flagged combination. A storage failure is reported rather than claiming persistence.

The existing two-role Admin/User system and operational route guard remain unchanged. A remote analytics grant does not grant this raw operational workspace. No ANPR code, other model dashboards, authentication rules, global shell files, or backend APIs were changed. Mobile shell corrections are scoped to the presence of the PPE workspace.

Active source: `console/src/features/ppe/{PpeWorkspace.tsx,data.ts,ppe.css}`. The only existing application-source change is the lazy PPE route registration in `console/src/app/routes.tsx`.

## Validation

From `console/`:

```powershell
npm run test:ppe
npm run test:ppe:browser
npm run test:foundations
npm run test:domain
npm run test:anpr
npm run build
```

Browser checks use a disposable Chrome/Edge profile and default to `http://127.0.0.1:5001` (`BASE_URL` overrides it). They cover filtering, review validation/history, reload persistence, policy saves, CSV content, original configuration, empty/offline plants, analytics-only access denial, desktop/dark/mobile layouts and compact mobile navigation. Screenshots are saved to the system temporary directory under `safeact-ppe-preview`.

Deployment uses the existing `safeact-console` Vercel project and the GitHub repository `vijaykadam2405/safeact_backup`. Vercel builds from `console/` with the Vite preset, `npm ci`, `npm run build`, and output directory `dist`. The `console/vercel.json` rewrite supports direct links and refreshes on client-side routes. Publishing depends on connecting the repository to Vercel; pushes to the configured production branch then trigger deployment.

### Verification results

- 34 PPE metric, coverage and ownership checks passed.
- 27 PPE browser checks passed, including policy/review persistence, access denial, exports and responsive layout.
- Existing suites passed: 79 foundation, 60 domain and 78 ANPR checks.
- Strict TypeScript and production build passed. The PPE page is a separate lazy-loaded chunk (about 36 kB minified JavaScript and 15 kB CSS). The pre-existing main application chunk still triggers Vite's size warning; global bundling was left unchanged for this PPE-only task.
