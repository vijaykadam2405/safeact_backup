import type { Camera, CameraAssignment } from "@/domain/camera";
import type { ModelDefinition } from "@/domain/model";
import { SHIPPABLE } from "@/registry";

export const SNAPSHOT = "2026-11-18T14:00:00+05:30";
export const GEAR = [
  {
    id: "helmet",
    label: "Safety helmet",
    short: "Helmet",
    capability: "head-ppe",
  },
  {
    id: "safety_vest",
    label: "High-visibility vest",
    short: "Vest",
    capability: "body-ppe",
  },
  {
    id: "safety_shoes",
    label: "Safety footwear",
    short: "Footwear",
    capability: "body-ppe",
  },
  {
    id: "gloves",
    label: "Protective gloves",
    short: "Gloves",
    capability: "body-ppe",
  },
  {
    id: "face_shield",
    label: "Face shield",
    short: "Face shield",
    capability: "head-ppe",
  },
  {
    id: "face_mask",
    label: "Face mask · visual only",
    short: "Face mask",
    capability: "head-ppe",
  },
] as const;
export type GearId = (typeof GEAR)[number]["id"];
export type Requirements = Record<string, GearId[]>;
export type Outcome = "worn" | "missing" | "unknown";
export type CaseStatus = "New" | "Acknowledged" | "Resolved" | "False positive";
export interface Decision {
  status: CaseStatus;
  note: string;
  actor: string;
  at: string;
}
export interface LocalState {
  version: 1;
  requirements: Requirements;
  decisions: Record<string, Decision[]>;
  policyHistory: {
    at: string;
    actor: string;
    reason: string;
    requirements: Requirements;
  }[];
}
export interface Observation {
  id: string;
  cameraId: string;
  zone: string;
  at: string;
  gear: Record<GearId, Outcome>;
}
export interface SafetyCase {
  id: string;
  cameraId: string;
  zone: string;
  at: string;
  title: string;
  type: "PPE" | "Fire / smoke" | "Spill";
  severity: "Critical" | "High" | "Medium";
  missing: GearId[];
  observation?: Observation;
}
export interface Filters {
  period: "shift" | "24h" | "7d";
  zone: string;
  camera: string;
}
export interface Coverage {
  camera: Camera;
  assigned: boolean;
  available: boolean;
  classes: string[];
  reason: string;
}
const hash = (text: string) =>
  [...text].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7);
export function defaultRequirements(zones: string[]): Requirements {
  return Object.fromEntries(
    zones.map((zone) => [zone, ["helmet", "safety_vest", "safety_shoes"]]),
  );
}
export function readLocalState(value: unknown): LocalState {
  const state =
    value && typeof value === "object" ? (value as Partial<LocalState>) : {};
  const requirements = Object.fromEntries(
    Object.entries(state.requirements ?? {})
      .filter(([, v]) => Array.isArray(v))
      .map(([zone, ids]) => [
        zone,
        ids.filter((id) => GEAR.some((g) => g.id === id)),
      ]),
  );
  const decisions = Object.fromEntries(
    Object.entries(state.decisions ?? {})
      .filter(([, v]) => Array.isArray(v))
      .map(([id, history]) => [
        id,
        history.filter(
          (item) =>
            item &&
            ["New", "Acknowledged", "Resolved", "False positive"].includes(
              item.status,
            ) &&
            typeof item.at === "string" &&
            typeof item.note === "string" &&
            typeof item.actor === "string",
        ),
      ]),
  );
  return {
    version: 1,
    requirements,
    decisions,
    policyHistory: Array.isArray(state.policyHistory)
      ? state.policyHistory
      : [],
  };
}
export function coverageFor(
  cameras: Camera[],
  assignments: CameraAssignment[],
  definitions: ModelDefinition[],
  flags: Record<string, boolean>,
): Coverage[] {
  return cameras.map((camera) => {
    const selected = assignments.filter(
      (a) =>
        a.cameraId === camera.id &&
        (!a.moduleId || a.moduleId === "ppe") &&
        a.instanceId.startsWith(`${camera.siteId}:`),
    );
    const usable = selected.filter((a) => {
      const model = definitions.find(
        (d) => a.instanceId === `${camera.siteId}:${d.id}`,
      );
      return (
        model?.moduleIds.includes("ppe") &&
        ["deployed", "trained", "exported"].includes(model.status) &&
        SHIPPABLE[model.licence]
      );
    });
    const classes = [
      ...new Set(
        usable.flatMap((a) =>
          a.enabledClasses.filter((id) => {
            const def = definitions.find(
              (d) => a.instanceId === `${camera.siteId}:${d.id}`,
            );
            return def?.classes.some((c) => c.id === id && c.enabled);
          }),
        ),
      ),
    ];
    const assigned = selected.some((a) =>
      definitions.some(
        (d) =>
          d.moduleIds.includes("ppe") &&
          a.instanceId === `${camera.siteId}:${d.id}`,
      ),
    );
    const available =
      assigned &&
      camera.status === "online" &&
      Boolean(flags.presence) &&
      classes.includes("person");
    const reason = !assigned
      ? "PPE model not assigned"
      : camera.status !== "online"
        ? `Camera ${camera.status} in demo inventory`
        : !flags.presence
          ? "Person presence disabled"
          : !classes.includes("person")
            ? "Person class unavailable or disabled"
            : "Configured for sample observations";
    return { camera, assigned, available, classes, reason };
  });
}
/** Synthetic person-events, never unique employees or live occupancy. No ready camera = no sample. */
export function buildObservations(
  coverage: Coverage[],
  flags: Record<string, boolean>,
): Observation[] {
  return coverage
    .filter((c) => c.available)
    .flatMap(({ camera, classes }) =>
      Array.from({ length: 7 * 24 * 3 }, (_, index) => {
        const at = new Date(
          Date.parse(SNAPSHOT) - (index * 20 + 4) * 60000,
        ).toISOString();
        const seed = hash(`${camera.siteId}:${camera.id}:${index}`);
        const gear = Object.fromEntries(
          GEAR.map((g, gearIndex) => {
            const pick = (seed + gearIndex * 19) % 100;
            const assessable =
              classes.includes(g.id) &&
              flags[g.capability] &&
              pick >= (g.id === "safety_shoes" || g.id === "gloves" ? 24 : 9);
            return [
              g.id,
              !assessable ? "unknown" : pick > 89 ? "missing" : "worn",
            ];
          }),
        ) as Record<GearId, Outcome>;
        return {
          id: `${camera.siteId}:${camera.id}:person:${index}`,
          cameraId: camera.id,
          zone: camera.zone,
          at,
          gear,
        };
      }),
    );
}
export function inScope(
  item: { at: string; zone: string; cameraId: string },
  filters: Filters,
) {
  const window =
    filters.period === "shift" ? 8 : filters.period === "24h" ? 24 : 168;
  const time = Date.parse(item.at);
  return (
    time <= Date.parse(SNAPSHOT) &&
    time >= Date.parse(SNAPSHOT) - window * 3600000 &&
    (!filters.zone || item.zone === filters.zone) &&
    (!filters.camera || item.cameraId === filters.camera)
  );
}
export function classify(
  observation: Observation,
  requirements: Requirements,
): "met" | "exception" | "unknown" | "not-required" {
  const required = requirements[observation.zone] ?? [];
  if (!required.length) return "not-required";
  if (required.some((g) => observation.gear[g] === "missing"))
    return "exception";
  if (required.some((g) => observation.gear[g] === "unknown")) return "unknown";
  return "met";
}
/** Partial visibility is excluded from the adherence denominator, even when a missing item raises a case. */
export function summarize(
  observations: Observation[],
  requirements: Requirements,
) {
  const assessable = observations.filter(
    (o) =>
      (requirements[o.zone]?.length ?? 0) > 0 &&
      requirements[o.zone].every((g) => o.gear[g] !== "unknown"),
  );
  const met = assessable.filter(
    (o) => classify(o, requirements) === "met",
  ).length;
  const unknown = observations.filter((o) =>
    requirements[o.zone]?.some((g) => o.gear[g] === "unknown"),
  ).length;
  return {
    total: observations.length,
    assessable: assessable.length,
    met,
    unknown,
    flagged: observations.filter(
      (o) => classify(o, requirements) === "exception",
    ).length,
    adherence: assessable.length
      ? Math.round((met / assessable.length) * 1000) / 10
      : null,
  };
}
export function buildCases(
  observations: Observation[],
  coverage: Coverage[],
  requirements: Requirements,
  flags: Record<string, boolean>,
): SafetyCase[] {
  const ppe = observations.flatMap((o) => {
    const missing = (requirements[o.zone] ?? []).filter(
      (g) => o.gear[g] === "missing",
    );
    return missing.length
      ? [
          {
            id: `${o.id}:ppe:${[...missing].sort().join("-")}`,
            cameraId: o.cameraId,
            zone: o.zone,
            at: o.at,
            title: `${missing.map((g) => GEAR.find((item) => item.id === g)!.short).join(" + ")} not observed`,
            type: "PPE" as const,
            severity: missing.includes("helmet")
              ? ("High" as const)
              : ("Medium" as const),
            missing,
            observation: o,
          },
        ]
      : [];
  });
  const hazards = coverage
    .filter((c) => c.assigned && c.camera.status === "online")
    .flatMap(({ camera, classes }, cameraIndex) =>
      [0, 1].flatMap((index): SafetyCase[] => {
        const fire = index === 0;
        if (cameraIndex % (fire ? 5 : 4) !== 0) return [];
        if (
          fire
            ? !flags.fire || !classes.includes("smoke")
            : !flags.spill || !classes.includes("spill")
        )
          return [];
        return [
          {
            id: `${camera.siteId}:${camera.id}:hazard:${index}`,
            cameraId: camera.id,
            zone: camera.zone,
            at: new Date(
              Date.parse(SNAPSHOT) -
                ((hash(camera.id) % 360) + 7 + index * 220) * 60000,
            ).toISOString(),
            title: fire
              ? "Possible smoke in work area"
              : "Possible spill in walkway",
            type: fire ? "Fire / smoke" : "Spill",
            severity: fire ? "Critical" : "High",
            missing: [],
          },
        ];
      }),
    );
  return [...ppe, ...hazards].sort(
    (a, b) => Date.parse(b.at) - Date.parse(a.at),
  );
}
export const statusOf = (
  item: SafetyCase,
  decisions: LocalState["decisions"],
): CaseStatus => decisions[item.id]?.at(-1)?.status ?? "New";
export const isOpen = (status: CaseStatus) =>
  status === "New" || status === "Acknowledged";
export function trend(
  observations: Observation[],
  requirements: Requirements,
  period: Filters["period"],
) {
  const buckets = period === "shift" ? 8 : period === "24h" ? 12 : 7;
  const size =
    ((period === "shift" ? 8 : period === "24h" ? 24 : 168) * 3600000) /
    buckets;
  return Array.from({ length: buckets }, (_, index) => {
    const start = Date.parse(SNAPSHOT) - (buckets - index) * size;
    const subset = observations.filter(
      (o) => Date.parse(o.at) >= start && Date.parse(o.at) < start + size,
    );
    return {
      name: new Date(start).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        ...(period === "7d"
          ? ({ day: "2-digit", month: "short" } as const)
          : ({ hour: "2-digit", minute: "2-digit", hour12: false } as const)),
      }),
      met: subset.filter((o) => classify(o, requirements) === "met").length,
      exceptions: subset.filter(
        (o) => classify(o, requirements) === "exception",
      ).length,
      unknown: subset.filter((o) =>
        ["unknown", "not-required"].includes(classify(o, requirements)),
      ).length,
    };
  });
}
