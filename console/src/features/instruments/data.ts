import { realWorkspace } from '@/auth/workspace'
import type { Camera, CameraAssignment } from "@/domain/camera";
import type { ModelDefinition } from "@/domain/model";
import { SHIPPABLE } from "@/registry";

export const SNAPSHOT = "2026-11-18T14:00:00+05:30";

export const INSTRUMENT_CAPABILITIES = [
  { id: "digital", label: "Digital panel meters (7-seg & LCD + decimal point)" },
  { id: "analog", label: "Analog dial gauges (needle tip & angle geometry)" },
  { id: "roller", label: "Roller & mechanical counters (odometer drums)" },
  { id: "engraved", label: "Engraved & embossed text (raking light OCR)" },
  { id: "laser", label: "Laser-etched marking (date & heat numbers)" },
  { id: "codes", label: "Barcode, QR & DataMatrix (batch record link)" },
  { id: "trend", label: "Reading trend & out-of-band setpoint alarm" },
] as const;

export type InstrumentCapId = (typeof INSTRUMENT_CAPABILITIES)[number]["id"];
export type ChannelKind = "Digital" | "Analog" | "Roller" | "Engraved" | "Laser" | "QR / Barcode";
export type AlarmState = "In band" | "High alarm" | "Low alarm";
export type CaseStatus = "New" | "Acknowledged" | "Resolved" | "False positive";

export interface InstrumentCoverage {
  camera: Camera;
  assigned: boolean;
  available: boolean;
  classes: string[];
  reason: string;
}

export interface InstrumentMeter {
  id: string;
  name: string;
  cameraId: string;
  zone: string;
  channelKind: ChannelKind;
  capId: Exclude<InstrumentCapId, "trend">;
  unit: string;
  defaultMin: number;
  defaultMax: number;
  decimals: number;
}

export interface InstrumentReadingSample {
  id: string;
  meterId: string;
  meterName: string;
  cameraId: string;
  zone: string;
  at: string;
  channelKind: ChannelKind;
  displayValue: string;
  numericValue: number | null;
  unit: string;
  minLimit: number | null;
  maxLimit: number | null;
  confidencePct: number;
  decimalAccPct: number | null;
  needleAngleDeg: number | null;
  batchLink: string | null;
  alarmState: AlarmState;
}

export interface ReadingCase {
  id: string;
  meterId: string;
  meterName: string;
  cameraId: string;
  zone: string;
  at: string;
  channelKind: ChannelKind;
  title: string;
  displayValue: string;
  unit: string;
  minLimit: number;
  maxLimit: number;
  confidencePct: number;
  alarmState: Exclude<AlarmState, "In band">;
  severity: "Critical" | "High" | "Medium";
}

export interface Decision {
  status: CaseStatus;
  note: string;
  actor: string;
  at: string;
}

export type ZoneChannels = Record<string, InstrumentCapId[]>;
export type MeterSetpoints = Record<string, { min: number; max: number }>;

export interface LocalState {
  version: 1;
  zoneChannels: ZoneChannels;
  setpoints: MeterSetpoints;
  decisions: Record<string, Decision[]>;
}

export interface Filters {
  period: "shift" | "24h" | "7d";
  zone: string;
  camera: string;
}

const hash = (text: string) => {
  let h = [...text].reduce(
    (n, c) => (Math.imul(n, 37) + c.charCodeAt(0)) >>> 0,
    23,
  );
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0;
  return (h ^ (h >>> 13)) >>> 0;
};

const METER_TEMPLATES: Omit<InstrumentMeter, "id" | "cameraId" | "zone">[] = [
  {
    name: "Batcher Hydraulic Pressure",
    channelKind: "Analog",
    capId: "analog",
    unit: "bar",
    defaultMin: 5.5,
    defaultMax: 7.0,
    decimals: 2,
  },
  {
    name: "Kiln Curing Temp Panel",
    channelKind: "Digital",
    capId: "digital",
    unit: "°C",
    defaultMin: 185,
    defaultMax: 230,
    decimals: 1,
  },
  {
    name: "Mains Drive Voltage Panel",
    channelKind: "Digital",
    capId: "digital",
    unit: "V",
    defaultMin: 400,
    defaultMax: 430,
    decimals: 1,
  },
  {
    name: "Mixer Water Flow Counter",
    channelKind: "Roller",
    capId: "roller",
    unit: "m³",
    defaultMin: 4800,
    defaultMax: 4950,
    decimals: 1,
  },
  {
    name: "Steel Stamping Raking OCR",
    channelKind: "Engraved",
    capId: "engraved",
    unit: "code",
    defaultMin: 0,
    defaultMax: 100,
    decimals: 0,
  },
  {
    name: "Laser Heat Number Reader",
    channelKind: "Laser",
    capId: "laser",
    unit: "heat",
    defaultMin: 0,
    defaultMax: 100,
    decimals: 0,
  },
  {
    name: "Batch DataMatrix Scanner",
    channelKind: "QR / Barcode",
    capId: "codes",
    unit: "batch",
    defaultMin: 0,
    defaultMax: 100,
    decimals: 0,
  },
];

export function metersForCoverage(coverage: InstrumentCoverage[]): InstrumentMeter[] {
  if (realWorkspace) return [];
  return coverage
    .filter((c) => c.available)
    .flatMap(({ camera }) =>
      METER_TEMPLATES.map((tpl, idx) => ({
        id: `${camera.id}-m${idx + 1}`,
        cameraId: camera.id,
        zone: camera.zone,
        ...tpl,
      })),
    );
}

export function defaultZoneChannels(zones: string[]): ZoneChannels {
  return Object.fromEntries(
    zones.map((z) => [z, INSTRUMENT_CAPABILITIES.map((c) => c.id)]),
  );
}

export function defaultSetpoints(meters: InstrumentMeter[]): MeterSetpoints {
  return Object.fromEntries(
    meters.map((m) => [m.id, { min: m.defaultMin, max: m.defaultMax }]),
  );
}

export function readLocalState(value: unknown): LocalState {
  const raw = value && typeof value === "object" ? (value as Partial<LocalState>) : {};
  const validIds = new Set<string>(INSTRUMENT_CAPABILITIES.map((c) => c.id));
  const zoneChannels = Object.fromEntries(
    Object.entries(raw.zoneChannels ?? {})
      .filter(([, v]) => Array.isArray(v))
      .map(([z, ids]) => [
        z,
        ids.filter((id): id is InstrumentCapId => validIds.has(id)),
      ]),
  );
  const setpoints = Object.fromEntries(
    Object.entries(raw.setpoints ?? {})
      .filter(
        ([, v]) =>
          v &&
          typeof v.min === "number" &&
          typeof v.max === "number" &&
          Number.isFinite(v.min) &&
          Number.isFinite(v.max) &&
          v.max > v.min,
      )
      .map(([k, v]) => [k, { min: v.min, max: v.max }]),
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
  return { version: 1, zoneChannels, setpoints, decisions };
}

export function coverageFor(
  cameras: Camera[],
  assignments: CameraAssignment[],
  definitions: ModelDefinition[],
): InstrumentCoverage[] {
  return cameras.map((camera) => {
    const selected = assignments.filter(
      (a) =>
        a.cameraId === camera.id &&
        (!a.moduleId || a.moduleId === "instruments") &&
        a.instanceId.startsWith(`${camera.siteId}:`),
    );
    const usable = selected.filter((a) => {
      const def = definitions.find((d) => a.instanceId === `${camera.siteId}:${d.id}`);
      return (
        def?.moduleIds.includes("instruments") &&
        ["deployed", "trained", "exported"].includes(def.status) &&
        SHIPPABLE[def.licence]
      );
    });
    const assigned = selected.some((a) =>
      definitions.some(
        (d) =>
          d.moduleIds.includes("instruments") &&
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
      ? "Not assigned to Instrument Reading"
      : camera.status !== "online"
        ? `Camera ${camera.status}`
        : !classes.length
          ? "No active OCR/gauge classes"
          : "Continuous optical telemetry active";
    return { camera, assigned, available, classes, reason };
  });
}

export function buildReadings(
  meters: InstrumentMeter[],
  zoneChannels: ZoneChannels,
  setpoints: MeterSetpoints,
): InstrumentReadingSample[] {
  if (realWorkspace) return [];
  return meters.flatMap((meter) => {
    const enabled = new Set(
      zoneChannels[meter.zone] ?? INSTRUMENT_CAPABILITIES.map((c) => c.id),
    );
    if (!enabled.has(meter.capId)) return [];
    const trendOn = enabled.has("trend");
    const band = setpoints[meter.id] ?? {
      min: meter.defaultMin,
      max: meter.defaultMax,
    };
    const isCodeOrText =
      meter.channelKind === "Engraved" ||
      meter.channelKind === "Laser" ||
      meter.channelKind === "QR / Barcode";

    return Array.from({ length: 7 * 12 }, (_, idx) => {
      const at = new Date(
        Date.parse(SNAPSHOT) - (idx * 42 + 4) * 60000,
      ).toISOString();
      const seed = hash(`${meter.id}:${idx}`);

      if (isCodeOrText) {
        const suffix = 100 + (seed % 899);
        const displayValue =
          meter.channelKind === "QR / Barcode"
            ? `BATCH-2611-${suffix}`
            : meter.channelKind === "Laser"
              ? `HT-1811-A${suffix % 99}`
              : `PN-840-${suffix}`;
        return {
          id: `${meter.id}:${idx}`,
          meterId: meter.id,
          meterName: meter.name,
          cameraId: meter.cameraId,
          zone: meter.zone,
          at,
          channelKind: meter.channelKind,
          displayValue,
          numericValue: null,
          unit: meter.unit,
          minLimit: null,
          maxLimit: null,
          confidencePct: 92 + (seed % 7),
          decimalAccPct: null,
          needleAngleDeg: null,
          batchLink: `REC-${2600 + (seed % 400)}`,
          alarmState: "In band",
        };
      }

      const span = band.max - band.min;
      const outHigh = trendOn && seed % 29 === 0;
      const outLow = !outHigh && trendOn && seed % 37 === 0;
      const hiOffset = Math.max(0.2, span * (0.14 + (seed % 17) * 0.012));
      const loOffset = Math.max(0.2, span * (0.12 + (seed % 13) * 0.011));
      const val = outHigh
        ? band.max + hiOffset
        : outLow
          ? Math.max(0, band.min - loOffset)
          : band.min + ((seed % 88) / 100) * span;
      const rounded = Number(val.toFixed(meter.decimals));
      const alarmState: AlarmState = outHigh
        ? "High alarm"
        : outLow
          ? "Low alarm"
          : "In band";

      return {
        id: `${meter.id}:${idx}`,
        meterId: meter.id,
        meterName: meter.name,
        cameraId: meter.cameraId,
        zone: meter.zone,
        at,
        channelKind: meter.channelKind,
        displayValue:
          meter.channelKind === "Roller"
            ? rounded.toFixed(meter.decimals).padStart(7, "0")
            : `${rounded.toFixed(meter.decimals)} ${meter.unit}`,
        numericValue: rounded,
        unit: meter.unit,
        minLimit: band.min,
        maxLimit: band.max,
        confidencePct: 94 + (seed % 5),
        decimalAccPct: meter.channelKind === "Digital" ? 97 + (seed % 3) : null,
        needleAngleDeg:
          meter.channelKind === "Analog"
            ? Math.round(45 + ((rounded - band.min * 0.5) / Math.max(1, band.max * 1.4)) * 220)
            : null,
        batchLink: null,
        alarmState,
      };
    });
  });
}

export function buildReadingCases(
  readings: InstrumentReadingSample[],
): ReadingCase[] {
  return readings
    .filter(
      (
        r,
      ): r is InstrumentReadingSample & {
        alarmState: Exclude<AlarmState, "In band">;
        minLimit: number;
        maxLimit: number;
      } => r.alarmState !== "In band" && r.minLimit !== null && r.maxLimit !== null,
    )
    .map((r) => ({
      id: `${r.id}:alm`,
      meterId: r.meterId,
      meterName: r.meterName,
      cameraId: r.cameraId,
      zone: r.zone,
      at: r.at,
      channelKind: r.channelKind,
      title: `${r.meterName}: ${r.displayValue} (${r.alarmState})`,
      displayValue: r.displayValue,
      unit: r.unit,
      minLimit: r.minLimit,
      maxLimit: r.maxLimit,
      confidencePct: r.confidencePct,
      alarmState: r.alarmState,
      severity: (
        r.alarmState === "High alarm" &&
        (r.numericValue ?? 0) >= r.maxLimit * 1.15
          ? "Critical"
          : "High"
      ) as ReadingCase["severity"],
    }))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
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
  item: { id: string },
  decisions: LocalState["decisions"],
): CaseStatus => decisions[item.id]?.at(-1)?.status ?? "New";

export const isOpen = (status: CaseStatus) =>
  status === "New" || status === "Acknowledged";

export function readingTrend(
  readings: InstrumentReadingSample[],
  period: Filters["period"],
) {
  const buckets = period === "shift" ? 8 : period === "24h" ? 12 : 7;
  const stepMs =
    ((period === "shift" ? 8 : period === "24h" ? 24 : 168) * 3600000) / buckets;
  return Array.from({ length: buckets }, (_, idx) => {
    const start = Date.parse(SNAPSHOT) - (buckets - idx) * stepMs;
    const end = start + stepMs;
    const slice = readings.filter((r) => {
      const ts = Date.parse(r.at);
      return ts >= start && (ts < end || (idx === buckets - 1 && ts === end));
    });
    const inBand = slice.filter((r) => r.alarmState === "In band").length;
    const alarms = slice.length - inBand;
    return {
      name: new Date(start).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        ...(period === "7d"
          ? ({ day: "2-digit", month: "short" } as const)
          : ({ hour: "2-digit", minute: "2-digit", hour12: false } as const)),
      }),
      inBand,
      alarms,
    };
  });
}
