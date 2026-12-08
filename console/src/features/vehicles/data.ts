import { realWorkspace } from '@/auth/workspace'
import type { Camera, CameraAssignment } from "@/domain/camera";
import type { ModelDefinition } from "@/domain/model";
import { SHIPPABLE } from "@/registry";

export const SNAPSHOT = "2026-11-18T14:00:00+05:30";

export const VEHICLE_DETECTIONS = [
  {
    id: "proximity",
    label: "Person–vehicle proximity",
    short: "Proximity",
    detail: "Swept-path near-miss detection",
  },
  {
    id: "speed",
    label: "Yard speed estimate",
    short: "Speed",
    detail: "Calibrated ground-plane speed limit",
  },
  {
    id: "zone-entry",
    label: "Restricted-zone entry",
    short: "Zone breach",
    detail: "Polygon breach beyond dwell threshold",
  },
  {
    id: "mobile-plant",
    label: "Forklift & mobile plant",
    short: "Forklifts",
    detail: "Forklifts and light utility plant",
  },
  {
    id: "heavy-fleet",
    label: "Loader, excavator, JCB, crane",
    short: "Heavy fleet",
    detail: "Heavy earthmoving and lifting vehicles",
  },
  {
    id: "bay-cycle",
    label: "Loading & unloading state",
    short: "Bay state",
    detail: "Bay occupancy, tailgate state & cycle time",
  },
  {
    id: "yard-inventory",
    label: "Stockyard inventory count",
    short: "Inventory",
    detail: "Precast element count by yard stack",
  },
] as const;

export type VehicleDetectionId = (typeof VEHICLE_DETECTIONS)[number]["id"];
export type ZoneDetections = Record<string, VehicleDetectionId[]>;
export type ZoneSpeedLimits = Record<string, number>;
export type ZoneDwellLimits = Record<string, number>;

export type CaseStatus = "New" | "Acknowledged" | "Resolved" | "False positive";
export type VehicleAlertType = "Near-miss" | "Overspeed" | "Zone breach";
export type VehicleClassId = "forklift" | "tipper" | "loader" | "crane";

export const VEHICLE_CLASSES: {
  id: VehicleClassId;
  label: string;
  category: "mobile-plant" | "heavy-fleet";
}[] = [
  { id: "forklift", label: "Forklifts & mobile plant", category: "mobile-plant" },
  { id: "tipper", label: "Tippers & flatbeds", category: "mobile-plant" },
  { id: "loader", label: "Loaders, JCBs & excavators", category: "heavy-fleet" },
  { id: "crane", label: "Mobile & gantry cranes", category: "heavy-fleet" },
];

export const ZONE_SPEED_LIMIT: Record<string, number> = {
  Yard: 15,
  Despatch: 10,
  Production: 8,
  Gate: 12,
  Stores: 10,
};

export interface Decision {
  status: CaseStatus;
  note: string;
  actor: string;
  at: string;
}

export interface LocalState {
  version: 1;
  zoneDetections: ZoneDetections;
  zoneSpeedLimits: ZoneSpeedLimits;
  zoneDwellLimits: ZoneDwellLimits;
  decisions: Record<string, Decision[]>;
}

export interface Filters {
  period: "shift" | "24h" | "7d";
  zone: string;
  camera: string;
}

export interface VehicleCoverage {
  camera: Camera;
  assigned: boolean;
  available: boolean;
  classes: string[];
  reason: string;
}

export interface VehicleTransit {
  id: string;
  cameraId: string;
  zone: string;
  at: string;
  vehicleClass: VehicleClassId;
  vehicleLabel: string;
  speedKmh: number;
  speedLimitKmh: number;
  closestPersonM: number | null;
  dwellSec: number;
  breach: VehicleAlertType | null;
}

export interface VehicleCase {
  id: string;
  cameraId: string;
  zone: string;
  at: string;
  title: string;
  type: VehicleAlertType;
  severity: "Critical" | "High" | "Medium";
  vehicleLabel: string;
  speedKmh?: number;
  speedLimitKmh?: number;
  distanceM?: number;
  dwellSec?: number;
}

export interface LoadingBayState {
  id: string;
  bayName: string;
  zone: string;
  cameraId: string;
  status: "Loading · Tailgate down" | "Unloading · Occupied" | "Awaiting dispatch" | "Clear";
  vehicleLabel: string;
  cycleMin: number;
}

export interface StockyardStack {
  elementType: string;
  zone: string;
  cameraId: string;
  stacks: number;
  totalUnits: number;
}

const hash = (text: string) =>
  [...text].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 11);

export function defaultZoneDetections(zones: string[]): ZoneDetections {
  return Object.fromEntries(
    zones.map((z) => [z, VEHICLE_DETECTIONS.map((d) => d.id)]),
  );
}

export function defaultSpeedLimits(zones: string[]): ZoneSpeedLimits {
  return Object.fromEntries(zones.map((z) => [z, ZONE_SPEED_LIMIT[z] ?? 15]));
}

export function defaultDwellLimits(zones: string[]): ZoneDwellLimits {
  return Object.fromEntries(zones.map((z) => [z, 10]));
}

export function readLocalState(value: unknown): LocalState {
  const raw = value && typeof value === "object" ? (value as Partial<LocalState>) : {};
  const validIds = new Set<string>(VEHICLE_DETECTIONS.map((d) => d.id));
  const zoneDetections = Object.fromEntries(
    Object.entries(raw.zoneDetections ?? {})
      .filter(([, v]) => Array.isArray(v))
      .map(([z, ids]) => [
        z,
        ids.filter((id): id is VehicleDetectionId => validIds.has(id)),
      ]),
  );
  const zoneSpeedLimits = Object.fromEntries(
    Object.entries(raw.zoneSpeedLimits ?? {})
      .filter(([, v]) => typeof v === "number" && Number.isFinite(v) && v >= 5)
      .map(([z, v]) => [z, Math.round(v)]),
  );
  const zoneDwellLimits = Object.fromEntries(
    Object.entries(raw.zoneDwellLimits ?? {})
      .filter(([, v]) => typeof v === "number" && Number.isFinite(v) && v >= 2)
      .map(([z, v]) => [z, Math.round(v)]),
  );
  const decisions = Object.fromEntries(
    Object.entries(raw.decisions ?? {})
      .filter(([, v]) => Array.isArray(v))
      .map(([id, hist]) => [
        id,
        hist.filter(
          (item) =>
            item &&
            ["New", "Acknowledged", "Resolved", "False positive"].includes(item.status) &&
            typeof item.at === "string" &&
            typeof item.note === "string" &&
            typeof item.actor === "string",
        ),
      ]),
  );
  return {
    version: 1,
    zoneDetections,
    zoneSpeedLimits,
    zoneDwellLimits,
    decisions,
  };
}

export function coverageFor(
  cameras: Camera[],
  assignments: CameraAssignment[],
  definitions: ModelDefinition[],
): VehicleCoverage[] {
  return cameras.map((camera) => {
    const selected = assignments.filter(
      (a) =>
        a.cameraId === camera.id &&
        (!a.moduleId || a.moduleId === "vehicles") &&
        a.instanceId.startsWith(`${camera.siteId}:`),
    );
    const usable = selected.filter((a) => {
      const def = definitions.find((d) => a.instanceId === `${camera.siteId}:${d.id}`);
      return (
        def?.moduleIds.includes("vehicles") &&
        ["deployed", "trained", "exported"].includes(def.status) &&
        SHIPPABLE[def.licence]
      );
    });
    const assigned = selected.some((a) =>
      definitions.some(
        (d) =>
          d.moduleIds.includes("vehicles") &&
          a.instanceId === `${camera.siteId}:${d.id}`,
      ),
    );
    const classes = [
      ...new Set(
        usable.flatMap((a) => {
          const def = definitions.find(
            (d) => a.instanceId === `${camera.siteId}:${d.id}`,
          );
          return a.enabledClasses.filter((id) =>
            def?.classes.some((c) => c.id === id && c.enabled),
          );
        }),
      ),
    ];
    const available = assigned && camera.status === "online" && classes.length > 0;
    const reason = !assigned
      ? "Not assigned to Industrial Vehicles"
      : camera.status !== "online"
        ? `Camera ${camera.status}`
        : !classes.length
          ? "No active detection classes"
          : "Active vehicle & yard monitoring";
    return { camera, assigned, available, classes, reason };
  });
}

const VEHICLE_NAMES: Record<VehicleClassId, string[]> = {
  forklift: ["Forklift FL-02", "Forklift FL-05", "Forklift FL-08"],
  tipper: ["Tipper TR-14", "Flatbed FB-09", "Dump Truck DT-04"],
  loader: ["Wheel Loader WL-03", "JCB Backhoe EX-02", "Skid Loader SL-07"],
  crane: ["Gantry Crane GC-01", "Mobile Crane MC-04"],
};

export function buildTransits(
  coverage: VehicleCoverage[],
  speedLimits: ZoneSpeedLimits,
  dwellLimits: ZoneDwellLimits,
  zoneDetections: ZoneDetections,
): VehicleTransit[] {
  if (realWorkspace) return [];
  return coverage
    .filter((c) => c.available)
    .flatMap(({ camera }) => {
      const enabled = new Set(
        zoneDetections[camera.zone] ?? VEHICLE_DETECTIONS.map((d) => d.id),
      );
      const limit = speedLimits[camera.zone] ?? ZONE_SPEED_LIMIT[camera.zone] ?? 15;
      const dwellCap = dwellLimits[camera.zone] ?? 10;

      return Array.from({ length: 7 * 18 }, (_, index) => {
        const at = new Date(
          Date.parse(SNAPSHOT) - (index * 32 + 6) * 60000,
        ).toISOString();
        const seed = hash(`${camera.siteId}:${camera.id}:veh:${index}`);
        const classPool = VEHICLE_CLASSES.filter((vc) => enabled.has(vc.category));
        const activePool = classPool.length ? classPool : [VEHICLE_CLASSES[0]];
        const chosen = activePool[seed % activePool.length];
        const names = VEHICLE_NAMES[chosen.id];
        const vehicleLabel = names[(seed >>> 3) % names.length];
        const isSpeeding = (seed >>> 7) % 9 === 0;
        const rawSpeed = isSpeeding
          ? limit + 3 + ((seed >>> 11) % 10)
          : Math.max(4, Math.min(limit, 5 + (seed % Math.max(3, limit - 4))));
        const dwellSec = (seed >>> 5) % 28;
        const nearMiss = enabled.has("proximity") && (seed % 23 === 0);
        const overspeed = enabled.has("speed") && rawSpeed > limit;
        const zoneBreach = enabled.has("zone-entry") && dwellSec > dwellCap + 8 && seed % 13 === 0;

        const breach: VehicleAlertType | null = nearMiss
          ? "Near-miss"
          : zoneBreach
            ? "Zone breach"
            : overspeed
              ? "Overspeed"
              : null;

        return {
          id: `${camera.siteId}:${camera.id}:tr:${index}`,
          cameraId: camera.id,
          zone: camera.zone,
          at,
          vehicleClass: chosen.id,
          vehicleLabel,
          speedKmh: rawSpeed,
          speedLimitKmh: limit,
          closestPersonM: nearMiss
            ? Number((0.9 + ((seed % 11) * 0.1)).toFixed(1))
            : null,
          dwellSec,
          breach,
        };
      });
    });
}

export function buildVehicleCases(transits: VehicleTransit[]): VehicleCase[] {
  return transits
    .filter((t) => t.breach !== null)
    .map((t): VehicleCase => {
      const type = t.breach!;
      if (type === "Near-miss") {
        return {
          id: `${t.id}:nm`,
          cameraId: t.cameraId,
          zone: t.zone,
          at: t.at,
          title: `Person inside ${t.vehicleLabel} swept path (${t.closestPersonM}m)`,
          type,
          severity: (t.closestPersonM ?? 2) <= 1.4 ? "Critical" : "High",
          vehicleLabel: t.vehicleLabel,
          speedKmh: t.speedKmh,
          speedLimitKmh: t.speedLimitKmh,
          distanceM: t.closestPersonM ?? 1.5,
        };
      }
      if (type === "Zone breach") {
        return {
          id: `${t.id}:zb`,
          cameraId: t.cameraId,
          zone: t.zone,
          at: t.at,
          title: `Restricted zone dwell exceeded by ${t.vehicleLabel} (${t.dwellSec}s)`,
          type,
          severity: t.dwellSec >= 24 ? "High" : "Medium",
          vehicleLabel: t.vehicleLabel,
          dwellSec: t.dwellSec,
        };
      }
      return {
        id: `${t.id}:sp`,
        cameraId: t.cameraId,
        zone: t.zone,
        at: t.at,
        title: `${t.vehicleLabel} speed ${t.speedKmh} km/h (limit ${t.speedLimitKmh} km/h)`,
        type: "Overspeed",
        severity: t.speedKmh >= t.speedLimitKmh + 8 ? "High" : "Medium",
        vehicleLabel: t.vehicleLabel,
        speedKmh: t.speedKmh,
        speedLimitKmh: t.speedLimitKmh,
      };
    })
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

export function buildBayStates(
  coverage: VehicleCoverage[],
  zoneDetections: ZoneDetections,
): LoadingBayState[] {
  if (realWorkspace) return [];
  const states: LoadingBayState["status"][] = [
    "Loading · Tailgate down",
    "Unloading · Occupied",
    "Awaiting dispatch",
    "Clear",
  ];
  return coverage
    .filter(
      (c) =>
        c.available &&
        (zoneDetections[c.camera.zone] ?? ["bay-cycle"]).includes("bay-cycle"),
    )
    .map(({ camera }, idx) => {
      const seed = hash(`${camera.siteId}:${camera.id}:bay`);
      const st = states[(seed + idx) % states.length];
      return {
        id: `${camera.id}-bay`,
        bayName: `${camera.name}`,
        zone: camera.zone,
        cameraId: camera.id,
        status: st,
        vehicleLabel:
          st === "Clear"
            ? "—"
            : VEHICLE_NAMES[idx % 2 === 0 ? "tipper" : "forklift"][seed % 3],
        cycleMin: st === "Clear" ? 0 : 12 + (seed % 18),
      };
    });
}

export function buildStockyardStacks(
  coverage: VehicleCoverage[],
  zoneDetections: ZoneDetections,
): StockyardStack[] {
  if (realWorkspace) return [];
  const elements = ["Wall panels", "Precast beams", "Hollowcore slabs", "Bridge columns"];
  return coverage
    .filter(
      (c) =>
        c.available &&
        (zoneDetections[c.camera.zone] ?? ["yard-inventory"]).includes(
          "yard-inventory",
        ),
    )
    .flatMap(({ camera }, camIdx) =>
      elements.slice(0, 2).map((elementType, i) => {
        const seed = hash(`${camera.siteId}:${camera.id}:${elementType}`);
        const stacks = 3 + ((seed + i) % 6);
        return {
          elementType: elements[(camIdx * 2 + i) % elements.length],
          zone: camera.zone,
          cameraId: camera.id,
          stacks,
          totalUnits: stacks * (6 + (seed % 5)),
        };
      }),
    );
}

export function inScope(
  item: { at: string; zone: string; cameraId: string },
  filters: Filters,
) {
  const hours = filters.period === "shift" ? 8 : filters.period === "24h" ? 24 : 168;
  const at = Date.parse(item.at);
  return (
    at <= Date.parse(SNAPSHOT) &&
    at >= Date.parse(SNAPSHOT) - hours * 3600000 &&
    (!filters.zone || item.zone === filters.zone) &&
    (!filters.camera || item.cameraId === filters.camera)
  );
}

export const statusOf = (
  item: VehicleCase,
  decisions: LocalState["decisions"],
): CaseStatus => decisions[item.id]?.at(-1)?.status ?? "New";

export const isOpen = (status: CaseStatus) =>
  status === "New" || status === "Acknowledged";

export function vehicleTrend(transits: VehicleTransit[], period: Filters["period"]) {
  const buckets = period === "shift" ? 8 : period === "24h" ? 12 : 7;
  const stepMs =
    ((period === "shift" ? 8 : period === "24h" ? 24 : 168) * 3600000) / buckets;
  return Array.from({ length: buckets }, (_, idx) => {
    const start = Date.parse(SNAPSHOT) - (buckets - idx) * stepMs;
    const end = start + stepMs;
    const slice = transits.filter((t) => {
      const ts = Date.parse(t.at);
      return ts >= start && (ts < end || (idx === buckets - 1 && ts === end));
    });
    const safe = slice.filter((t) => !t.breach).length;
    const alerts = slice.length - safe;
    return {
      name: new Date(start).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        ...(period === "7d"
          ? ({ day: "2-digit", month: "short" } as const)
          : ({ hour: "2-digit", minute: "2-digit", hour12: false } as const)),
      }),
      safe,
      alerts,
    };
  });
}

export function fleetBreakdown(transits: VehicleTransit[]) {
  return VEHICLE_CLASSES.map((vc) => {
    const rows = transits.filter((t) => t.vehicleClass === vc.id);
    const avgSpeed = rows.length
      ? Math.round(rows.reduce((s, r) => s + r.speedKmh, 0) / rows.length)
      : 0;
    const overspeeds = rows.filter((r) => r.breach === "Overspeed").length;
    const nearMisses = rows.filter((r) => r.breach === "Near-miss").length;
    return {
      id: vc.id,
      label: vc.label,
      transits: rows.length,
      avgSpeed,
      overspeeds,
      nearMisses,
    };
  });
}
