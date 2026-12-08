import { realWorkspace } from '@/auth/workspace'
import type { Camera, CameraAssignment } from "@/domain/camera";
import type { ModelDefinition } from "@/domain/model";
import { SHIPPABLE } from "@/registry";

export const SNAPSHOT = "2026-11-18T14:00:00+05:30";

export const DEFECT_CAPABILITIES = [
  { id: "concrete", label: "Concrete surface (Crack · Honeycomb · Bugholes)" },
  { id: "weld", label: "Weld defects (Porosity · Undercut · Spatter · Fusion)" },
  { id: "metal", label: "Metal finish (Burrs · Dents · Scratches · Pits)" },
  { id: "edge", label: "Edge damage & chipping (Arris damage)" },
  { id: "severity", label: "Severity & defect area % calculation" },
  { id: "clean", label: "Clean-surface baseline check" },
  { id: "attribution", label: "Element / panel ID attribution" },
  { id: "pcb", label: "PCB tiny-defect inspection" },
] as const;

export type DefectCapId = (typeof DEFECT_CAPABILITIES)[number]["id"];

export type DefectCategory =
  | "Concrete"
  | "Weld"
  | "Metal"
  | "Edge chipping"
  | "PCB";

export type InspectionVerdict = "Pass" | "Rework" | "Reject";
export type CaseStatus = "New" | "Acknowledged" | "Resolved" | "False positive";

export interface DefectCoverage {
  camera: Camera;
  assigned: boolean;
  available: boolean;
  classes: string[];
  reason: string;
}

export interface InspectedElement {
  id: string;
  elementCode: string;
  material: string;
  cameraId: string;
  station: string;
  at: string;
  category: DefectCategory | "Clean";
  defectClass: string;
  confidencePct: number;
  defectAreaPct: number;
  tilesFlagged: number;
  tilesTotal: number;
  cleanBaselinePct: number;
  verdict: InspectionVerdict;
  severity: "Critical" | "High" | "Medium" | "Pass";
}

export interface DefectCase {
  id: string;
  elementCode: string;
  material: string;
  cameraId: string;
  zone: string;
  at: string;
  category: DefectCategory;
  defectClass: string;
  title: string;
  confidencePct: number;
  defectAreaPct: number;
  tilesFlagged: number;
  tilesTotal: number;
  verdict: Exclude<InspectionVerdict, "Pass">;
  severity: "Critical" | "High" | "Medium";
}

export interface Decision {
  status: CaseStatus;
  note: string;
  actor: string;
  at: string;
}

export type ZoneRules = Record<string, DefectCapId[]>;
export type ZoneAreaLimits = Record<string, number>;
export type ZoneTileSizes = Record<string, number>;

export interface LocalState {
  version: 1;
  zoneRules: ZoneRules;
  areaLimits: ZoneAreaLimits;
  tileSizes: ZoneTileSizes;
  decisions: Record<string, Decision[]>;
}

export interface Filters {
  period: "shift" | "24h" | "7d";
  zone: string;
  camera: string;
}

const hash = (text: string) =>
  [...text].reduce((n, c) => (Math.imul(n, 33) + c.charCodeAt(0)) >>> 0, 17);

export function defaultZoneRules(zones: string[]): ZoneRules {
  return Object.fromEntries(
    zones.map((z) => [z, DEFECT_CAPABILITIES.map((c) => c.id)]),
  );
}

export function defaultAreaLimits(zones: string[]): ZoneAreaLimits {
  return Object.fromEntries(zones.map((z) => [z, 2.0]));
}

export function defaultTileSizes(zones: string[]): ZoneTileSizes {
  return Object.fromEntries(zones.map((z) => [z, 100]));
}

export function readLocalState(value: unknown): LocalState {
  const raw = value && typeof value === "object" ? (value as Partial<LocalState>) : {};
  const validIds = new Set<string>(DEFECT_CAPABILITIES.map((c) => c.id));
  const zoneRules = Object.fromEntries(
    Object.entries(raw.zoneRules ?? {})
      .filter(([, v]) => Array.isArray(v))
      .map(([z, ids]) => [
        z,
        ids.filter((id): id is DefectCapId => validIds.has(id)),
      ]),
  );
  const areaLimits = Object.fromEntries(
    Object.entries(raw.areaLimits ?? {})
      .filter(([, v]) => typeof v === "number" && Number.isFinite(v) && v >= 0.5)
      .map(([z, v]) => [z, Math.round(v * 10) / 10]),
  );
  const tileSizes = Object.fromEntries(
    Object.entries(raw.tileSizes ?? {})
      .filter(([, v]) => typeof v === "number" && Number.isFinite(v) && v >= 25)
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
  return { version: 1, zoneRules, areaLimits, tileSizes, decisions };
}

export function coverageFor(
  cameras: Camera[],
  assignments: CameraAssignment[],
  definitions: ModelDefinition[],
): DefectCoverage[] {
  return cameras.map((camera) => {
    const selected = assignments.filter(
      (a) =>
        a.cameraId === camera.id &&
        (!a.moduleId || a.moduleId === "defects") &&
        a.instanceId.startsWith(`${camera.siteId}:`),
    );
    const usable = selected.filter((a) => {
      const def = definitions.find((d) => a.instanceId === `${camera.siteId}:${d.id}`);
      return (
        def?.moduleIds.includes("defects") &&
        ["deployed", "trained", "exported"].includes(def.status) &&
        SHIPPABLE[def.licence]
      );
    });
    const assigned = selected.some((a) =>
      definitions.some(
        (d) =>
          d.moduleIds.includes("defects") &&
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
      ? "Not assigned to Surface & Weld Defects"
      : camera.status !== "online"
        ? `Camera ${camera.status}`
        : !classes.length
          ? "No active defect classes"
          : "Final inspection station active";
    return { camera, assigned, available, classes, reason };
  });
}

const DEFECT_CATALOG: {
  cap: DefectCapId;
  category: DefectCategory;
  material: string;
  classes: string[];
  prefix: string;
}[] = [
  {
    cap: "concrete",
    category: "Concrete",
    material: "Precast concrete panel",
    classes: ["Crack", "Honeycomb", "Bugholes"],
    prefix: "PC",
  },
  {
    cap: "weld",
    category: "Weld",
    material: "Structural steel weldment",
    classes: ["Porosity", "Undercut", "Spatter", "Incomplete fusion"],
    prefix: "WLD",
  },
  {
    cap: "metal",
    category: "Metal",
    material: "Machined steel plate",
    classes: ["Edge burr", "Surface dent", "Long scratch", "Pits cluster", "Rough patch"],
    prefix: "MTL",
  },
  {
    cap: "edge",
    category: "Edge chipping",
    material: "Demoulded concrete arris",
    classes: ["Edge chipping", "Corner spall"],
    prefix: "EDG",
  },
  {
    cap: "pcb",
    category: "PCB",
    material: "Control board assembly",
    classes: ["Solder bridge", "Missing pad"],
    prefix: "PCB",
  },
];

export function buildInspections(
  coverage: DefectCoverage[],
  zoneRules: ZoneRules,
  areaLimits: ZoneAreaLimits,
): InspectedElement[] {
  if (realWorkspace) return [];
  return coverage
    .filter((c) => c.available)
    .flatMap(({ camera }) => {
      const enabled = new Set(
        zoneRules[camera.zone] ?? DEFECT_CAPABILITIES.map((c) => c.id),
      );
      const limit = areaLimits[camera.zone] ?? 2.0;
      const pool = DEFECT_CATALOG.filter((item) => enabled.has(item.cap));
      const activePool = pool.length ? pool : [DEFECT_CATALOG[0]];

      return Array.from({ length: 7 * 16 }, (_, index) => {
        const at = new Date(
          Date.parse(SNAPSHOT) - (index * 36 + 3) * 60000,
        ).toISOString();
        const seed = hash(`${camera.siteId}:${camera.id}:qc:${index}`);
        const template = activePool[seed % activePool.length];
        const codeNum = 800 + ((seed >>> 2) % 190);
        const attributionOn = enabled.has("attribution");
        const elementCode = attributionOn
          ? `${template.prefix}-${codeNum}`
          : `${camera.id}-ITEM-${index + 1}`;
        const tilesTotal = 180;

        // ~84% pass clean, ~16% surface/weld defect
        const hasDefect = (seed >>> 5) % 6 === 0 && pool.length > 0;
        if (!hasDefect) {
          const cleanPct = 96 + (seed % 4);
          return {
            id: `${camera.siteId}:${camera.id}:qc:${index}`,
            elementCode,
            material: template.material,
            cameraId: camera.id,
            station: camera.zone,
            at,
            category: "Clean",
            defectClass: "Clean surface",
            confidencePct: cleanPct,
            defectAreaPct: 0,
            tilesFlagged: 0,
            tilesTotal,
            cleanBaselinePct: cleanPct,
            verdict: "Pass",
            severity: "Pass",
          };
        }

        const defectClass =
          template.classes[(seed >>> 8) % template.classes.length];
        const structuralCritical =
          defectClass === "Crack" || defectClass === "Incomplete fusion";
        const extentOn = enabled.has("severity");
        const rawAreaPct = structuralCritical
          ? Number((limit + 1.2 + ((seed >>> 10) % 25) * 0.1).toFixed(1))
          : Number((0.8 + ((seed >>> 10) % 34) * 0.1).toFixed(1));
        const defectAreaPct = extentOn ? rawAreaPct : 1.0;
        const tilesFlagged = Math.max(2, Math.round((defectAreaPct / 100) * tilesTotal));
        const cleanBaselinePct = Math.max(0, Number((100 - defectAreaPct).toFixed(1)));
        const critical = structuralCritical || defectAreaPct >= limit + 1.8;
        const high = !critical && defectAreaPct >= limit;
        const verdict: InspectionVerdict = critical ? "Reject" : "Rework";
        const severity: InspectedElement["severity"] = critical
          ? "Critical"
          : high
            ? "High"
            : "Medium";

        return {
          id: `${camera.siteId}:${camera.id}:qc:${index}`,
          elementCode,
          material: template.material,
          cameraId: camera.id,
          station: camera.zone,
          at,
          category: template.category,
          defectClass,
          confidencePct: 86 + (seed % 12),
          defectAreaPct,
          tilesFlagged,
          tilesTotal,
          cleanBaselinePct,
          verdict,
          severity,
        };
      });
    });
}

export function buildDefectCases(inspections: InspectedElement[]): DefectCase[] {
  return inspections
    .filter((i): i is InspectedElement & { category: DefectCategory; verdict: Exclude<InspectionVerdict, "Pass">; severity: "Critical" | "High" | "Medium" } =>
      i.category !== "Clean" && i.verdict !== "Pass",
    )
    .map((item) => ({
      id: `${item.id}:def`,
      elementCode: item.elementCode,
      material: item.material,
      cameraId: item.cameraId,
      zone: item.station,
      at: item.at,
      category: item.category,
      defectClass: item.defectClass,
      title: `${item.defectClass} on ${item.elementCode} (${item.defectAreaPct}% area)`,
      confidencePct: item.confidencePct,
      defectAreaPct: item.defectAreaPct,
      tilesFlagged: item.tilesFlagged,
      tilesTotal: item.tilesTotal,
      verdict: item.verdict,
      severity: item.severity,
    }))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

export function inScope(
  item: { at: string; station?: string; zone?: string; cameraId: string },
  filters: Filters,
) {
  const hours = filters.period === "shift" ? 8 : filters.period === "24h" ? 24 : 168;
  const at = Date.parse(item.at);
  const zoneVal = item.zone ?? item.station ?? "";
  return (
    at <= Date.parse(SNAPSHOT) &&
    at >= Date.parse(SNAPSHOT) - hours * 3600000 &&
    (!filters.zone || zoneVal === filters.zone) &&
    (!filters.camera || item.cameraId === filters.camera)
  );
}

export const statusOf = (
  item: DefectCase,
  decisions: LocalState["decisions"],
): CaseStatus => decisions[item.id]?.at(-1)?.status ?? "New";

export const isOpen = (status: CaseStatus) =>
  status === "New" || status === "Acknowledged";

export function defectTrend(inspections: InspectedElement[], period: Filters["period"]) {
  const buckets = period === "shift" ? 8 : period === "24h" ? 12 : 7;
  const stepMs =
    ((period === "shift" ? 8 : period === "24h" ? 24 : 168) * 3600000) / buckets;
  return Array.from({ length: buckets }, (_, idx) => {
    const start = Date.parse(SNAPSHOT) - (buckets - idx) * stepMs;
    const end = start + stepMs;
    const slice = inspections.filter((item) => {
      const ts = Date.parse(item.at);
      return ts >= start && (ts < end || (idx === buckets - 1 && ts === end));
    });
    const clean = slice.filter((x) => x.verdict === "Pass").length;
    const defective = slice.length - clean;
    return {
      name: new Date(start).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        ...(period === "7d"
          ? ({ day: "2-digit", month: "short" } as const)
          : ({ hour: "2-digit", minute: "2-digit", hour12: false } as const)),
      }),
      clean,
      defective,
    };
  });
}

export function categorySummary(inspections: InspectedElement[]) {
  return DEFECT_CATALOG.map((cat) => {
    const rows = inspections.filter((x) => x.category === cat.category);
    const avgArea = rows.length
      ? Number((rows.reduce((s, r) => s + r.defectAreaPct, 0) / rows.length).toFixed(1))
      : 0;
    const rejects = rows.filter((r) => r.verdict === "Reject").length;
    return {
      category: cat.category,
      material: cat.material,
      count: rows.length,
      avgArea,
      rejects,
    };
  });
}
