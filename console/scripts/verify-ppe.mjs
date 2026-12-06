import assert from "node:assert/strict";
import { createServer } from "vite";
const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
let checks = 0;
const check = (value, label) => {
  assert.ok(value, label);
  checks++;
};
try {
  const ppe = await server.ssrLoadModule("/src/features/ppe/data.ts");
  const { demoCameras, demoAssignments, demoModelDefinitions } =
    await server.ssrLoadModule("/src/services/mock/seed.ts");
  const defs = demoModelDefinitions(),
    cameras = demoCameras("chakan"),
    assignments = demoAssignments("chakan", cameras, defs);
  const flags = {
    presence: true,
    "head-ppe": true,
    "body-ppe": true,
    fire: true,
    spill: true,
  };
  const coverage = ppe.coverageFor(cameras, assignments, defs, flags);
  const before = JSON.stringify({ cameras, assignments, defs });
  const observations = ppe.buildObservations(coverage, flags),
    requirements = ppe.defaultRequirements(cameras.map((c) => c.zone));
  const filters = { period: "shift", zone: "", camera: "" };
  const scoped = observations.filter((o) => ppe.inScope(o, filters)),
    cases = ppe
      .buildCases(scoped, coverage, requirements, flags)
      .filter((c) => ppe.inScope(c, filters));
  check(
    coverage.filter((c) => c.assigned).length === 8,
    "Original eight PPE camera assignments remain the source of coverage",
  );
  check(
    scoped.length > 0 && cases.length > 0,
    "Configured Chakan cameras supply explicit sample events and cases",
  );
  check(
    new Set(observations.map((o) => o.id)).size === observations.length,
    "Person-event IDs are unique",
  );
  check(
    observations.every((o) => o.id.startsWith("chakan:")),
    "Sample events retain plant ownership",
  );
  check(
    JSON.stringify(ppe.buildObservations(coverage, flags)) ===
      JSON.stringify(observations),
    "Demo generation is deterministic",
  );
  check(
    JSON.stringify({ cameras, assignments, defs }) === before,
    "Dashboard calculations never modify source inventory or assignments",
  );
  const full = {
    id: "one",
    cameraId: "C-04",
    zone: "Production",
    at: ppe.SNAPSHOT,
    gear: Object.fromEntries(ppe.GEAR.map((g) => [g.id, "worn"])),
  };
  const unknown = {
    ...full,
    id: "two",
    gear: { ...full.gear, safety_shoes: "unknown" },
  };
  const missing = {
    ...full,
    id: "three",
    gear: { ...full.gear, helmet: "missing" },
  };
  const partial = {
    ...missing,
    id: "four",
    gear: { ...missing.gear, safety_shoes: "unknown" },
  };
  const metric = ppe.summarize([full, unknown, missing, partial], requirements);
  const outcomes = ppe.countOutcomes([full, unknown, missing, partial], requirements);
  check(outcomes.met === 1 && outcomes.exception === 2 && outcomes.unknown === 1,
    "Pie chart counts each observation once even if missing PPE and visibility gaps overlap");
  const lastBucket = ppe.trend([full], requirements, "shift").at(-1);
  check(lastBucket.met === 1, "The trend includes observations at the end of the snapshot");
  const { validatePpeCapture } = await server.ssrLoadModule("/src/features/ppe/evidence.ts");
  check(!validatePpeCapture({ type: "image/jpeg", size: 10 }) && !validatePpeCapture({ type: "video/mp4", size: 10 }), "Photo and clip formats can be attached");
  check(validatePpeCapture({ type: "image/svg+xml", size: 10 }) && validatePpeCapture({ type: "video/mp4", size: 51 * 1024 * 1024 }), "Unsupported and oversized files are rejected");
  check(
    metric.assessable === 2 && metric.met === 1 && metric.adherence === 50,
    "Adherence uses fully assessable required-item observations only",
  );
  check(
    metric.unknown === 2 && metric.flagged === 2,
    "Partial missing-item cases preserve both the flag and visibility gap",
  );
  check(
    ppe.summarize([], requirements).adherence === null,
    "Empty views never imply 100 percent safe",
  );
  check(
    ppe.summarize([unknown], requirements).adherence === null,
    "All-unknown views remain unassessable",
  );
  check(
    ppe.summarize([full], { Production: [] }).adherence === null,
    "No required policy does not imply adherence",
  );
  const buckets = ppe.trend(scoped, requirements, "shift");
  check(
    buckets.reduce((n, b) => n + b.met + b.exceptions + b.unknown, 0) ===
      scoped.length,
    "Trend outcomes partition the selected person-events exactly",
  );
  check(
    !ppe.inScope(
      { ...full, at: new Date(Date.parse(ppe.SNAPSHOT) + 1).toISOString() },
      filters,
    ),
    "Future events are excluded",
  );
  check(
    !ppe.inScope(full, { ...filters, zone: "Yard" }),
    "Zone filtering excludes other work areas",
  );
  check(
    !ppe.inScope(full, { ...filters, camera: "C-09" }),
    "Camera filtering excludes other cameras",
  );
  check(
    ppe.buildObservations(
      ppe.coverageFor(cameras, assignments, defs, {
        ...flags,
        presence: false,
      }),
      flags,
    ).length === 0,
    "Disabled person detection cannot yield invented samples",
  );
  check(
    ppe.buildObservations(
      ppe.coverageFor(
        cameras.map((c) => ({ ...c, status: "offline" })),
        assignments,
        defs,
        flags,
      ),
      flags,
    ).length === 0,
    "Offline cameras never contribute positive observations",
  );
  check(
    ppe.coverageFor(cameras, [], defs, flags).every((c) => !c.available),
    "No PPE assignments means no coverage",
  );
  const blocked = ppe.coverageFor(
    cameras,
    assignments,
    defs.map((d) => ({ ...d, licence: "agpl-3.0" })),
    flags,
  );
  check(
    blocked.every((c) => !c.available),
    "Licence-blocked models cannot imply active protection",
  );
  const unavailable = ppe.coverageFor(
    cameras,
    assignments,
    defs.map((d) => ({ ...d, status: "degraded" })),
    flags,
  );
  check(
    unavailable.every((c) => !c.available),
    "Degraded models cannot generate trustworthy sample coverage",
  );
  const removedPerson = assignments.map((a) => ({
    ...a,
    enabledClasses: a.enabledClasses.filter((c) => c !== "person"),
  }));
  check(
    ppe
      .coverageFor(cameras, removedPerson, defs, flags)
      .every((c) => !c.available),
    "Disabled person output cannot imply coverage",
  );
  const noHelmet = assignments.map((a) => ({
    ...a,
    enabledClasses: a.enabledClasses.filter((c) => c !== "helmet"),
  }));
  check(
    ppe
      .buildObservations(ppe.coverageFor(cameras, noHelmet, defs, flags), flags)
      .every((o) => o.gear.helmet === "unknown"),
    "Unavailable item classes remain unknown, never compliant",
  );
  const noHead = ppe.buildObservations(coverage, {
    ...flags,
    "head-ppe": false,
  });
  check(
    noHead.every((o) => o.gear.helmet === "unknown"),
    "Disabled capability excludes its checks from assessment",
  );
  check(
    !ppe
      .buildCases(scoped, coverage, requirements, { ...flags, fire: false })
      .some((c) => c.type === "Fire / smoke"),
    "Fire samples require the enabled fire capability",
  );
  const item = cases[0],
    history = {
      [item.id]: [
        {
          status: "Acknowledged",
          actor: "Admin",
          at: ppe.SNAPSHOT,
          note: "Verify area",
        },
        {
          status: "Resolved",
          actor: "Admin",
          at: ppe.SNAPSHOT,
          note: "Corrected",
        },
      ],
    };
  check(
    ppe.statusOf(item, history) === "Resolved" &&
      !ppe.isOpen(ppe.statusOf(item, history)),
    "Review history closes the open queue without rewriting predictions",
  );
  check(ppe.isOpen("Acknowledged"), "Acknowledgement does not resolve a risk");
  check(
    ppe
      .buildCases(
        [],
        ppe.coverageFor(cameras, assignments, defs, {
          ...flags,
          presence: false,
        }),
        requirements,
        { ...flags, presence: false },
      )
      .some((item) => item.type === "Fire / smoke"),
    "Fire signals remain independent of person-presence assessment",
  );
  const changedPolicyObservation = {
    ...missing,
    gear: { ...missing.gear, safety_vest: "missing" },
  };
  const originalCase = ppe.buildCases(
    [changedPolicyObservation],
    [],
    { Production: ["helmet"] },
    flags,
  )[0];
  const changedCase = ppe.buildCases(
    [changedPolicyObservation],
    [],
    { Production: ["helmet", "safety_vest"] },
    flags,
  )[0];
  check(
    originalCase.id !== changedCase.id,
    "Changed flagged equipment cannot silently inherit a closed review from another policy",
  );
  check(
    ppe.readLocalState({
      requirements: { Production: ["helmet", "made_up"] },
      decisions: { bad: "bad" },
    }).requirements.Production.length === 1,
    "Invalid saved policy items are discarded",
  );
  for (const siteId of ["wada", "hosur", "bhiwadi", "sanand", "kharagpur"]) {
    const local = demoCameras(siteId);
    const wrong = ppe.coverageFor(local, assignments, defs, flags);
    check(
      wrong.every((c) => !c.available),
      `${siteId}: overlapping camera IDs cannot reuse Chakan assignments`,
    );
  }
  console.log(
    `${checks} PPE safety-metric, coverage and ownership checks passed`,
  );
} finally {
  await server.close();
}
