import { notify } from "@/lib/notifications";
import { inspectionTabs } from "@/features/modules/navigationTabs";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Link,
  NavLink,
  useLocation,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowDownToLine,
  ArrowRight,
  Ban,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  Pause,
  Play,
  Ruler,
  ShieldCheck,
  SlidersHorizontal,
  TriangleAlert,
  X,
  XCircle,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useConsole } from "@/state/console";
import { useSession } from "@/auth/SessionProvider";
import { useAssignments, useCameras, useModelDefinitions } from "@/hooks/data";
import { readJson, writeJson } from "@/lib/storage";
import { Panel } from "@/components/primitives";
import { InfoTooltip } from "@/components/InfoTooltip";
import { ModuleView } from "@/features/modules/ModuleView";
import { exportCsv } from "@/features/anpr/export";
import {
  apparentPixels,
  buildMeasurements,
  buildMetrologyCases,
  coverageFor,
  defaultTolerances,
  defaultZoneCapabilities,
  inScope,
  isOpen,
  METROLOGY_CAPABILITIES,
  metrologyTrend,
  physicalFromPixels,
  readLocalState,
  scaleAtDistanceMmPerPx,
  statusOf,
  type CaseStatus,
  type Filters,
  type LocalState,
  type MetrologyCase,
  type ZoneCapabilities,
  type ZoneTolerances,
} from "./data";
import {
  fromMetrologySample,
  LiveMetrologyScene,
  MeasurementProofThumb,
  MeasurementProofViewer,
  type MetrologySceneSpec,
} from "./MeasurementProofViewer";
import "../ppe/ppe.css";
import "../vehicles/vehicles.css";
import "../defects/defects.css";
import "./metrology.css";

const formatIst = (at: string) =>
  new Date(at).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

const CASE_STATUS_LABEL: Record<CaseStatus, string> = {
  New: "New",
  Acknowledged: "Not Solved",
  Resolved: "Solved",
  "False positive": "False Alarm",
};

const TABS = inspectionTabs.metrology;

const CHECK_COLORS: Record<string, string> = {
  Linear: "#44c084",
  Squareness: "#4ab0c7",
  Insert: "#9e86e6",
  Calibration: "#e5a93c",
};

const TAB_SLUGS = new Set<string>(TABS.map((t) => t.slug));

const VERDICT_CLASS = {
  Pass: "resolved",
  "Near limit": "acknowledged",
  Fail: "critical",
} as const;

function MetDialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el && !el.open) el.showModal?.();
  }, []);

  return (
    <dialog
      ref={ref}
      className="ppe-dialog"
      aria-label={title}
      onClose={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="ppe-dialog-head">
        <h2>{title}</h2>
        <button
          type="button"
          className="ppe-icon-button"
          aria-label="Close dialog"
          onClick={close}
        >
          <X size={18} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function MetrologyWorkspace() {
  const { siteId = "", "*": splat = "" } = useParams();
  const { plant } = useConsole();
  const { session, can } = useSession();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const rawSlug = splat.split("/")[0] || "dashboard";
  const unknownSection = Boolean(rawSlug) && !TAB_SLUGS.has(rawSlug);
  const slug = TAB_SLUGS.has(rawSlug) ? rawSlug : "dashboard";
  const base = `/site/${siteId}/module/metrology`;

  const cameras = useCameras(siteId);
  const assignments = useAssignments(siteId);
  const definitions = useModelDefinitions();
  const storageKey = `safeact:metrology-dashboard:v1:${siteId}`;

  const [local, setLocal] = useState<LocalState>(() =>
    readLocalState(readJson(storageKey, null)),
  );
  useEffect(() => {
    setLocal(readLocalState(readJson(storageKey, null)));
  }, [storageKey]);

  const [selected, setSelected] = useState<MetrologyCase | null>(null);
  const [note, setNote] = useState("");
  const [dialogError, setDialogError] = useState("");
  const [proofView, setProofView] = useState<"gallery" | "table">("gallery");
  const [channelFilter, setChannelFilter] = useState("all");
  const [severity, setSeverity] = useState("all");
  const [status, setStatus] = useState("open");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [draft, setDraft] = useState<{
    zoneCapabilities: ZoneCapabilities;
    tolerances: ZoneTolerances;
    calibrations: Record<string, { mmPerPx: number; refDistanceM: number }>;
  } | null>(null);
  const [liveCamId, setLiveCamId] = useState("");
  const [liveRunning, setLiveRunning] = useState(true);
  const [liveTick, setLiveTick] = useState(0);
  const [manualSampleId, setManualSampleId] = useState<string | null>(null);
  const [simMode, setSimMode] = useState<"stream" | "box">("stream");
  const [testDistanceM, setTestDistanceM] = useState(3.2);
  const [selectedCamId, setSelectedCamId] = useState("");
  const [stationPaused, setStationPaused] = useState(false);

  const editable = can(siteId, "operations.manage");
  const canViewEvidence = can(siteId, "evidence.view");

  const stations = useMemo(
    () =>
      coverageFor(
        cameras.data ?? [],
        assignments.data ?? [],
        definitions.data ?? [],
        local.calibrations,
      ),
    [cameras.data, assignments.data, definitions.data, local.calibrations],
  );
  const assignedStations = useMemo(
    () => stations.filter((s) => s.assigned),
    [stations],
  );
  const calibratedStations = useMemo(
    () => assignedStations.filter((s) => s.calibrated && s.calibration),
    [assignedStations],
  );
  const zones = useMemo(
    () =>
      [...new Set(assignedStations.map((s) => s.camera.zone))].sort().length
        ? [...new Set(assignedStations.map((s) => s.camera.zone))].sort()
        : [...new Set((cameras.data ?? []).map((c) => c.zone))].sort(),
    [assignedStations, cameras.data],
  );

  const zoneCapabilities = useMemo(
    () => ({ ...defaultZoneCapabilities(zones), ...local.zoneCapabilities }),
    [zones, local.zoneCapabilities],
  );
  const tolerances = useMemo(
    () => ({ ...defaultTolerances(zones), ...local.tolerances }),
    [zones, local.tolerances],
  );

  const filters: Filters = {
    period: ["shift", "24h", "7d"].includes(params.get("period") ?? "")
      ? (params.get("period") as Filters["period"])
      : "shift",
    zone: params.get("zone") ?? "",
    camera: params.get("camera") ?? "",
  };

  const allMeasurements = useMemo(
    () => buildMeasurements(stations, zoneCapabilities, tolerances),
    [stations, zoneCapabilities, tolerances],
  );
  const measurements = useMemo(
    () => allMeasurements.filter((m) => inScope(m, filters)),
    [allMeasurements, filters.period, filters.zone, filters.camera],
  );
  const allCases = useMemo(
    () => buildMetrologyCases(allMeasurements, tolerances),
    [allMeasurements, tolerances],
  );
  const cases = useMemo(
    () => allCases.filter((item) => inScope(item, filters)),
    [allCases, filters.period, filters.zone, filters.camera],
  );

  const open = useMemo(
    () => cases.filter((c) => isOpen(statusOf(c, local.decisions))),
    [cases, local.decisions],
  );

  const passCount = measurements.filter((m) => m.verdict !== "Fail").length;
  const passRatePct = measurements.length
    ? Math.round((passCount / measurements.length) * 1000) / 10
    : null;
  const meanDiagDeltaMm = measurements.length
    ? Math.round(
        (measurements.reduce((acc, m) => acc + m.diagonalDeltaMm, 0) /
          measurements.length) *
          10,
      ) / 10
    : null;

  const trendData = useMemo(
    () => metrologyTrend(measurements, filters.period),
    [measurements, filters.period],
  );
  const checkMix = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of measurements) {
      counts.set(m.primaryCheck, (counts.get(m.primaryCheck) ?? 0) + 1);
    }
    return [...counts.entries()].map(([name, value]) => ({
      name,
      value,
      color: CHECK_COLORS[name] ?? "var(--accent)",
    }));
  }, [measurements]);

  const latestByElement = useMemo(() => measurements.slice(0, 10), [measurements]);

  const visibleStations = assignedStations.filter(
    (s) =>
      (!filters.zone || s.camera.zone === filters.zone) &&
      (!filters.camera || s.camera.id === filters.camera),
  );

  useEffect(() => {
    if ((slug !== "dashboard" || !liveRunning || simMode === "box") && (slug !== "coverage" || stationPaused)) {
      return;
    }
    const timer = window.setInterval(() => setLiveTick((t) => (t + 1) % 600), 2200);
    return () => window.clearInterval(timer);
  }, [slug, liveRunning, simMode, stationPaused]);

  const activeLiveStation =
    visibleStations.find((s) => s.camera.id === liveCamId) ??
    visibleStations.find((s) => s.calibrated) ??
    visibleStations[0] ??
    null;

  const cameraMeasurements = useMemo(
    () =>
      measurements.filter(
        (m) => !activeLiveStation || m.cameraId === activeLiveStation.camera.id,
      ),
    [measurements, activeLiveStation],
  );
  const stepIndex = cameraMeasurements.length
    ? Math.floor(liveTick / 2) % Math.min(12, cameraMeasurements.length)
    : 0;
  const currentMeasurement =
    cameraMeasurements.find((m) => m.id === manualSampleId) ??
    cameraMeasurements[stepIndex] ??
    null;

  // Interactive Distance & Pixel-Scale Verification Model (handles moving box / variable Z)
  const simRefCalib = activeLiveStation?.calibration ?? {
    mmPerPx: 0.42,
    refDistanceM: 3.2,
    targetSizeMm: 400,
    focalLengthPx: 7619,
    reprojErrorPx: 0.16,
  };
  const simMmPerPx = scaleAtDistanceMmPerPx(
    simRefCalib.mmPerPx,
    simRefCalib.refDistanceM,
    testDistanceM,
  );
  const boxNomLengthMm = 600;
  const boxNomWidthMm = 400;
  const boxLengthPx = apparentPixels(boxNomLengthMm, simMmPerPx);
  const boxWidthPx = apparentPixels(boxNomWidthMm, simMmPerPx);
  const boxResolvedLengthMm = physicalFromPixels(boxLengthPx, simMmPerPx);
  const boxResolvedWidthMm = physicalFromPixels(boxWidthPx, simMmPerPx);
  const simApparentScale = Math.min(1.35, Math.max(0.45, simRefCalib.refDistanceM / testDistanceM));

  const liveCanvasSpec: MetrologySceneSpec | null = useMemo(() => {
    if (!activeLiveStation) return null;
    if (simMode === "box") {
      return {
        cameraId: activeLiveStation.camera.id,
        zone: activeLiveStation.camera.zone,
        at: new Date("2026-11-18T13:56:00+05:30").toISOString(),
        elementCode: "BX-CAL-600",
        elementType: "Test Calibration Box",
        primaryCheck: "Linear",
        cameraDistanceM: testDistanceM,
        mmPerPx: simMmPerPx,
        lengthPx: boxLengthPx,
        widthPx: boxWidthPx,
        lengthMm: boxResolvedLengthMm,
        nominalLengthMm: boxNomLengthMm,
        widthMm: boxResolvedWidthMm,
        nominalWidthMm: boxNomWidthMm,
        diagonalDeltaMm: 0.4,
        insertOffsetMm: 0.5,
        confidencePct: 98,
        verdict: "Pass",
        apparentScaleFactor: simApparentScale,
      };
    }
    return currentMeasurement ? fromMetrologySample(currentMeasurement) : null;
  }, [
    activeLiveStation,
    simMode,
    currentMeasurement,
    testDistanceM,
    simMmPerPx,
    boxLengthPx,
    boxWidthPx,
    boxResolvedLengthMm,
    boxResolvedWidthMm,
    simApparentScale,
  ]);

  const liveFeedRows = cameraMeasurements.slice(0, 8);

  const stationCov =
    visibleStations.find((s) => s.camera.id === selectedCamId) ??
    visibleStations[0] ??
    null;
  const stationMeasurements = useMemo(
    () =>
      stationCov
        ? measurements.filter((m) => m.cameraId === stationCov.camera.id).slice(0, 8)
        : [],
    [measurements, stationCov],
  );
  const stationSample = stationMeasurements.length
    ? stationMeasurements[Math.floor(liveTick / 2) % stationMeasurements.length]
    : null;

  const filteredCases = useMemo(
    () =>
      cases.filter(
        (item) =>
          (channelFilter === "all" || item.primaryCheck === channelFilter) &&
          (severity === "all" || item.severity === severity) &&
          (status === "all" ||
            (status === "open" && isOpen(statusOf(item, local.decisions))) ||
            statusOf(item, local.decisions) === status) &&
          `${item.elementCode} ${item.elementType} ${item.summary} ${item.cameraId} ${item.zone}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
    [cases, channelFilter, severity, status, search, local.decisions],
  );

  const pageSize = proofView === "gallery" ? 9 : 10;
  const maxPage = Math.max(0, Math.ceil(filteredCases.length / pageSize) - 1);
  const currentPage = Math.min(page, maxPage);
  const pagedCases = filteredCases.slice(
    currentPage * pageSize,
    currentPage * pageSize + pageSize,
  );

  const cameraNameFor = (id: string) =>
    cameras.data?.find((c) => c.id === id)?.name ?? id;

  const loading = cameras.loading || assignments.loading || definitions.loading;
  const error = cameras.error || assignments.error || definitions.error;

  const persist = (next: LocalState) => {
    if (!writeJson(storageKey, next)) {
      notify("error", "Changes could not be saved in this browser. Keep this page open, check browser storage, and retry.");
      return false;
    }
    setLocal(next);
    notify("success", "Changes saved in this browser.");
    return true;
  };

  const setFilter = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    if (name === "zone") next.delete("camera");
    setParams(next, { replace: true, state: location.state });
    setPage(0);
  };

  const openCase = (item: MetrologyCase) => {
    setSelected(item);
    setNote("");
    setDialogError("");
  };

  const updateCase = (next: CaseStatus) => {
    if (!selected || !editable) return;
    if ((next === "Resolved" || next === "False positive") && !note.trim()) {
      setDialogError("Add a measurement verification note before closing.");
      return;
    }
    if (!persist({
      ...local,
      decisions: {
        ...local.decisions,
        [selected.id]: [
          ...(local.decisions[selected.id] ?? []),
          {
            status: next,
            note: note.trim(),
            actor: session!.name,
            at: new Date().toISOString(),
          },
        ],
      },
    })) return;
    setNote("");
    setDialogError("");
  };

  const exportReport = () =>
    exportCsv(`safeact-${siteId}-metrology-${filters.period}.csv`, [
      ["SafeAct Metrology Dimensional Report", plant?.city ?? siteId],
      ["Window", filters.period],
      ["Station", filters.zone || "All"],
      ["Tolerance pass rate %", passRatePct ?? "No data"],
      ["Total inspections", measurements.length],
      ["Open out-of-tolerance cases", open.length],
      ["Mean diagonal delta (mm)", meanDiagDeltaMm ?? "No data"],
      [],
      [
        "Element",
        "Type",
        "Time (IST)",
        "Camera",
        "Distance Z (m)",
        "Scale (mm/px)",
        "Length (mm)",
        "Width (mm)",
        "Diag Delta (mm)",
        "Insert Offset (mm)",
        "Verdict",
      ],
      ...measurements.map((m) => [
        m.elementCode,
        m.elementType,
        formatIst(m.at),
        `${m.cameraId} · ${cameraNameFor(m.cameraId)}`,
        m.cameraDistanceM.toFixed(2),
        m.mmPerPx.toFixed(3),
        m.lengthMm.toFixed(1),
        m.widthMm.toFixed(1),
        m.diagonalDeltaMm.toFixed(1),
        m.insertOffsetMm.toFixed(1),
        m.verdict,
      ]),
    ]);

  if (unknownSection) {
    return (
      <section className="access-message">
        <h2>Section not found</h2>
        <p>The Metrology section “{rawSlug}” does not exist.</p>
        <Link className="btn" to={`${base}/dashboard`}>
          Return to Metrology overview
        </Link>
      </section>
    );
  }

  return (
    <div className="ppe-workspace">
      <header className="ppe-heading">
        <div>
          <div className="ppe-title-row">
            <h1>Metrology</h1>
          </div>
        </div>
        <div className="ppe-heading-actions">
          <InfoTooltip
            title="Distance-Compensated Optical Metrology"
            description="Computes real-world Length, Width, Diagonal delta (|D1-D2|), and Insert datum position by combining known calibration targets (mm/px) with pinhole camera-to-object distance (Z)."
            align="end"
          />
          <button
            type="button"
            className="btn"
            onClick={exportReport}
            disabled={loading || Boolean(error)}
          >
            <ArrowDownToLine size={15} /> Export CSV
          </button>
        </div>
      </header>

      <nav className="ppe-tabs ops-tabs" aria-label="Metrology sections">
        {TABS.map((tab) => (
          <NavLink
            key={tab.slug}
            to={
              tab.slug === "dashboard"
                ? `${base}${location.search}`
                : `${base}/${tab.slug}${location.search}`
            }
            state={location.state}
            className={slug === tab.slug ? "active" : ""}
            aria-current={slug === tab.slug ? "page" : undefined}
          >
            {tab.label}
            {tab.slug === "incidents" && open.length > 0 && (
              <span className="ppe-tab-badge">{open.length}</span>
            )}
          </NavLink>
        ))}
      </nav>

      {["dashboard", "incidents", "zones", "coverage"].includes(slug) && (
        <section className="ppe-filters" aria-label="Metrology filters">
          <label>
            Window
            <select
              value={filters.period}
              onChange={(e) => setFilter("period", e.target.value)}
            >
              <option value="shift">Current Shift (8h)</option>
              <option value="24h">Last 24 hours</option>
              <option value="7d">Last 7 days</option>
            </select>
          </label>
          <label>
            Work area
            <select
              value={filters.zone}
              onChange={(e) => setFilter("zone", e.target.value)}
            >
              <option value="">All areas</option>
              {zones.map((z) => (
                <option key={z}>{z}</option>
              ))}
            </select>
          </label>
          <label>
            Camera
            <select
              value={filters.camera}
              onChange={(e) => setFilter("camera", e.target.value)}
            >
              <option value="">All calibrated stations</option>
              {assignedStations
                .filter((s) => !filters.zone || s.camera.zone === filters.zone)
                .map((s) => (
                  <option key={s.camera.id} value={s.camera.id}>
                    {s.camera.id} · {s.camera.name}
                  </option>
                ))}
            </select>
          </label>
          {(filters.zone || filters.camera) && (
            <button
              type="button"
              className="ppe-text-button"
              onClick={() => setParams({}, { replace: true, state: location.state })}
            >
              Reset filters
            </button>
          )}
        </section>
      )}

      {loading && (
        <p className="ppe-feedback" role="status">
          Loading calibrated metrology stations…
        </p>
      )}
      {error && (
        <div className="ppe-feedback" role="alert">
          <p>{error}</p>
          <button
            type="button"
            className="btn"
            onClick={() => {
              cameras.reload();
              assignments.reload();
              definitions.reload();
            }}
          >
            Retry
          </button>
        </div>
      )}

      {/* =====================================================================
          1. LIVE & DASHBOARD — Calibrated Metrology + Distance/Pixel Verifier
         ===================================================================== */}
      {slug === "dashboard" && !loading && !error && (
        <>
          <Panel
            title="Live calibrated metrology &amp; distance-compensated frame"
            hint="Pinhole Z-distance + mm/px pixel-to-millimeter geometry across cast elements"
          >
            {activeLiveStation && liveCanvasSpec ? (
              <div className="met-live-split">
                <div className="met-live-left">
                  <div className="def-live-toolbar">
                    <div className="def-live-station">
                      <select
                        aria-label="Live metrology camera"
                        value={activeLiveStation.camera.id}
                        onChange={(e) => {
                          setLiveCamId(e.target.value);
                          setManualSampleId(null);
                        }}
                      >
                        {visibleStations.map((s) => (
                          <option key={s.camera.id} value={s.camera.id}>
                            {s.camera.id} · {s.camera.name} ({s.camera.zone})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className={`cr-pulse-btn ${simMode === "stream" ? "on" : ""}`}
                        onClick={() => setSimMode("stream")}
                      >
                        <span>Station stream</span>
                      </button>
                      <button
                        type="button"
                        className={`cr-pulse-btn ${simMode === "box" ? "on" : ""}`}
                        onClick={() => setSimMode("box")}
                      >
                        <span>Box distance check</span>
                      </button>
                      {simMode === "stream" && (
                        <button
                          type="button"
                          className={`cr-pulse-btn ${liveRunning ? "on" : ""}`}
                          onClick={() => setLiveRunning((r) => !r)}
                        >
                          {liveRunning ? <Pause size={13} /> : <Play size={13} />}
                          <span>{liveRunning ? "Live" : "Paused"}</span>
                        </button>
                      )}
                    </div>

                    <span
                      className={`def-verdict-pill ${
                        liveCanvasSpec.verdict === "Fail"
                          ? "reject"
                          : liveCanvasSpec.verdict === "Near limit"
                            ? "rework"
                            : "pass"
                      }`}
                    >
                      <Ruler size={13} aria-hidden="true" />
                      Z {liveCanvasSpec.cameraDistanceM.toFixed(2)} m ·{" "}
                      {liveCanvasSpec.mmPerPx.toFixed(3)} mm/px
                    </span>
                  </div>

                  <LiveMetrologyScene
                    item={liveCanvasSpec}
                    cameraName={activeLiveStation.camera.name}
                    tick={liveTick}
                  />

                  <div className="def-telemetry-row" aria-label="Calibrated geometry parameters">
                    <div className="def-tel-box">
                      <span>Element / Box</span>
                      <strong>{liveCanvasSpec.elementCode}</strong>
                    </div>
                    <div className="def-tel-box">
                      <span>Distance (Z)</span>
                      <strong>{liveCanvasSpec.cameraDistanceM.toFixed(2)} m</strong>
                    </div>
                    <div className="def-tel-box">
                      <span>Pixels · Scale</span>
                      <strong>
                        {liveCanvasSpec.lengthPx} px · {liveCanvasSpec.mmPerPx.toFixed(3)}
                      </strong>
                    </div>
                    <div className="def-tel-box">
                      <span>Resolved L × W</span>
                      <strong
                        className={
                          liveCanvasSpec.verdict === "Fail" ? "ppe-crit-text" : ""
                        }
                      >
                        {liveCanvasSpec.lengthMm.toFixed(1)} ×{" "}
                        {liveCanvasSpec.widthMm.toFixed(1)} mm
                      </strong>
                    </div>
                  </div>

                  {simMode === "box" && (
                    <div className="met-sim-strip">
                      <div className="met-sim-head">
                        <strong>Distance &amp; Pixel-Scale Verifier (600 × 400 mm Box)</strong>
                        <small>
                          Move the box farther or closer: apparent pixels change, while{" "}
                          <code>W = px × s(Z)</code> keeps true mm invariant
                        </small>
                      </div>
                      <div className="met-sim-controls">
                        <label className="met-sim-slider">
                          <span>
                            Camera-to-Box Distance (Z):{" "}
                            <strong className="ppe-mono">{testDistanceM.toFixed(2)} m</strong>
                          </span>
                          <input
                            type="range"
                            min={1.6}
                            max={5.6}
                            step={0.1}
                            value={testDistanceM}
                            onChange={(e) => setTestDistanceM(Number(e.target.value))}
                          />
                        </label>
                        <div className="met-sim-stat">
                          <span>Measured Box Pixels</span>
                          <strong>{boxLengthPx} × {boxWidthPx} px</strong>
                        </div>
                        <div className="met-sim-stat">
                          <span>Local Scale s(Z)</span>
                          <strong>{simMmPerPx.toFixed(3)} mm/px</strong>
                        </div>
                        <div className="met-sim-stat">
                          <span>True Computed Size</span>
                          <strong>{boxResolvedLengthMm.toFixed(0)} × {boxResolvedWidthMm.toFixed(0)} mm</strong>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <aside className="def-feed-panel" aria-label="Recent dimensional checks">
                  <div className="def-feed-head">
                    <strong>Recent dimensional checks</strong>
                    <span>{measurements.length} elements</span>
                  </div>
                  {liveFeedRows.length ? (
                    <div className="def-feed-list">
                      {liveFeedRows.map((m) => (
                        <button
                          type="button"
                          key={m.id}
                          className={`def-feed-row ${
                            currentMeasurement?.id === m.id && simMode === "stream"
                              ? "is-current"
                              : ""
                          }`}
                          onClick={() => {
                            setSimMode("stream");
                            setManualSampleId(m.id);
                            setLiveRunning(false);
                            if (m.verdict === "Fail") {
                              const c = allCases.find((x) => x.measurementId === m.id);
                              if (c) openCase(c);
                            }
                          }}
                        >
                          <div>
                            <strong>
                              {m.elementCode} · {m.lengthMm.toFixed(0)}×{m.widthMm.toFixed(0)} mm
                            </strong>
                            <small>
                              Z {m.cameraDistanceM.toFixed(2)} m · {m.lengthPx} px · {formatIst(m.at)}
                            </small>
                          </div>
                          <span className={`ppe-status ${VERDICT_CLASS[m.verdict]}`}>
                            {m.verdict}
                          </span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="ppe-empty-compact">No inspections in current scope.</p>
                  )}
                </aside>
              </div>
            ) : (
              <div className="ppe-empty">
                <Ruler size={26} />
                <h3>No calibrated metrology stations in view</h3>
                <p>
                  Calibrate a camera&apos;s mm/px target in Control Room or on the Tolerances
                  &amp; calibration tab before running dimensional checks.
                </p>
              </div>
            )}
          </Panel>

          <div className="ppe-metrics" aria-label="Metrology summary metrics">
            <article className="ppe-metric accent">
              <div>
                <span>Tolerance pass rate</span>
                <ShieldCheck />
              </div>
              <strong>{passRatePct !== null ? `${passRatePct}%` : "No data"}</strong>
              <small>
                {passCount} of {measurements.length} elements within band
              </small>
            </article>

            <article className="ppe-metric">
              <div>
                <span>Calibrated stations</span>
                <Ruler />
              </div>
              <strong>
                {calibratedStations.length}
                <small> / {assignedStations.length}</small>
              </strong>
              <small>Cameras with active mm/px scale</small>
            </article>

            <article className={`ppe-metric ${open.length > 0 ? "warn" : ""}`}>
              <div>
                <span>Open tolerance fails</span>
                <TriangleAlert />
              </div>
              <strong>{open.length}</strong>
              <small>Out-of-tolerance elements awaiting review</small>
            </article>

            <article className="ppe-metric">
              <div>
                <span>Mean diagonal delta</span>
                <SlidersHorizontal />
              </div>
              <strong>{meanDiagDeltaMm !== null ? `${meanDiagDeltaMm} mm` : "—"}</strong>
              <small>Corner-to-corner |D₁ − D₂| average</small>
            </article>
          </div>

          <div className="ppe-overview-charts">
            <Panel
              title="Dimensional checks vs. tolerance fails"
              hint="Passing elements against out-of-band inspections"
            >
              {measurements.length ? (
                <div className="ppe-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={trendData}
                      margin={{ top: 14, right: 14, left: -18, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="metPass" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="var(--ok)" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="var(--ok)" stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="metFail" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="var(--crit)" stopOpacity={0.45} />
                          <stop offset="95%" stopColor="var(--crit)" stopOpacity={0.05} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="var(--line-soft)" vertical={false} />
                      <XAxis
                        dataKey="slot"
                        tick={{ fill: "var(--ink-2)", fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fill: "var(--ink-3)", fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          background: "var(--surface)",
                          border: "1px solid var(--line)",
                          borderRadius: 6,
                          color: "var(--ink)",
                          fontSize: 12,
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Area
                        type="monotone"
                        isAnimationActive={false}
                        dataKey="pass"
                        name="Within tolerance"
                        stroke="var(--ok)"
                        fill="url(#metPass)"
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        isAnimationActive={false}
                        dataKey="fail"
                        name="Out of tolerance"
                        stroke="var(--crit)"
                        fill="url(#metFail)"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="ppe-empty-compact">No dimensional data in this window.</p>
              )}
            </Panel>

            <Panel
              title="Inspections by check type"
              hint="Linear, squareness, insert & calibration checks"
            >
              {checkMix.length ? (
                <div className="ppe-distribution">
                  <div className="ppe-donut" aria-hidden="true">
                    <ResponsiveContainer width="100%" height={168}>
                      <PieChart>
                        <Pie
                          data={checkMix}
                          dataKey="value"
                          nameKey="name"
                          innerRadius="58%"
                          outerRadius="90%"
                          isAnimationActive={false}
                          stroke="var(--surface)"
                          strokeWidth={2}
                        >
                          {checkMix.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            background: "var(--surface)",
                            border: "1px solid var(--line)",
                            color: "var(--ink)",
                            fontSize: 11,
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <span className="ppe-donut-total">
                      <b>{measurements.length}</b>
                      <small>checks</small>
                    </span>
                  </div>
                  <dl className="ppe-outcomes">
                    {checkMix.map((entry) => (
                      <div key={entry.name}>
                        <dt>
                          <i aria-hidden="true" style={{ background: entry.color }} />
                          {entry.name}
                        </dt>
                        <dd>{entry.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ) : (
                <p className="ppe-empty-compact">No active checks.</p>
              )}
            </Panel>
          </div>

          <Panel
            title="Recent precast element & test-box metrology log"
            hint="Shows resolved distance Z, raw pixels, calibrated mm/px, and tolerance verdict"
          >
            {latestByElement.length ? (
              <div className="ppe-table-scroll">
                <table className="ppe-table">
                  <thead>
                    <tr>
                      <th>Element / Station</th>
                      <th>Distance Z · Scale</th>
                      <th>Pixels (L × W)</th>
                      <th>Resolved Size (L × W)</th>
                      <th>Diag ΔD · Insert</th>
                      <th>Verdict</th>
                    </tr>
                  </thead>
                  <tbody>
                    {latestByElement.map((m) => (
                      <tr key={m.id}>
                        <td>
                          <strong>{m.elementCode}</strong>
                          <small>
                            {m.elementType} · {m.cameraId}
                          </small>
                        </td>
                        <td className="ppe-mono">
                          {m.cameraDistanceM.toFixed(2)} m · {m.mmPerPx.toFixed(3)} mm/px
                        </td>
                        <td className="ppe-mono">
                          {m.lengthPx} × {m.widthPx} px
                        </td>
                        <td className="ppe-mono">
                          <strong>
                            {m.lengthMm.toFixed(1)} × {m.widthMm.toFixed(1)} mm
                          </strong>
                        </td>
                        <td className="ppe-mono">
                          ΔD {m.diagonalDeltaMm.toFixed(1)} mm · Pos{" "}
                          {m.insertOffsetMm.toFixed(1)} mm
                        </td>
                        <td>
                          <span className={`ppe-status ${VERDICT_CLASS[m.verdict]}`}>
                            {m.verdict}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="ppe-empty-compact">No element measurements recorded.</p>
            )}
          </Panel>
        </>
      )}

      {/* =====================================================================
          2. TOLERANCE & PROOF
         ===================================================================== */}
      {slug === "incidents" && !loading && !error && (
        <Panel
          title="Out-of-tolerance inspections & proof"
          hint={`${filteredCases.length} matching tolerance exceptions`}
        >
          <div className="ppe-case-filters">
            <label className="ppe-search">
              Search
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                placeholder="Element ID, check, or camera"
              />
            </label>
            <label>
              Check type
              <select
                value={channelFilter}
                onChange={(e) => {
                  setChannelFilter(e.target.value);
                  setPage(0);
                }}
              >
                <option value="all">All checks</option>
                <option value="Linear">Linear</option>
                <option value="Squareness">Squareness</option>
                <option value="Insert">Insert pos.</option>
              </select>
            </label>
            <label>
              Severity
              <select
                value={severity}
                onChange={(e) => {
                  setSeverity(e.target.value);
                  setPage(0);
                }}
              >
                <option value="all">All</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
              </select>
            </label>
            <label>
              Status
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(0);
                }}
              >
                <option value="open">Open fails</option>
                <option value="all">All statuses</option>
                <option value="Resolved">Solved</option>
                <option value="Acknowledged">Not Solved</option>
                <option value="False positive">False Alarm</option>
              </select>
            </label>
            <div className="ppe-view-toggle" role="group" aria-label="View mode">
              <button
                type="button"
                className={proofView === "gallery" ? "active" : ""}
                onClick={() => {
                  setProofView("gallery");
                  setPage(0);
                }}
              >
                <LayoutGrid size={15} /> Gallery
              </button>
              <button
                type="button"
                className={proofView === "table" ? "active" : ""}
                onClick={() => {
                  setProofView("table");
                  setPage(0);
                }}
              >
                <List size={15} /> List
              </button>
            </div>
          </div>

          {proofView === "gallery" ? (
            pagedCases.length ? (
              <div className="ppe-proof-gallery">
                {pagedCases.map((item) => {
                  const st = statusOf(item, local.decisions);
                  return (
                    <article className="ppe-proof-card" key={item.id}>
                      <div className="ppe-proof-media-wrap">
                        <MeasurementProofThumb
                          item={item}
                          cameraName={cameraNameFor(item.cameraId)}
                        />
                        <span
                          className={`ppe-status ${item.severity.toLowerCase()} ppe-proof-sev`}
                        >
                          {item.primaryCheck} fail
                        </span>
                      </div>
                      <div className="ppe-proof-body">
                        <strong>{item.title}</strong>
                        <small>{item.summary}</small>
                        <small>
                          Z {item.cameraDistanceM.toFixed(2)} m · {item.mmPerPx.toFixed(3)}{" "}
                          mm/px · {item.cameraId}
                        </small>
                        <small className="ppe-mono">{formatIst(item.at)} IST</small>
                        <div className="ppe-proof-card-foot">
                          <span className={`ppe-status ${st.toLowerCase().replace(" ", "-")}`}>
                            {CASE_STATUS_LABEL[st]}
                          </span>
                          <button
                            type="button"
                            className="btn ghost"
                            onClick={() => openCase(item)}
                          >
                            Open proof
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="ppe-empty">
                <CheckCheck size={26} />
                <h3>No matching tolerance exceptions</h3>
                <p>All elements in this view meet configured dimensional bands.</p>
              </div>
            )
          ) : (
            <div className="ppe-table-scroll">
              <table className="ppe-table">
                <thead>
                  <tr>
                    <th>Snapshot</th>
                    <th>Element / Check</th>
                    <th>Deviation</th>
                    <th>Distance · Scale</th>
                    <th>Station</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedCases.map((item) => (
                    <tr key={item.id}>
                      <td style={{ width: 108 }}>
                        <div className="ppe-table-thumb">
                          <MeasurementProofThumb
                            item={item}
                            cameraName={cameraNameFor(item.cameraId)}
                          />
                        </div>
                      </td>
                      <td>
                        <strong>{item.elementCode}</strong>
                        <small>{item.primaryCheck} check</small>
                      </td>
                      <td>{item.summary}</td>
                      <td className="ppe-mono">
                        {item.cameraDistanceM.toFixed(2)} m · {item.mmPerPx.toFixed(3)} mm/px
                      </td>
                      <td>
                        {item.cameraId} · {item.zone}
                      </td>
                      <td>
                        <span
                          className={`ppe-status ${statusOf(item, local.decisions)
                            .toLowerCase()
                            .replace(" ", "-")}`}
                        >
                          {CASE_STATUS_LABEL[statusOf(item, local.decisions)]}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn ghost"
                          onClick={() => openCase(item)}
                        >
                          Open proof
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {filteredCases.length > 0 && (
            <footer className="ppe-pagination">
              <span>
                {currentPage * pageSize + 1}–
                {Math.min(filteredCases.length, (currentPage + 1) * pageSize)} of{" "}
                {filteredCases.length}
              </span>
              <div>
                <button
                  type="button"
                  className="btn ghost"
                  disabled={currentPage === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  aria-label="Previous page"
                >
                  <ChevronLeft size={15} />
                </button>
                <span>
                  Page {currentPage + 1} of {maxPage + 1}
                </span>
                <button
                  type="button"
                  className="btn ghost"
                  disabled={currentPage >= maxPage}
                  onClick={() => setPage((p) => Math.min(maxPage, p + 1))}
                  aria-label="Next page"
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            </footer>
          )}
        </Panel>
      )}

      {/* =====================================================================
          3. TOLERANCES & CALIBRATION
         ===================================================================== */}
      {slug === "zones" && !loading && !error && (
        <Panel
          title="Station scale calibration & tolerance bands"
          hint={
            draft
              ? "Editing — click Save policy when ready"
              : "Configure mm/px reference scales, working distance Z, and pass/fail bands"
          }
        >
          <div className="ppe-section-intro">
            <div className="title-with-info">
              <h2>Configure metrology rules &amp; tolerances</h2>
              <InfoTooltip
                title="Calibration & Tolerance Policy"
                description="Camera scale calibration (mm/px + working distance Z_ref) is a prerequisite for linear, squareness, and insert checks."
                align="start"
              />
            </div>
            {draft ? (
              <div className="ppe-zone-intro-actions">
                <button
                  type="button"
                  className="btn"
                  disabled={!editable}
                  onClick={() => {
                    if (!persist({
                      ...local,
                      zoneCapabilities: draft.zoneCapabilities,
                      tolerances: draft.tolerances,
                      calibrations: draft.calibrations,
                    })) return;
                    setDraft(null);
                  }}
                >
                  <Check size={15} /> Save policy
                </button>
                <button
                  type="button"
                  className="ppe-text-button"
                  onClick={() => setDraft(null)}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn"
                disabled={!editable}
                onClick={() => {
                  const baseCalibs: Record<string, { mmPerPx: number; refDistanceM: number }> = {};
                  for (const s of assignedStations) {
                    if (s.calibration) {
                      baseCalibs[s.camera.id] = {
                        mmPerPx: s.calibration.mmPerPx,
                        refDistanceM: s.calibration.refDistanceM,
                      };
                    }
                  }
                  setDraft({
                    zoneCapabilities: structuredClone(zoneCapabilities),
                    tolerances: structuredClone(tolerances),
                    calibrations: baseCalibs,
                  });
                }}
              >
                <SlidersHorizontal size={15} /> Edit calibration &amp; bands
              </button>
            )}
          </div>

          <div
            className={`ppe-zone-cards ${zones.length === 1 ? "met-zone-cards--single" : ""}`}
          >
            {zones.map((z) => {
              const active = draft
                ? (draft.zoneCapabilities[z] ?? [])
                : (zoneCapabilities[z] ?? []);
              const band = (draft ? draft.tolerances[z] : tolerances[z]) ?? {
                linearMm: 5.0,
                diagonalMm: 6.0,
                insertMm: 4.0,
              };
              const areaStations = assignedStations.filter((s) => s.camera.zone === z);

              return (
                <article className="ppe-zone-card" key={z}>
                  <header className="ppe-zone-card-head">
                    <div>
                      <strong>{z}</strong>
                      <small>
                        {areaStations.length} calibrated stations · ±{band.linearMm} mm linear
                        band
                      </small>
                    </div>
                  </header>

                  <div className={zones.length === 1 ? "met-zone-body--split" : ""}>
                    <div className="veh-zone-checklists">
                      {METROLOGY_CAPABILITIES.map((cap) => {
                        const checked = active.includes(cap.id);
                        return draft ? (
                          <label
                            className={`ppe-check-item ${checked ? "is-checked" : ""}`}
                            key={cap.id}
                          >
                            <input
                              type="checkbox"
                              aria-label={`${z}: ${cap.label}`}
                              checked={checked}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  zoneCapabilities: {
                                    ...draft.zoneCapabilities,
                                    [z]: e.target.checked
                                      ? [...(draft.zoneCapabilities[z] ?? []), cap.id]
                                      : (draft.zoneCapabilities[z] ?? []).filter(
                                          (id) => id !== cap.id,
                                        ),
                                  },
                                })
                              }
                            />
                            <span>{cap.label}</span>
                          </label>
                        ) : (
                          <div
                            className={`ppe-check-item ${checked ? "is-checked" : ""}`}
                            key={cap.id}
                          >
                            {checked ? (
                              <Check size={14} className="ppe-check-on" aria-hidden="true" />
                            ) : (
                              <span className="ppe-check-dot" aria-hidden="true" />
                            )}
                            <span>{cap.label}</span>
                            <small>{checked ? "Active" : "Off"}</small>
                          </div>
                        );
                      })}
                    </div>

                    <div
                      className={zones.length === 1 ? "met-tol-col" : ""}
                      style={
                        zones.length === 1
                          ? undefined
                          : { display: "grid", gap: 8, padding: "0 14px 14px" }
                      }
                    >
                      <div className="met-tol-col-head">
                        Tolerance bands &amp; station scales
                      </div>

                      <div className="met-band-row">
                        <div>
                          <strong>Linear dimension (±mm)</strong>
                          <small>Length, width, and span deviation limit</small>
                        </div>
                        <div className="met-band-input">
                          {draft ? (
                            <input
                              type="number"
                              step={0.5}
                              min={1}
                              aria-label={`${z}: Linear tolerance mm`}
                              value={band.linearMm}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  tolerances: {
                                    ...draft.tolerances,
                                    [z]: {
                                      ...band,
                                      linearMm: Math.max(1, Number(e.target.value) || 5),
                                    },
                                  },
                                })
                              }
                            />
                          ) : (
                            <strong className="ppe-mono">±{band.linearMm.toFixed(1)} mm</strong>
                          )}
                        </div>
                      </div>

                      <div className="met-band-row">
                        <div>
                          <strong>Squareness |D₁ − D₂| max</strong>
                          <small>Corner-to-corner diagonal delta cap</small>
                        </div>
                        <div className="met-band-input">
                          {draft ? (
                            <input
                              type="number"
                              step={0.5}
                              min={1}
                              aria-label={`${z}: Diagonal tolerance mm`}
                              value={band.diagonalMm}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  tolerances: {
                                    ...draft.tolerances,
                                    [z]: {
                                      ...band,
                                      diagonalMm: Math.max(1, Number(e.target.value) || 6),
                                    },
                                  },
                                })
                              }
                            />
                          ) : (
                            <strong className="ppe-mono">
                              ≤ {band.diagonalMm.toFixed(1)} mm
                            </strong>
                          )}
                        </div>
                      </div>

                      <div className="met-band-row">
                        <div>
                          <strong>Insert &amp; cut-out datum (±mm)</strong>
                          <small>Radial true-position tolerance vs CAD</small>
                        </div>
                        <div className="met-band-input">
                          {draft ? (
                            <input
                              type="number"
                              step={0.5}
                              min={1}
                              aria-label={`${z}: Insert position tolerance mm`}
                              value={band.insertMm}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  tolerances: {
                                    ...draft.tolerances,
                                    [z]: {
                                      ...band,
                                      insertMm: Math.max(1, Number(e.target.value) || 4),
                                    },
                                  },
                                })
                              }
                            />
                          ) : (
                            <strong className="ppe-mono">±{band.insertMm.toFixed(1)} mm</strong>
                          )}
                        </div>
                      </div>

                      {areaStations.map((st) => {
                        const cVal = draft
                          ? draft.calibrations[st.camera.id] ?? st.calibration
                          : st.calibration;
                        if (!cVal) return null;
                        return (
                          <div className="met-band-row" key={st.camera.id}>
                            <div>
                              <strong>
                                {st.camera.id} · {st.camera.name}
                              </strong>
                              <small>Reference distance Z = {cVal.refDistanceM.toFixed(2)} m</small>
                            </div>
                            <div className="met-band-input">
                              {draft ? (
                                <input
                                  type="number"
                                  step={0.01}
                                  min={0.1}
                                  aria-label={`${st.camera.id}: mm per pixel`}
                                  value={cVal.mmPerPx}
                                  onChange={(e) =>
                                    setDraft({
                                      ...draft,
                                      calibrations: {
                                        ...draft.calibrations,
                                        [st.camera.id]: {
                                          refDistanceM: cVal.refDistanceM,
                                          mmPerPx: Math.max(0.1, Number(e.target.value) || 0.42),
                                        },
                                      },
                                    })
                                  }
                                />
                              ) : (
                                <strong className="ppe-mono">
                                  {cVal.mmPerPx.toFixed(2)} mm/px
                                </strong>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {draft && (
            <div className="ppe-policy-save">
              <button
                type="button"
                className="btn"
                disabled={!editable}
                onClick={() => {
                  if (!persist({
                    ...local,
                    zoneCapabilities: draft.zoneCapabilities,
                    tolerances: draft.tolerances,
                    calibrations: draft.calibrations,
                  })) return;
                  setDraft(null);
                }}
              >
                Save policy
              </button>
              <button
                type="button"
                className="ppe-text-button"
                onClick={() => setDraft(null)}
              >
                Cancel
              </button>
            </div>
          )}
        </Panel>
      )}

      {/* =====================================================================
          4. CAMERAS & MODELS
         ===================================================================== */}
      {slug === "coverage" && !loading && !error && (
        <div className="ppe-coverage-stack">
          <div className="ppe-configuration">
            <ModuleView
              moduleId="metrology"
              showHeader={false}
              showAssignedCameras={false}
              showBuiltInModels={false}
            />
          </div>

          <Panel
            title="Calibrated metrology stations"
            hint={`${calibratedStations.length} of ${visibleStations.length} calibrated · select a station to inspect live pixel-to-mm framing`}
          >
            {visibleStations.length ? (
              <div className="met-cameras-split">
                <div className="ppe-cam-grid" role="list" aria-label="Calibrated cameras">
                  {visibleStations.map((s) => {
                    const isSelected = stationCov?.camera.id === s.camera.id;
                    return (
                      <button
                        type="button"
                        key={s.camera.id}
                        aria-pressed={isSelected}
                        className={`ppe-cam-card ${isSelected ? "active" : ""}`}
                        onClick={() => setSelectedCamId(s.camera.id)}
                      >
                        <div className="ppe-cam-card-top">
                          <span className="ppe-cam-id">{s.camera.id}</span>
                          <span
                            className={`ppe-status ${s.calibrated ? "resolved" : "acknowledged"}`}
                          >
                            {s.calibration ? `${s.calibration.mmPerPx.toFixed(2)} mm/px` : "Uncalibrated"}
                          </span>
                        </div>
                        <strong>{s.camera.name}</strong>
                        <small>
                          {s.camera.zone} · Z_ref{" "}
                          {s.calibration ? `${s.calibration.refDistanceM.toFixed(2)} m` : "—"}
                        </small>
                      </button>
                    );
                  })}
                </div>

                {stationCov && (
                  <aside className="ppe-cam-live" aria-label="Live calibrated station viewer">
                    <header className="ppe-cam-live-head">
                      <div>
                        <strong>
                          {stationCov.camera.id} · {stationCov.camera.name}
                        </strong>
                        <small>
                          {stationCov.camera.zone} · {stationCov.camera.width}×
                          {stationCov.camera.height} @ {stationCov.camera.fps} fps
                          {stationCov.calibration
                            ? ` · f=${stationCov.calibration.focalLengthPx} px`
                            : ""}
                        </small>
                      </div>
                      <div className="ppe-cam-live-actions">
                        <button
                          type="button"
                          className={`cr-pulse-btn ${!stationPaused ? "on" : ""}`}
                          onClick={() => setStationPaused((p) => !p)}
                        >
                          {stationPaused ? <Play size={13} /> : <Pause size={13} />}
                          <span>{stationPaused ? "Paused" : "Live"}</span>
                        </button>
                        <Link
                          className="btn ghost ppe-live-link"
                          to={`/site/${siteId}/live?camera=${encodeURIComponent(stationCov.camera.id)}`}
                          state={location.state}
                        >
                          Control Room <ArrowRight size={13} />
                        </Link>
                      </div>
                    </header>

                    <div className="ppe-cam-stage">
                      {stationSample ? (
                        <LiveMetrologyScene
                          item={fromMetrologySample(stationSample)}
                          cameraName={stationCov.camera.name}
                          tick={liveTick}
                        />
                      ) : (
                        <p className="ppe-muted">
                          Camera calibration (mm/px) required before measurements stream.
                        </p>
                      )}
                    </div>

                    <div className="ppe-cam-meta">
                      <div>
                        <h3>Recent element reads ({stationMeasurements.length})</h3>
                        {stationMeasurements.length ? (
                          <ul className="ppe-cam-det-list">
                            {stationMeasurements.slice(0, 5).map((m) => (
                              <li
                                key={m.id}
                                className={m.verdict === "Fail" ? "tone-danger" : "tone-ok"}
                              >
                                <span>
                                  {m.elementCode} · {m.lengthMm.toFixed(0)}×{m.widthMm.toFixed(0)}{" "}
                                  mm @ {m.cameraDistanceM.toFixed(2)} m
                                </span>
                                <strong className="ppe-mono">{m.verdict}</strong>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="ppe-muted">No reads yet for this station.</p>
                        )}
                      </div>
                      <div>
                        <h3>Calibration parameters</h3>
                        <div className="ppe-cam-classes">
                          {stationCov.calibration ? (
                            <>
                              <span className="ppe-class-chip">
                                {stationCov.calibration.mmPerPx.toFixed(3)} mm/px
                              </span>
                              <span className="ppe-class-chip">
                                Z_ref {stationCov.calibration.refDistanceM.toFixed(2)} m
                              </span>
                              <span className="ppe-class-chip">
                                RMS ±{stationCov.calibration.reprojErrorPx.toFixed(2)} px
                              </span>
                              <span className="ppe-class-chip">ChArUco 400mm</span>
                            </>
                          ) : (
                            <span className="ppe-muted">Target calibration not saved.</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </aside>
                )}
              </div>
            ) : (
              <div className="ppe-empty">
                <Ruler size={26} />
                <h3>No calibrated stations assigned</h3>
                <p>Configure mm/px calibration in Control Room to onboard Metrology cameras.</p>
              </div>
            )}
          </Panel>
        </div>
      )}


      {/* =====================================================================
          TOLERANCE PROOF INSPECTION MODAL
         ===================================================================== */}
      {selected && (() => {
        const selectedStatus = statusOf(selected, local.decisions);
        const solved = selectedStatus === "Resolved";
        const notSolved =
          selectedStatus === "New" || selectedStatus === "Acknowledged";
        const falseAlarm = selectedStatus === "False positive";

        return (
          <MetDialog
            title="Out-of-tolerance proof & engineering check"
            close={() => setSelected(null)}
          >
            <div className="ppe-dialog-body">
              <div className="ppe-dialog-media">
                <MeasurementProofViewer
                  item={selected}
                  cameraName={cameraNameFor(selected.cameraId)}
                />
                <div className="ppe-observation-items">
                  <div>
                    <span>Element</span>
                    <b>{selected.elementCode} · {selected.elementType}</b>
                  </div>
                  <div>
                    <span>Distance Z · Scale</span>
                    <b>
                      {selected.cameraDistanceM.toFixed(2)} m · {selected.mmPerPx.toFixed(3)}{" "}
                      mm/px
                    </b>
                  </div>
                  <div>
                    <span>Measured L × W</span>
                    <b className="missing">
                      {selected.lengthMm.toFixed(1)} × {selected.widthMm.toFixed(1)} mm (
                      {selected.lengthPx}×{selected.widthPx} px)
                    </b>
                  </div>
                  <div>
                    <span>Diagonal ΔD / Insert</span>
                    <b>
                      {selected.diagonalDeltaMm.toFixed(1)} mm /{" "}
                      {selected.insertOffsetMm.toFixed(1)} mm
                    </b>
                  </div>
                </div>
              </div>

              <div className="ppe-dialog-panel">
                <div className="ppe-case-heading">
                  <span className={`ppe-status ${selected.severity.toLowerCase()}`}>
                    {selected.primaryCheck} fail
                  </span>
                  <span
                    className={`ppe-status ${selectedStatus.toLowerCase().replace(" ", "-")}`}
                  >
                    {CASE_STATUS_LABEL[selectedStatus]}
                  </span>
                  <h3>{selected.title}</h3>
                  <p>
                    {selected.zone} · {selected.cameraId} ({cameraNameFor(selected.cameraId)}) ·{" "}
                    {formatIst(selected.at)} IST
                  </p>
                  <p>{selected.summary}</p>
                </div>

                <label className="ppe-note-label">
                  Verification note
                  <textarea
                    rows={3}
                    value={note}
                    onChange={(e) => {
                      setNote(e.target.value);
                      setDialogError("");
                    }}
                    placeholder="Record physical tape check, mould squareness adjustment, or rework."
                  />
                </label>

                {dialogError && (
                  <p className="ppe-error" role="alert">
                    {dialogError}
                  </p>
                )}

                <div className="ppe-decision-box">
                  <span className="ppe-decision-label">Tolerance disposition</span>
                  <div className="ppe-dialog-actions" role="group" aria-label="Tolerance resolution actions">
                    <button
                      type="button"
                      className={`ppe-action-btn ppe-btn-solve ${solved ? "is-active" : ""}`}
                      disabled={!editable || solved}
                      onClick={() => updateCase("Resolved")}
                    >
                      <CheckCircle2 size={15} aria-hidden="true" />
                      <span>{solved ? "Solved" : "Solve"}</span>
                    </button>
                    <button
                      type="button"
                      className={`ppe-action-btn ppe-btn-unsolved ${notSolved ? "is-active" : ""}`}
                      disabled={!editable || selectedStatus === "Acknowledged"}
                      onClick={() => updateCase("Acknowledged")}
                    >
                      <XCircle size={15} aria-hidden="true" />
                      <span>Not Solved</span>
                    </button>
                    <button
                      type="button"
                      className={`ppe-action-btn ppe-btn-false ${falseAlarm ? "is-active" : ""}`}
                      disabled={!editable || falseAlarm}
                      onClick={() => updateCase("False positive")}
                    >
                      <Ban size={14} aria-hidden="true" />
                      <span>False Alarm</span>
                    </button>
                  </div>
                </div>

                {canViewEvidence && (
                  <Link
                    className="ppe-evidence-link"
                    to={`/site/${siteId}/evidence?${new URLSearchParams({
                      camera: selected.cameraId,
                      category: "measure",
                    })}`}
                    state={location.state}
                  >
                    Open related captures in Evidence Room <ArrowRight size={14} />
                  </Link>
                )}

                <div className="ppe-history">
                  <h3>Engineering &amp; tolerance trail</h3>
                  {(local.decisions[selected.id] ?? []).map((entry, idx) => (
                    <div key={idx}>
                      <strong>
                        {CASE_STATUS_LABEL[entry.status]} · {entry.actor}
                      </strong>
                      <small>{formatIst(entry.at)} IST</small>
                      <p>{entry.note || "Marked as not solved."}</p>
                    </div>
                  ))}
                  {!local.decisions[selected.id]?.length && (
                    <p>No engineering review actions recorded yet.</p>
                  )}
                </div>
              </div>
            </div>
          </MetDialog>
        );
      })()}
    </div>
  );
}
