# SafeAct backend engineering handoff

**Audience** Backend, edge/inference and frontend engineers planning the first operational deployment.  
**Baseline** SafeAct Vision Console source reviewed on 8 December 2026. This is a client-contract review and proposed implementation plan. Availability of any external backend, camera, weighbridge or deployed model requires separate integration testing.

## 1. What the product needs

SafeAct manages a fleet of industrial plants. An operator registers an exact plant location, configures a camera, registers a model with detection classes, assigns that model to a camera, and reviews the resulting observations, incidents and evidence. A second workflow records vehicle entry and exit, driver and material checks, weights and the operator's decision. Fleet Overview, plant dashboards, System Map, reports and Shared Access present different projections of those same records.

**First production milestone:** On a new operational account, two authorized browsers can see the same newly created plant, camera and model assignment. The plant agent proves the camera is reachable. The UI separately shows whether inference has applied the assignment and whether any observations have arrived. A blank dashboard is a valid outcome before the first observation.

| Area | Current source | Backend responsibility |
| --- | --- | --- |
| Demo administrator | Local fixtures and browser edits under `admindemo@actin.co.in` | Keep the presentation environment isolated. The demo currently needs no backend login. |
| Operational administrator | `admin@actin.co.in` uses browser-local enrollment when the API URL is empty, or server login when configured | Provision a real identity, fleet authority and site memberships. Start with an empty directory. Never infer privileges from the email string. |
| Login, site directory, individual camera setup and probe | HTTP adapter exists | Implement or verify the exact contracts in section 2. |
| Plant creation, model registry, assignments and sharing | Browser-managed, unsupported in the HTTP adapter, or disabled in API mode | Persist centrally and connect new adapters. Browser-local credentials and configurations require a deliberate migration decision. |
| Operational dashboards, media, discovery and ANPR | Mixed local records, empty operational views and demo simulations | Supply real observations, evidence, decisions and history. Preserve headers, tabs and table columns when records are absent. |

## 2. HTTP contracts already called by the frontend

Keep the existing mixed prefixes and JSON casing during integration. In this section **S** means `/api/v1/sites/{siteSlug}`. The site slug is the identifier used in browser routes. The client handles a separate numeric or string database ID in the site directory. All authenticated calls send `Authorization: Bearer <access_token>`.

| Method and path | Request | Successful response expected by today's client |
| --- | --- | --- |
| POST /api/auth/login | JSON with email and password | Object containing `access_token` and optional `token_type`. An invalid login returns 401. |
| GET /api/auth/me | Bearer token | `id, email, full_name?, memberships[]`. Membership supports `site_id`, `site_slug` or `slug`, role and string-array permissions. |
| GET /api/sites | Bearer token | Array or `{items:[...]}` of authorized sites. Each has `id,slug,name`. Send city, state, lat, lon, shift, appliance, cameras or camera_count, cameras_armed, gpu_pct, open_alarms, critical_alarms, status, permissions when known. The client reads site permissions before membership permissions. |
| GET S/cameras?limit=100&cursor=0 | Cursor returned by previous page on subsequent calls | `{items:[Camera],nextCursor:null}` on final page. A flat array also works. Guarantee stable ordering and progress. |
| POST S/cameras | Setup only: name, zone, optional tags and mmPerPx. Asset tag may be encoded as an `asset:` tag. | 201, complete server camera record with ID, setupIncomplete=true, offline status and ETag. This step runs before stream verification. |
| GET S/cameras/{id} | Site and camera ID | Camera object, revision and ETag. Used by edit form and to retrieve missing concurrency metadata. |
| PATCH S/cameras/{id} | Name, zone, tags and/or mmPerPx, with If-Match | Updated camera object and new ETag. A setup edit preserves the existing stream configuration. |
| GET S/camera-agents | Site scope | Array or `{items:[...]}` containing id, name, status and approved. Recheck agent approval and availability on the server. |
| POST S/cameras/test-connection | Site and camera ID, endpoint, capture settings, optional agentId, username/password or credentialsRef. Optional Idempotency-Key. | Immediate probe result or queued/running job with statusUrl. Return cameraId and requestId. On success supply probeId, expiry, agentId, negotiated media properties, latency and latest revision/ETag. |
| GET {statusUrl} | Authenticated poll | Same probe status shape. Current client polls about once per second for up to 60 seconds after submission. Return a same-origin API path; the client attaches its bearer token. A timeout must remain distinguishable from success. |
| PUT S/cameras/{id} | Full stream configuration, If-Match, optional probeId, agentId and opaque credentialsRef | Updated camera and fresh ETag. Verify the probe matches the site, camera, agent, endpoint and configuration being saved. Derive health from agent observations. |

**Concrete camera exchange** (illustrative identifiers, no credentials):

~~~http
POST /api/v1/sites/plant-west/cameras
Content-Type: application/json
Idempotency-Key: setup-request-001

{"name":"Entry gate","zone":"Gate","tags":["asset:GATE-01"]}
~~~

~~~http
HTTP/1.1 201 Created
ETag: "cam-17-r1"
X-Request-ID: req-001
Content-Type: application/json

{"id":"cam-17","siteId":"plant-west","name":"Entry gate","zone":"Gate","tags":["asset:GATE-01"],"status":"offline","setupIncomplete":true,"revision":1,"healthMetricsAvailable":false}
~~~

A queued probe can return `{"status":"queued","cameraId":"cam-17","jobId":"j-9","statusUrl":"/api/v1/sites/plant-west/probes/j-9"}`. The final poll can return `{"ok":true,"status":"succeeded","cameraId":"cam-17","probeId":"p-9","agentId":"edge-1","width":1920,"height":1080,"fps":25,"codec":"h264","latencyMs":42}`. Include a real expiration timestamp and current ETag. Final PUT carries the probe ID. On a stale If-Match return 412 and ask the operator to reload.

**Compatibility issues to resolve together**

- Today the frontend derives Admin from site permissions such as `camera:manage`, `operations:manage`, `admin` or `*`. An administrator with zero sites can therefore appear as a User. Add explicit fleet permissions to /me, including plant creation, and update the client before production onboarding. Keep Admin and User as presentation roles.
- Camera transport uses camelCase. The adapter sends `protocol:"rtsp"` even when streamUrl uses `rtsps://`. Respect the secure scheme. The UI has certificate verification/CA fields that the current HTTP adapter does not transmit. Agree a CA reference and TLS policy and update both ends before claiming custom-CA support.
- Probe statuses are queued, running, succeeded, failed and expired. Camera lifecycle is separately queued, testing, configuring, waiting_activation, active or failed. Camera status is online, degraded, offline or disabled. A successful one-time probe alone cannot establish continuous health.
- Batch camera saves, lifecycle changes, deletion and assignment writes currently throw unsupported errors in the HTTP camera adapter; its assignment reader returns an empty list. Model, analytics and sharing services still select the local adapter. Adding endpoints alone will not activate these screens.
- Some normalizers substitute default resolution, fps or zero counts for missing fields. Introduce explicit measurement availability and update rendering in tandem. Show a dash for an unknown measurement, zero for a measured zero, and an empty collection for a successful search with no matches.

## 3. Proposed application APIs

The routes below are **proposals** for the next adapter version. **F** means `/api/v1`, **S** means `/api/v1/sites/{siteSlug}`. Braces are path parameters. List routes should support cursor/limit, permitted filters, stable sorting and an optional total. Owner/site scope comes from the authenticated principal and authorized path.

### Fleet, registration and System Map

| API | Purpose and data rules |
| --- | --- |
| POST F/sites | Create site and initial configuration in one transaction. Require unique normalized name, city, state and exact lat/lon. Accept address and relevant shift, timezone, appliance and inference-rate configuration. Return immutable ID, stable slug and revision. Fail with field-level errors on missing data or duplicate normalized names, including concurrent submissions. |
| GET / PATCH S | Retrieve and edit site identity and coordinates. Latitude range −90 to 90, longitude −180 to 180. Two plants may share a city or coordinates. The frontend handles overlapping pins. A location search result only becomes authoritative when confirmed. |
| GET / PATCH S/configuration | Edge appliance, live inference fps, enabled capabilities, zone and shift references, version. Update with If-Match. Separate desired configuration from agent-reported configuration. |
| GET S/zones, POST S/zones, PATCH S/zones/{id} | Stable zone ID, display name, plant, optional boundary and enabled state. Prevent orphaned cameras or policies when archiving a zone. |
| GET F/catalog/modules, GET F/catalog/appliances | Supported module IDs, capabilities, inference kinds, appliance characteristics and units. Catalog entries describe what can be configured. Site deployments describe what is actually running. |
| GET F/fleet-summary, GET S/overview | Counts and readiness per authorized site, freshness, alerts, coverage and evidence summaries. Give shared viewers an aggregate-only response. |
| GET F/topology?siteId=&cameraId= | Optional read projection for System Map. Nodes and edges reference canonical entity IDs and include status, freshness and revision. Add/edit in the map calls the same plant, camera, registry and assignment writes as their home pages. No independent editable graph store. |

### Registry, deployment and camera configuration

The UI uses **module** for a product category such as PPE, **sub-model/model definition** for a fleet catalog entry, **instance** for plant-specific settings, and **detection class** for one output label. A model can exist before a camera. Assignment requires a registered model, a plant instance and a compatible camera in the same plant.

| API | Contract and invariant |
| --- | --- |
| GET / POST F/models; GET / PATCH F/models/{id} | Create and edit a definition. Return id, name, version, kind, arch, licence, status, moduleIds, classes, parameters, outputs, requires, artefacts and revision. Current form expects one main module. Enforce unique model IDs, stable class IDs and valid thresholds. |
| POST F/models/{id}/classes; PATCH / DELETE F/models/{id}/classes/{classId} | Label, severity, enabled flag, defaultThreshold. Atomically reconcile affected instance and camera overrides on removal; preserve historical event labels/version. |
| POST F/models/{id}/artifacts, POST F/models/{id}/versions | If binary deployment is supported, upload weights, ONNX or engine artifact, verify checksum and runtime compatibility, then publish an immutable version. Current form can hold references. Agree upload vs reference before implementing. Archive old versions still referenced by evidence. |
| GET S/model-instances; PUT S/model-instances/{id} | Bind model/version to site; enabled, typed parameter values and class overrides. Current instance ID convention is siteId:modelId. Return validation errors for out-of-range or unknown parameter keys. |
| GET S/assignments; GET / PUT S/cameras/{id}/assignments | Read inventory-wide or replace one camera's assignments atomically. Each row has cameraId, instanceId, moduleId, enabledClasses, pausedClasses and thresholdOverrides. Return revision. Reject cross-site instances, unknown classes and incompatible camera geometry, resolution, fps or lifecycle. Return deployment state separately. |
| PATCH S/cameras/{id}/lifecycle; DELETE S/cameras/{id} | Enable, disable or retire. Revoke streaming access, stop inference and reconcile assignments/jobs; retain historical evidence links. Reject or serialize deletion while a conflicting job is active. |
| POST S/camera-imports; GET S/camera-imports/{id}; POST …/{id}/commit | Parse uploaded CSV into a preview. Return row errors, duplicates, normalized endpoints and conflicts. Commit validated selection idempotently; expose per-row outcomes and retry IDs. |
| POST S/provisioning-jobs; GET S/provisioning-jobs/{id}; POST …/{id}/cancel or /retry | Queue approved cameras, bound parallelism per agent, report progress, failures and retries. Store reusable onboarding profiles/rules if exposed. Jobs survive reload and worker restart. |

Example replacement at `PUT /api/v1/sites/plant-west/cameras/cam-17/assignments` with an assignment-set If-Match:

~~~json
{"assignments":[{"cameraId":"cam-17","instanceId":"plant-west:helmet-check","moduleId":"ppe","enabledClasses":["helmet_missing"],"thresholdOverrides":{"helmet_missing":0.8}}]}
~~~

Respond with the persisted assignments, new revision, desired deployment version and applied status (for example, pending). The agent subsequently acknowledges loaded/failed with a reason. System Map and Control Room should see the same updated records immediately.

### Edge agents, live video, events and evidence

Plant cameras are reached from the plant network. A web server deployed elsewhere may have no route to a private camera IP. Place an authenticated agent on the plant LAN or an approved routed connection. The browser receives a short-lived playback session. Camera passwords and credential-bearing RTSP URLs stay out of playback responses, URLs in logs and shared analytics.

| Producer → consumer | Proposed API | Required behavior |
| --- | --- | --- |
| Agent → platform | POST F/agents/enroll; POST F/agents/{id}/heartbeat | Approval and binding to one site, identity rotation, agent version, capabilities, last seen and health. Limit an agent to authorized site resources. |
| Platform ↔ agent | GET F/agents/{id}/desired-config; POST F/agents/{id}/deployment-results | Versioned desired state; acknowledge camera/model/hash, applied version, time and reason. Retry with backoff after disconnect. |
| Agent → platform | POST S/telemetry/batches; GET S/cameras/{id}/health | Timestamped actual fps, bitrate, drops, uptime, last error, GPU and freshness. Deduplicate samples, tolerate delayed delivery and distinguish disabled from unreachable. |
| Authorized browser → media gateway | POST S/cameras/{id}/playback-sessions; DELETE S/playback-sessions/{id} | Return protocol, short-lived URL or WebRTC signaling details and expiry. Decide gateway/codec with the edge team. Authorize on every session, enforce limits and release streams on expiry. |
| Inference → platform | POST S/observations/batches | Producer event ID, occurredAt, receivedAt, camera/zone, module, model/version, class, confidence, optional normalized boxes or measurements, policy revision and evidence references. Idempotent ingest; derive cases and aggregates from accepted events. |
| Operator → platform | GET S/incidents; GET S/incidents/{id}; POST …/{id}/decisions | Filter by module, time, zone, camera, severity and state. Record acknowledgments, resolution and false-positive decisions with reason, actor and timestamp. |
| Evidence Room | GET S/evidence; GET S/evidence/{id}; POST …/{id}/playback; POST …/{id}/reviews | Filter authorized clips, thumbnails and snapshot metadata; expose duration, verdict, pass/review status and incident links. Issue expiring media access only after authorization. Preserve original media on review. |
| Discovery Review | GET S/discovery/runs; GET …/runs/{id}/proposals; PUT …/proposals/{id}/verdict; GET …/runs/{id}/export | Camera/frame, source image dimensions, proposed class and original bounding box; verdict accepted/rejected/adjusted/unsure, edited box, reviewer and revision. Scope batch export to the run. |
| Dashboard updates | GET S/changes?since={cursor} or authenticated subscription | Publish committed changes to cameras, models, assignments, configuration, incident totals and jobs. Reconnect from a cursor; refetch authoritative snapshots on gaps. Polling is sufficient for the first release. |

### Detection modules and analytics

Use the common observation, incident, decision and evidence resources above. Add `GET S/modules/{moduleId}/dashboard`, `GET S/modules/{moduleId}/coverage`, `GET / PUT S/modules/{moduleId}/policies/{zoneId}` and a filtered observation list/detail. Return only instances and cameras configured for that module. Use a discriminated payload per module so an OCR reading cannot be interpreted as a speed or length.

| Module ID and screens | Configuration to persist | Measured outputs needed |
| --- | --- | --- |
| ppe — dashboard, violations and proof, zones and policies, cameras and sub-models | Required gear per zone, hazards, safe occupancy limit, enabled detection classes, escalation/corrective decisions | Presence, assessable gear observations, worn/missing/unknown per item, headcount by zone, compliance numerator and denominator, open cases, trends and proof. Show unknown compliance when denominator is zero. |
| vehicles — industrial equipment, incidents, zone and bay configuration | Vehicle classes, zone detection switches, speed thresholds with units, dwell limits | Timestamped transits, equipment class, speed, dwell, zone breaches, overspeed/near-miss events, bay and stockyard state. This is separate from the ANPR road-vehicle registry. |
| defects — surface and weld quality, proof and station rules | Inspection stations, enabled defect classes, acceptance limits, material/element identifiers and units | Inspection ID, element or batch, observation class, measured defect size, threshold/version, confidence, pass/fail/unknown and image. Include inspected items without a defect so the denominator is valid. |
| instruments — meter dashboard, alarms, setpoints and channels | Meter/channel IDs, instrument type, engineering unit, expected range, zone setpoints, OCR/scale configuration | Timestamped readings and quality/confidence, unit, limit crossed, trend, alarm state and source frame. Unreadable instruments produce unknown readings. |
| metrology — dimensional inspection, tolerance and calibration | Per-station scale in mm/px, reference distance, calibration revision/effective time, nominal dimensions and tolerances | Element ID, raw pixel measurement, working distance, converted dimensions, diagonal/insert offsets when applicable, unit, tolerance verdict and supporting frame. Retain calibration used at capture time. |

Use explicit `from`, `to`, timezone, shift, cameraId, zoneId and module filters. Store UTC instants and define the plant's timezone and shift boundaries, including overnight shifts. Return sample count, denominator, completeness, last-ingest time and previous-period comparisons only where available. The existing PlantAnalytics type also expects camera totals, activeModels, detections, open/critical alerts, trend, previousTrend and breakdowns by category, camera, model and severity.

### Access & ANPR and weighbridge

One **gate visit** links entry capture, vehicle and driver identity, verification, material documents, scale tickets, security decision, exit and evidence. The Transactions tab, visit detail, gate reports, blacklist and activity views must agree on that visit ID. Keep a snapshot of vehicle/driver/document fields on the visit so later registry edits do not rewrite the receipt.

All paths in this table are relative to **S/anpr**.

| Method and resource | Screen and essential fields |
| --- | --- |
| GET /overview; GET /reports?period=daily\|monthly\|yearly&from=&to= | Vehicles inside, entries, exits, blocked/awaiting decisions, hourly movement, material totals with units, overstays and expiring documents. Count confirmed business events once. |
| GET /gate-cameras | Project authorized site cameras carrying gate assignments, with direction, gate ID, health and latest measured capture time. Reuse camera configuration and playback APIs. |
| GET / POST /vehicles; GET / PATCH /vehicles/{id} | Plate as entered and normalized identifier, type, owner, transporter, capacity/unit, linked document IDs and expiry dates. Define the identity scope and enforce duplicate handling. |
| GET / POST /drivers; GET / PATCH /drivers/{id} | Name, contact, licence number, issuing authority, validity dates, document references and visit history. Limit sensitive fields by permission. |
| POST /documents/uploads; POST /documents/{id}/complete; GET /documents/{id}; POST /documents/{id}/verifications | Multi-file attachment to authorized owner/visit, MIME/type/size checks, object key, expiry, scan and verification states. Upload completion and document approval are separate events. |
| GET / POST /blacklist; PATCH /blacklist/{id} | Plate/vehicle, reason, effective dates, source and revocation. Evaluate active blocks server-side at entry and exit. Keep history. |
| POST /captures; GET /captures/{id} | Camera/gate/direction, capture time and frame; OCR result, confidence and match candidates. Manual correction records the original result, corrected value, operator and reason. |
| POST /visits; GET /visits; GET /visits/{id} | Create an idempotent draft tied to capture or recorded manual entry. List supports plate, time, gate and status filters. Detail returns timeline, gate, vehicle, driver, materials, decisions, weights, evidence and audit, as one consistent projection. |
| PATCH /visits/{id}/verification; PUT /visits/{id}/material | Driver/vehicle/document verification and exception reasons; material description, dispatch type, challan, declared quantity/unit, source and destination. Updates are revision-checked while editable. |
| POST /visits/{id}/weighments; GET /visits/{id}/reconciliation | Immutable scale tickets, phase (entry/exit), gross/tare classification, value, unit, device ID, capture time and provenance. Return normalized values, comparison basis, variance, tolerance and result. Corrections supersede a ticket and retain the original. |
| POST /visits/{id}/actions | Command plus expected revision and idempotency key. Suggested commands: confirmEntry, placeOnHold, releaseHold, initiateExit, confirmExit and cancelDraft. Return new status, timeline and receipt reference as appropriate. |
| GET /visits/{id}/receipt; GET /activity | Receipt/download and searchable operator activity. Generate from committed records. Use the central identity service for the Users tab, scoped to gate roles and site access. |

**Transaction lifecycle.** Keep internal workflow step separate from the operator-facing status (Inside, On Hold, Exited). Entry confirmation opens a visit; exit capture finds a suitable open visit at that site. If ambiguous, require an operator selection. Enforce permitted transitions and required evidence on the server. Confirm exit once in the same database transaction that closes the visit, records the decision and appends audit/outbox events. Define denial, re-entry, cancellation and override rules with the plant team before hardware integration.

**Weight and match are related steps.** Weight records the measurement; match reviews the same saved ticket against the entry record and declaration. Both screens should read one reconciliation result. For example, gross 18,000 kg and tare 8,000 kg give net 10,000 kg. With a declared 9,800 kg, variance is +200 kg or approximately +2.04%. A configured inclusive ±200 kg tolerance passes; a 1% tolerance of declared weight (98 kg) fails. Record whether tare was measured, registered or manually supplied. Decide which trip types use two scale passes, which input is mandatory and who can override. Missing tare, declared mass or calibration must yield a pending/unknown comparison where required. Never translate absence into a successful match. A declaration in pieces or litres needs a documented conversion before a mass comparison.

### Shared access, identity administration, notifications and exports

| Proposed API | Purpose |
| --- | --- |
| POST F/auth/logout; POST F/auth/refresh | Revoke session/rotate tokens as agreed. Current logout clears browser state. Coordinate cookie vs bearer handling, expiry and revocation with frontend. |
| GET / POST F/users; PATCH F/users/{id}; PUT F/users/{id}/memberships | Provision/invite, activate/deactivate, assign site roles and explicit permissions. Use company identity/SSO if available. Avoid a separate login directory for the ANPR Users tab. |
| GET / POST S/access-requests; POST S/access-requests/{id}/decision | Request access and approve/deny with scope, expiry and reason. |
| GET / POST S/share-policies; PATCH S/share-policies/{id}; GET / POST S/share-groups; PATCH / DELETE S/share-groups/{id} | Share specified summary/ANPR analytics/report scopes with users or groups. Enforce expiry and revocation on reads and exports, including cached views. |
| GET S/audit | Search append-only changes by actor, action, resource, date or request ID. Derive actor, time, before/after revision and outcome on the server. |
| POST S/exports; GET S/exports/{id} | Optional for large CSV/PDF reports. Store filters, timezone and snapshot revision; return progress and an expiring authorized download. Small CSVs can continue to download client-side from permitted rows. |

UI success/warning/error popups use the mutation result and request ID. A toast does not need an API of its own. Persist operational alerts, acknowledgments and security decisions as business records.

## 4. Persistence, API conventions and deployment

**Suggested storage boundaries**

- Relational system of record: tenant/workspace, users, memberships, sites, zones, appliances, camera agents, cameras, model definitions/versions/classes, plant instances, assignments, policies, grants, operational assets, gate visits, scale tickets, decisions and audit. Enforce tenant/site foreign keys and unique indexes, including normalized plant names. A plant ID supplied in a body must match the authorized path.
- Time-series/event storage: observations and telemetry indexed by tenant, site, camera, module and event time. Partition and expire by agreed retention. Preserve event IDs and the model/policy/calibration version needed to explain a decision. Define handling of late and duplicate events.
- Private object storage: media, thumbnails, evidence, documents, discovery frames, exports and model artifacts. Store references, checksums, content type, ownership and retention metadata in the database. Keep credentials and encryption keys in a managed secret store. Agree retention, deletion, backup and recovery objectives with the company.
- Workers and edge runtime: run camera probes, ingestion, inference deployment, OCR, media packaging and exports asynchronously. Record job status, per-item failure reason, retryability and cancellation. Coordinate database changes and emitted events using a durable outbox or equivalent.

**Wire conventions**

- Use 201 + Location for creation, 202 + job ID/status URL for asynchronous work, and 200 with a response body for current camera mutations. Scope idempotency by tenant, actor, operation and key; store payload fingerprint and reject reuse with different input. Use revision/ETag checks for conflicting configuration changes.
- Recommended failures: 400 malformed request, 401 expired/invalid login, 403 insufficient permission, 404 missing or undisclosed resource, 409 duplicate or illegal transition, 412 stale ETag, 422 field validation, 429 rate limit, 503 agent/service unavailable. Include a request ID; expose only operator-safe details. Example: `{"code":"duplicate_plant_name","detail":"A plant with this name already exists.","fieldErrors":[{"field":"name","message":"Choose a unique plant name."}],"requestId":"req-42"}`.
- Return CORS headers for the actual console origins. Allow the implemented methods plus OPTIONS and request headers Authorization, Content-Type, If-Match and Idempotency-Key. Expose ETag, Location and X-Request-ID. Send bearer credentials only to the trusted API origin. Serve operational traffic over TLS.
- Configure the browser API base with `VITE_SAFEACT_API_URL`; the client appends the paths in section 2. Vite settings are public build inputs. Database credentials, signing keys, camera secrets, service-account tokens and object-store keys belong to server or edge environments. The optional browser maps key is a separate origin-restricted public setting.
- Enforce tenant, site and field-level authorization on queries, mutations, media grants, reports and subscriptions. For camera probes, validate approved site agent, allowed camera network/transport and credential ownership. Redact stream credentials, bearer tokens, uploaded IDs and sensitive driver information from logs. Record request IDs across browser, API, worker and agent.
- No automatic copy of browser localStorage into production. If operational records need migration, provide a user-authorized import preview with duplicate handling, provenance, rollback and an explicit demo-data exclusion.

## 5. Delivery sequence and acceptance

| Milestone | Backend and frontend integration | Acceptance test |
| --- | --- | --- |
| 1. Identity and first plant | Implement section 2 auth/directory, fleet-level create permission and POST site. Connect Fleet Overview and System Map plant creation to the API. | Fresh admin sees zero sites, creates one exact location and sees it in a second browser. Duplicate normalized names are rejected; two different plants in one city are allowed. Demo login produces zero operational API calls. |
| 2. One physical camera | Deploy an approved site agent. Implement setup POST/PATCH, probe polling, credential storage, final PUT and health. Connect authorized playback separately. | Correct endpoint verifies from the plant network. Wrong password, agent offline and expired probe produce distinct results. Duplicate submit creates one camera; stale edit returns 412. Shared viewer cannot read stream settings. |
| 3. One model applied | Persist registry, classes, instances and assignments. Wire both registry and map mutations to the same service, then implement agent acknowledgment. | Add model/class, assign to camera, reload map and Control Room in another browser. Verify pending → applied/failed. Removing a class leaves no invalid active assignment. |
| 4. First measured event | Integrate one detection module through ingest, evidence, incident review and dashboards, then repeat for the other modules with their policies/units. | A single source event creates one observation and the expected incident and evidence. Filtered counts agree across screens. Unknown, measured zero and unavailable media remain distinguishable. |
| 5. Gate visit end to end | Integrate vehicle/driver records, document and blacklist checks, entry, weighing, exit match, receipt and reports. Connect operational gate steps to server commands. | One visit ID survives entry through exit. Test hold, missing ticket, mismatched plate, tolerance boundary, concurrent exit confirmation and operator correction. Receipt and audit agree. |
| 6. Company rollout | Finish sharing, discovery, exports, bulk onboarding, observability and restore procedures. | Verify scoped access and immediate revocation, expired media links, offline backlog replay, failed job retry, backup restore and expected peak camera/event load. |

**Decisions needed at kickoff:** Identify the identity provider and first fleet-admin provisioning process; decide who owns site creation and membership; record supported camera/edge hardware and codecs; choose supported artifact/deployment format and live media transport; obtain weighbridge protocol, ticket examples, units and authorized overrides; agree incident thresholds, timezones, retention, expected camera count, acceptable delay and offline duration. Capture these in an agreed OpenAPI contract plus event schemas and test fixtures. Do not use client-side demo thresholds, fabricated measurements or sample policy as these business decisions.

## 6. Source map for implementation

Paths below are relative to the SafeAct repository.

| Question | Source |
| --- | --- |
| Which pages and permissions exist? | `console/src/app/routes.tsx`, `console/src/auth/permissions.ts`, `console/src/auth/SessionProvider.tsx` |
| What calls and headers are already wired? | `console/src/services/api/auth.ts`, `cameras.ts` and `http.ts` in that directory; `console/src/services/index.ts` |
| What methods need HTTP implementations? | `console/src/services/contracts.ts` and `console/src/services/mock/index.ts` |
| What are the existing entity types and constraints? | `console/src/domain/camera.ts`, `model.ts`, `validate.ts`, `sharing.ts`, `detection.ts`; `console/src/registry/types.ts` |
| How are plants and the map assembled? | `console/src/data/plantDirectory.ts`, `console/src/state/plantConfiguration.ts`, `console/src/features/home/PlantRegistration.tsx`, `SystemMapPage.tsx` and `atlasTopology.ts` |
| Which records do inspection screens consume? | `console/src/features/{ppe,vehicles,defects,instruments,metrology}/data.ts` and the corresponding workspace components |
| Which gate fields, statuses and weights are displayed? | `console/src/features/anpr/state/transactions.ts`, `weight.ts`, `AnprProvider.tsx`, `console/src/features/anpr/navigationTabs.ts` and `pages/gate/` |
| Where are the local review, evidence and access actions? | `console/src/features/discovery/ReviewQueue.tsx`, `console/src/features/evidence/EvidenceLibrary.tsx`, `console/src/features/administration/SharedAccess.tsx` |
