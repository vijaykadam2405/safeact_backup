import { realWorkspace } from '@/auth/workspace'
import type { Camera, CameraAssignment } from "@/domain/camera";
import type { ModelDefinition } from "@/domain/model";

export type MetrologyCapId =
  | "calibration"
  | "linear"
  | "squareness"
  | "inserts"
  | "verdict";

export type CaseStatus = "New" | "Acknowledged" | "Resolved" | "False positive";
export type ToleranceVerdict = "Pass" | "Near limit" | "Fail";
export type CheckCategory = "Linear" | "Squareness" | "Insert" | "Calibration";

export const METROLOGY_CAPABILITIES: {
  id: MetrologyCapId;
  label: string;
  shortLabel: string;
  hint: string;
}[] = [
  {
    id: "calibration",
    label: "Camera scale calibration (mm/px from ChArUco / target)",
    shortLabel: "Calibration",
    hint: "Prerequisite for all metric measurements",
  },
  {
    id: "linear",
    label: "Linear dimension check (L, W, D against nominal)",
    shortLabel: "Linear check",
    hint: "Length, width, and overall span with Z-distance compensation",
  },
  {
    id: "squareness",
    label: "Squareness & diagonal delta (|D₁ − D₂|)",
    shortLabel: "Squareness",
    hint: "Corner-to-corner squareness on cast panels",
  },
  {
    id: "inserts",
    label: "Insert & cut-out position (datum ΔX / ΔY)",
    shortLabel: "Insert pos.",
    hint: "Lifting sleeve and MEP cut-out coordinates",
  },
  {
    id: "verdict",
    label: "Tolerance verdict (Pass / Near limit / Fail)",
    shortLabel: "Verdict",
    hint: "Evaluates each check against element tolerance bands",
  },
];

export interface ToleranceBand {
  linearMm: number;
  diagonalMm: number;
  insertMm: number;
}

export interface StationCalibration {
  mmPerPx: number;
  refDistanceM: number;
  targetSizeMm: number;
  focalLengthPx: number;
  reprojErrorPx: number;
}

export interface MetrologyStation {
  camera: Camera;
  assigned: boolean;
  calibrated: boolean;
  classes: string[];
  calibration: StationCalibration | null;
  reason: string;
}

export interface MetrologyMeasurement {
  id: string;
  elementCode: string;
  elementType: string;
  cameraId: string;
  zone: string;
  at: string;
  primaryCheck: CheckCategory;
  cameraDistanceM: number;
  mmPerPx: number;
  lengthPx: number;
  widthPx: number;
  lengthMm: number;
  nominalLengthMm: number;
  deltaLengthMm: number;
  widthMm: number;
  nominalWidthMm: number;
  deltaWidthMm: number;
  diag1Mm: number;
  diag2Mm: number;
  diagonalDeltaMm: number;
  insertOffsetMm: number;
  insertDxMm: number;
  insertDyMm: number;
  confidencePct: number;
  verdict: ToleranceVerdict;
  failReasons: string[];
}

export interface MetrologyCase {
  id: string;
  measurementId: string;
  elementCode: string;
  elementType: string;
  cameraId: string;
  zone: string;
  at: string;
  primaryCheck: CheckCategory;
  title: string;
  summary: string;
  cameraDistanceM: number;
  mmPerPx: number;
  lengthPx: number;
  widthPx: number;
  lengthMm: number;
  nominalLengthMm: number;
  widthMm: number;
  nominalWidthMm: number;
  diag1Mm: number;
  diag2Mm: number;
  diagonalDeltaMm: number;
  insertOffsetMm: number;
  insertDxMm: number;
  insertDyMm: number;
  toleranceLinearMm: number;
  toleranceDiagonalMm: number;
  toleranceInsertMm: number;
  severity: "Critical" | "High" | "Medium";
  verdict: ToleranceVerdict;
}

export interface Decision {
  status: CaseStatus;
  note: string;
  actor: string;
  at: string;
}

export type ZoneCapabilities = Record<string, MetrologyCapId[]>;
export type ZoneTolerances = Record<string, ToleranceBand>;

export interface LocalState {
  version: 1;
  zoneCapabilities: ZoneCapabilities;
  tolerances: ZoneTolerances;
  calibrations: Record<string, { mmPerPx: number; refDistanceM: number }>;
  decisions: Record<string, Decision[]>;
}

export interface Filters {
  period: "shift" | "24h" | "7d";
  zone: string;
  camera: string;
}

/**
 * Computes pinhole perspective scale mm/px at working distance `distanceM`,
 * given a calibrated reference `refMmPerPx` at reference plane `refDistanceM`.
 */
export function scaleAtDistanceMmPerPx(
  refMmPerPx: number,
  refDistanceM: number,
  distanceM: number,
): number {
  const safeRef = Math.max(0.5, refDistanceM);
  return Math.max(0.05, Number((refMmPerPx * (distanceM / safeRef)).toFixed(3)));
}

/**
 * Computes pixel span of a physical length at given `mmPerPx`: w_px = W_mm / mmPerPx.
 */
export function apparentPixels(physicalMm: number, mmPerPx: number): number {
  return Math.max(8, Math.round(physicalMm / Math.max(0.05, mmPerPx)));
}

/**
 * Recovers invariant physical dimension W_mm from apparent pixel width & distance-compensated scale.
 */
export function physicalFromPixels(pixels: number, mmPerPx: number): number {
  return Number((pixels * mmPerPx).toFixed(1));
}

const SNAPSHOT = "2026-11-18T14:00:00+05:30";
const PERIOD_HOURS: Record<Filters["period"], number> = { shift: 8, "24h": 24, "7d": 168 };

const hash = (text: string) => {
  let h = [...text].reduce((n, c) => (Math.imul(n, 37) + c.charCodeAt(0)) >>> 0, 29);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  return (h ^ (h >>> 13)) >>> 0;
};

export function defaultZoneCapabilities(zones: string[]): ZoneCapabilities {
  return Object.fromEntries(
    zones.map((z) => [z, METROLOGY_CAPABILITIES.map((c) => c.id)]),
  );
}

export function defaultTolerances(zones: string[]): ZoneTolerances {
  return Object.fromEntries(
    zones.map((z) => [z, { linearMm: 5.0, diagonalMm: 6.0, insertMm: 4.0 }]),
  );
}

export function readLocalState(value: unknown): LocalState {
  const raw = value && typeof value === "object" ? (value as Partial<LocalState>) : {};
  const validIds = new Set<string>(METROLOGY_CAPABILITIES.map((c) => c.id));
  const zoneCapabilities = Object.fromEntries(
    Object.entries(raw.zoneCapabilities ?? {})
      .filter(([, v]) => Array.isArray(v))
      .map(([z, ids]) => [z, ids.filter((id): id is MetrologyCapId => validIds.has(id))]),
  );
  const tolerances = Object.fromEntries(
    Object.entries(raw.tolerances ?? {})
      .filter(([, v]) => v && typeof v === "object")
      .map(([z, v]) => {
        const b = v as Partial<ToleranceBand>;
        return [
          z,
          {
            linearMm: typeof b.linearMm === "number" && b.linearMm >= 1 ? Number(b.linearMm.toFixed(1)) : 5.0,
            diagonalMm: typeof b.diagonalMm === "number" && b.diagonalMm >= 1 ? Number(b.diagonalMm.toFixed(1)) : 6.0,
            insertMm: typeof b.insertMm === "number" && b.insertMm >= 1 ? Number(b.insertMm.toFixed(1)) : 4.0,
          },
        ];
      }),
  );
  const calibrations = Object.fromEntries(
    Object.entries(raw.calibrations ?? {})
      .filter(([, v]) => v && typeof v === "object")
      .map(([id, v]) => {
        const c = v as { mmPerPx?: number; refDistanceM?: number };
        return [
          id,
          {
            mmPerPx: typeof c.mmPerPx === "number" && c.mmPerPx > 0.05 ? Number(c.mmPerPx.toFixed(3)) : 0.42,
            refDistanceM: typeof c.refDistanceM === "number" && c.refDistanceM >= 0.8 ? Number(c.refDistanceM.toFixed(2)) : 3.2,
          },
        ];
      }),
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
  return { version: 1, zoneCapabilities, tolerances, calibrations, decisions };
}

export function coverageFor(
  cameras: Camera[],
  assignments: CameraAssignment[],
  definitions: ModelDefinition[],
  calibrationOverrides: Record<string, { mmPerPx: number; refDistanceM: number }> = {},
): MetrologyStation[] {
  return cameras.map((camera) => {
    const selected = assignments.filter(
      (a) =>
        a.cameraId === camera.id &&
        (!a.moduleId || a.moduleId === "metrology") &&
        a.instanceId.startsWith(`${camera.siteId}:`),
    );
    const hasExplicitAssignment = selected.some((a) =>
      definitions.some(
        (d) =>
          d.moduleIds.includes("metrology") &&
          a.instanceId === `${camera.siteId}:${d.id}`,
      ),
    );
    const override = calibrationOverrides[camera.id];
    const mmPerPx = override?.mmPerPx ?? camera.mmPerPx;
    const hasScale = typeof mmPerPx === "number" && mmPerPx > 0;
    const assigned = hasExplicitAssignment || hasScale;
    const calibrated = assigned && camera.status === "online" && hasScale;

    const classes = [
      ...new Set(
        selected.flatMap((a) => {
          const def = definitions.find(
            (d) => a.instanceId === `${camera.siteId}:${d.id}`,
          );
          return a.enabledClasses.filter((id) =>
            def?.classes.some((c) => c.id === id && c.enabled),
          );
        }),
      ),
    ];

    // Derive realistic camera distance Z_ref and focal length in pixels from sensor geometry
    const refDistanceM =
      override?.refDistanceM ??
      (camera.id === "C-04"
        ? 3.2
        : camera.id === "C-05"
          ? 3.35
          : camera.id === "C-06"
            ? 2.9
            : 3.1);
    const calibration: StationCalibration | null = hasScale
      ? {
          mmPerPx: Number(mmPerPx.toFixed(3)),
          refDistanceM,
          targetSizeMm: 400,
          focalLengthPx: Math.round((refDistanceM * 1000) / mmPerPx),
          reprojErrorPx: 0.14 + (hash(camera.id) % 9) * 0.02,
        }
      : null;

    const reason = !assigned
      ? "Not calibrated or assigned to Metrology"
      : camera.status !== "online"
        ? `Camera ${camera.status}`
        : !hasScale
          ? "Needs camera scale calibration (mm/px)"
          : `Calibrated ${mmPerPx.toFixed(2)} mm/px @ ${refDistanceM.toFixed(2)} m`;

    return { camera, assigned, calibrated, classes, calibration, reason };
  });
}

const ELEMENT_CATALOG = [
  { prefix: "WP", elementType: "Precast Wall Panel", nomL: 2400, nomW: 1200, zOffsetM: -0.18 },
  { prefix: "HC", elementType: "Hollow-Core Slab", nomL: 3000, nomW: 1200, zOffsetM: -0.22 },
  { prefix: "BC", elementType: "Spandrel Beam", nomL: 1800, nomW: 600, zOffsetM: -0.15 },
  { prefix: "BX", elementType: "Test Calibration Box", nomL: 600, nomW: 400, zOffsetM: -0.25 },
];

export function buildMeasurements(
  stations: MetrologyStation[],
  zoneCapabilities: ZoneCapabilities,
  tolerances: ZoneTolerances,
): MetrologyMeasurement[] {
  if (realWorkspace) return [];
  const ready = stations.filter((s) => s.calibrated && s.calibration);
  return ready.flatMap((station) => {
    const calib = station.calibration!;
    const caps = new Set(
      zoneCapabilities[station.camera.zone] ?? METROLOGY_CAPABILITIES.map((c) => c.id),
    );
    if (!caps.has("calibration")) return [];

    const band = tolerances[station.camera.zone] ?? {
      linearMm: 5.0,
      diagonalMm: 6.0,
      insertMm: 4.0,
    };

    return Array.from({ length: 16 }, (_, idx) => {
      const at = new Date(Date.parse(SNAPSHOT) - (idx * 55 + 6) * 60000).toISOString();
      const seed = hash(`${station.camera.id}:${idx}`);
      const tpl = ELEMENT_CATALOG[idx % ELEMENT_CATALOG.length];
      const elementCode = `${tpl.prefix}-${840 + ((seed >>> 2) % 140)}`;

      // Vary working distance Z (e.g. different panel thickness / test box range)
      const zJitterM = (((seed % 11) - 5) * 0.04);
      const cameraDistanceM = Number(
        Math.max(1.4, calib.refDistanceM + tpl.zOffsetM + zJitterM).toFixed(2),
      );
      const effectiveMmPerPx = scaleAtDistanceMmPerPx(
        calib.mmPerPx,
        calib.refDistanceM,
        cameraDistanceM,
      );

      const failLinear = caps.has("linear") && seed % 23 === 0;
      const failSquare = !failLinear && caps.has("squareness") && seed % 31 === 0;
      const failInsert =
        !failLinear && !failSquare && caps.has("inserts") && seed % 29 === 0;

      const deltaLengthMm = caps.has("linear")
        ? Number(
            (failLinear
              ? (seed % 2 === 0 ? 1 : -1) * (band.linearMm + 1.4 + (seed % 9) * 0.35)
              : (((seed >>> 3) % 70) - 35) * 0.1).toFixed(1),
          )
        : 0;
      const deltaWidthMm = caps.has("linear")
        ? Number(((((seed >>> 5) % 60) - 30) * 0.09).toFixed(1))
        : 0;

      const lengthMm = Number((tpl.nomL + deltaLengthMm).toFixed(1));
      const widthMm = Number((tpl.nomW + deltaWidthMm).toFixed(1));
      const baseDiag = Math.hypot(lengthMm, widthMm);
      const diagonalDeltaMm = caps.has("squareness")
        ? Number(
            (failSquare
              ? band.diagonalMm + 1.6 + (seed % 7) * 0.4
              : 0.6 + ((seed >>> 7) % 34) * 0.1).toFixed(1),
          )
        : 0.8;
      const diag1Mm = Number((baseDiag + diagonalDeltaMm * 0.5).toFixed(1));
      const diag2Mm = Number((baseDiag - diagonalDeltaMm * 0.5).toFixed(1));

      const insertDxMm = caps.has("inserts")
        ? Number(
            (failInsert
              ? (seed % 2 === 0 ? 1 : -1) * (band.insertMm + 0.9 + (seed % 5) * 0.3)
              : (((seed >>> 4) % 44) - 22) * 0.1).toFixed(1),
          )
        : 0;
      const insertDyMm = caps.has("inserts")
        ? Number(((((seed >>> 8) % 36) - 18) * 0.1).toFixed(1))
        : 0;
      const insertOffsetMm = Number(Math.hypot(insertDxMm, insertDyMm).toFixed(1));

      const failReasons: string[] = [];
      if (caps.has("linear") && Math.abs(deltaLengthMm) > band.linearMm) {
        failReasons.push(
          `Length ${deltaLengthMm > 0 ? "+" : ""}${deltaLengthMm.toFixed(1)} mm exceeds ±${band.linearMm.toFixed(1)} mm`,
        );
      }
      if (caps.has("linear") && Math.abs(deltaWidthMm) > band.linearMm) {
        failReasons.push(
          `Width ${deltaWidthMm > 0 ? "+" : ""}${deltaWidthMm.toFixed(1)} mm exceeds ±${band.linearMm.toFixed(1)} mm`,
        );
      }
      if (caps.has("squareness") && diagonalDeltaMm > band.diagonalMm) {
        failReasons.push(
          `Diagonal ΔD ${diagonalDeltaMm.toFixed(1)} mm > max ${band.diagonalMm.toFixed(1)} mm`,
        );
      }
      if (caps.has("inserts") && insertOffsetMm > band.insertMm) {
        failReasons.push(
          `Insert offset ${insertOffsetMm.toFixed(1)} mm > ±${band.insertMm.toFixed(1)} mm`,
        );
      }

      const nearLimit =
        failReasons.length === 0 &&
        caps.has("verdict") &&
        (Math.abs(deltaLengthMm) >= band.linearMm * 0.78 ||
          diagonalDeltaMm >= band.diagonalMm * 0.8 ||
          insertOffsetMm >= band.insertMm * 0.8);

      const verdict: ToleranceVerdict =
        failReasons.length > 0 ? "Fail" : nearLimit ? "Near limit" : "Pass";

      const primaryCheck: CheckCategory = failLinear
        ? "Linear"
        : failSquare
          ? "Squareness"
          : failInsert
            ? "Insert"
            : idx % 3 === 0
              ? "Linear"
              : idx % 3 === 1
                ? "Squareness"
                : "Insert";

      return {
        id: `${station.camera.id}:met:${idx}`,
        elementCode,
        elementType: tpl.elementType,
        cameraId: station.camera.id,
        zone: station.camera.zone,
        at,
        primaryCheck,
        cameraDistanceM,
        mmPerPx: effectiveMmPerPx,
        lengthPx: apparentPixels(lengthMm, effectiveMmPerPx),
        widthPx: apparentPixels(widthMm, effectiveMmPerPx),
        lengthMm,
        nominalLengthMm: tpl.nomL,
        deltaLengthMm,
        widthMm,
        nominalWidthMm: tpl.nomW,
        deltaWidthMm,
        diag1Mm,
        diag2Mm,
        diagonalDeltaMm,
        insertOffsetMm,
        insertDxMm,
        insertDyMm,
        confidencePct: 95 + (seed % 4),
        verdict,
        failReasons,
      };
    });
  });
}

export function buildMetrologyCases(
  measurements: MetrologyMeasurement[],
  tolerances: ZoneTolerances,
): MetrologyCase[] {
  return measurements
    .filter((m) => m.verdict === "Fail")
    .map((m) => {
      const band = tolerances[m.zone] ?? {
        linearMm: 5.0,
        diagonalMm: 6.0,
        insertMm: 4.0,
      };
      const maxRatio = Math.max(
        Math.abs(m.deltaLengthMm) / band.linearMm,
        m.diagonalDeltaMm / band.diagonalMm,
        m.insertOffsetMm / band.insertMm,
      );
      return {
        id: `${m.id}:tol`,
        measurementId: m.id,
        elementCode: m.elementCode,
        elementType: m.elementType,
        cameraId: m.cameraId,
        zone: m.zone,
        at: m.at,
        primaryCheck: m.primaryCheck,
        title: `${m.elementCode} · ${m.primaryCheck} out of tolerance`,
        summary: m.failReasons[0] ?? "Dimensional tolerance exceeded",
        cameraDistanceM: m.cameraDistanceM,
        mmPerPx: m.mmPerPx,
        lengthPx: m.lengthPx,
        widthPx: m.widthPx,
        lengthMm: m.lengthMm,
        nominalLengthMm: m.nominalLengthMm,
        widthMm: m.widthMm,
        nominalWidthMm: m.nominalWidthMm,
        diag1Mm: m.diag1Mm,
        diag2Mm: m.diag2Mm,
        diagonalDeltaMm: m.diagonalDeltaMm,
        insertOffsetMm: m.insertOffsetMm,
        insertDxMm: m.insertDxMm,
        insertDyMm: m.insertDyMm,
        toleranceLinearMm: band.linearMm,
        toleranceDiagonalMm: band.diagonalMm,
        toleranceInsertMm: band.insertMm,
        severity: (
          maxRatio >= 1.55 ? "Critical" : maxRatio >= 1.25 ? "High" : "Medium"
        ) as MetrologyCase["severity"],
        verdict: m.verdict,
      };
    })
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

export function inScope(
  item: { at: string; zone: string; cameraId: string },
  filters: Filters,
): boolean {
  const cutoff = Date.parse(SNAPSHOT) - PERIOD_HOURS[filters.period] * 3600000;
  return (
    Date.parse(item.at) >= cutoff &&
    (!filters.zone || item.zone === filters.zone) &&
    (!filters.camera || item.cameraId === filters.camera)
  );
}

export function metrologyTrend(
  measurements: MetrologyMeasurement[],
  period: Filters["period"],
) {
  const buckets = period === "7d" ? 7 : 8;
  const start = Date.parse(SNAPSHOT) - PERIOD_HOURS[period] * 3600000;
  const span = Math.max(1, (PERIOD_HOURS[period] * 3600000) / buckets);
  const rows = Array.from({ length: buckets }, (_, i) => {
    const t = new Date(start + i * span);
    return {
      slot:
        period === "7d"
          ? t.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short" })
          : t.toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", hour12: false }) + ":00",
      pass: 0,
      fail: 0,
    };
  });
  for (const m of measurements) {
    const idx = Math.min(buckets - 1, Math.max(0, Math.floor((Date.parse(m.at) - start) / span)));
    if (m.verdict === "Fail") rows[idx].fail += 1;
    else rows[idx].pass += 1;
  }
  return rows;
}

export function statusOf(
  c: { id: string },
  decisions: Record<string, Decision[]>,
): CaseStatus {
  return decisions[c.id]?.at(-1)?.status ?? "New";
}

export const isOpen = (s: CaseStatus) => s === "New" || s === "Acknowledged";
