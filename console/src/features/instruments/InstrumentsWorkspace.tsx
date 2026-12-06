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
  Activity,
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  Ban,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  Gauge,
  LayoutGrid,
  List,
  Pause,
  Play,
  QrCode,
  ShieldCheck,
  SlidersHorizontal,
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
  buildReadingCases,
  buildReadings,
  coverageFor,
  defaultSetpoints,
  defaultZoneChannels,
  inScope,
  INSTRUMENT_CAPABILITIES,
  isOpen,
  metersForCoverage,
  readLocalState,
  readingTrend,
  statusOf,
  type CaseStatus,
  type Filters,
  type LocalState,
  type MeterSetpoints,
  type ReadingCase,
  type ZoneChannels,
} from "./data";
import {
  fromReadingSample,
  LiveOpticalScene,
  ReadingProofThumb,
  ReadingProofViewer,
} from "./ReadingProofViewer";
import "../ppe/ppe.css";
import "../vehicles/vehicles.css";
import "../defects/defects.css";
import "./instruments.css";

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

const TABS = inspectionTabs.instruments;

const CHANNEL_COLORS: Record<string, string> = {
  Digital: "var(--accent)",
  Analog: "var(--ok)",
  Roller: "var(--warn)",
  Engraved: "#9b87f5",
  Laser: "#e0685a",
  "QR / Barcode": "#38bdf8",
};

function InstDialog({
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

export function InstrumentsWorkspace() {
  const { siteId = "" } = useParams();
  const { plant } = useConsole();
  const { session, can } = useSession();
  const location = useLocation();
  const cameras = useCameras(siteId);
  const assignments = useAssignments(siteId);
  const definitions = useModelDefinitions();
  const [params, setParams] = useSearchParams();
  const canViewEvidence = can(siteId, "evidence.view");

  const storageKey = `safeact:instruments-dashboard:v1:${siteId}`;
  const [local, setLocal] = useState<LocalState>(() =>
    readLocalState(readJson(storageKey, {})),
  );
  useEffect(() => {
    setLocal(readLocalState(readJson(storageKey, {})));
  }, [storageKey]);

  const [selected, setSelected] = useState<ReadingCase | null>(null);
  const [note, setNote] = useState("");
  const [dialogError, setDialogError] = useState("");

  // Live optical monitor state
  const [liveCamId, setLiveCamId] = useState("");
  const [liveRunning, setLiveRunning] = useState(true);
  const [liveTick, setLiveTick] = useState(0);

  // Alarms gallery filters
  const [proofView, setProofView] = useState<"gallery" | "table">("gallery");
  const [search, setSearch] = useState("");
  const [channelFilter, setChannelFilter] = useState("all");
  const [severity, setSeverity] = useState("all");
  const [status, setStatus] = useState("open");
  const [page, setPage] = useState(0);

  // Setpoints & channels draft
  const [draft, setDraft] = useState<{
    zoneChannels: ZoneChannels;
    setpoints: MeterSetpoints;
  } | null>(null);

  // Cameras & models inline view
  const [selectedCamId, setSelectedCamId] = useState("");
  const [stationPaused, setStationPaused] = useState(false);

  const base = `/site/${siteId}/module/instruments`;
  const rawSlug =
    location.pathname.slice(base.length).replace(/^\/+|\/+$/g, "") || "dashboard";
  const slug =
    rawSlug === "configuration"
      ? "coverage"
      : rawSlug === "overview"
        ? "dashboard"
        : rawSlug === "records"
          ? "incidents"
          : rawSlug;

  const coverage = useMemo(
    () =>
      coverageFor(
        cameras.data ?? [],
        assignments.data ?? [],
        definitions.data ?? [],
      ),
    [cameras.data, assignments.data, definitions.data],
  );
  const assignedCoverage = useMemo(
    () => coverage.filter((c) => c.assigned),
    [coverage],
  );
  const zones = useMemo(
    () =>
      [...new Set(assignedCoverage.map((c) => c.camera.zone))].sort().length
        ? [...new Set(assignedCoverage.map((c) => c.camera.zone))].sort()
        : [...new Set((cameras.data ?? []).map((c) => c.zone))].sort(),
    [assignedCoverage, cameras.data],
  );
  const meters = useMemo(() => metersForCoverage(coverage), [coverage]);

  const zoneChannels = useMemo(
    () => ({ ...defaultZoneChannels(zones), ...local.zoneChannels }),
    [zones, local.zoneChannels],
  );
  const setpoints = useMemo(
    () => ({ ...defaultSetpoints(meters), ...local.setpoints }),
    [meters, local.setpoints],
  );

  const filters: Filters = {
    period: ["shift", "24h", "7d"].includes(params.get("period") ?? "")
      ? (params.get("period") as Filters["period"])
      : "shift",
    zone: params.get("zone") ?? "",
    camera: params.get("camera") ?? "",
  };

  const allReadings = useMemo(
    () => buildReadings(meters, zoneChannels, setpoints),
    [meters, zoneChannels, setpoints],
  );
  const readings = useMemo(
    () => allReadings.filter((r) => inScope(r, filters)),
    [allReadings, filters.period, filters.zone, filters.camera],
  );
  const allCases = useMemo(() => buildReadingCases(allReadings), [allReadings]);
  const cases = useMemo(
    () => allCases.filter((item) => inScope(item, filters)),
    [allCases, filters.period, filters.zone, filters.camera],
  );

  const open = useMemo(
    () => cases.filter((c) => isOpen(statusOf(c, local.decisions))),
    [cases, local.decisions],
  );
  const critical = useMemo(
    () => open.filter((c) => c.severity === "Critical"),
    [open],
  );
  const inBandCount = readings.filter((r) => r.alarmState === "In band").length;
  const inBandPct = readings.length
    ? Math.round((inBandCount / readings.length) * 1000) / 10
    : null;
  const codeAndMarkReads = readings.filter((r) => r.batchLink !== null);

  const trendData = useMemo(
    () => readingTrend(readings, filters.period),
    [readings, filters.period],
  );
  const channelMix = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of readings) {
      counts.set(r.channelKind, (counts.get(r.channelKind) ?? 0) + 1);
    }
    return [...counts.entries()].map(([name, value]) => ({
      name,
      value,
      color: CHANNEL_COLORS[name] ?? "var(--accent)",
    }));
  }, [readings]);

  // Latest sample per meter for the live watchlist
  const latestByMeter = useMemo(() => {
    const map = new Map<string, (typeof readings)[number]>();
    for (const r of readings) {
      if (!map.has(r.meterId)) map.set(r.meterId, r);
    }
    return [...map.values()];
  }, [readings]);

  const visibleAssigned = assignedCoverage.filter(
    (c) =>
      (!filters.zone || c.camera.zone === filters.zone) &&
      (!filters.camera || c.camera.id === filters.camera),
  );
  const readyCameras = visibleAssigned.filter((c) => c.available);

  useEffect(() => {
    if ((slug !== "dashboard" || !liveRunning) && (slug !== "coverage" || stationPaused)) {
      return;
    }
    const timer = window.setInterval(() => setLiveTick((t) => (t + 1) % 600), 2200);
    return () => window.clearInterval(timer);
  }, [slug, liveRunning, stationPaused]);

  const activeLiveCam =
    visibleAssigned.find((c) => c.camera.id === liveCamId) ??
    visibleAssigned[0] ??
    null;
  const cameraReadings = useMemo(
    () =>
      readings.filter(
        (r) => !activeLiveCam || r.cameraId === activeLiveCam.camera.id,
      ),
    [readings, activeLiveCam],
  );
  const stepIndex = cameraReadings.length
    ? Math.floor(liveTick / 2) % Math.min(12, cameraReadings.length)
    : 0;
  const currentReading = cameraReadings[stepIndex] ?? null;
  const liveFeedRows = cameraReadings.slice(0, 8);

  const stationCov =
    visibleAssigned.find((c) => c.camera.id === selectedCamId) ??
    visibleAssigned[0] ??
    null;
  const stationMeterReads = useMemo(
    () =>
      stationCov
        ? latestByMeter.filter((r) => r.cameraId === stationCov.camera.id)
        : [],
    [latestByMeter, stationCov],
  );
  const stationSample = stationMeterReads.length
    ? stationMeterReads[Math.floor(liveTick / 2) % stationMeterReads.length]
    : null;

  const filteredCases = useMemo(
    () =>
      cases.filter(
        (item) =>
          (channelFilter === "all" || item.channelKind === channelFilter) &&
          (severity === "all" || item.severity === severity) &&
          (status === "all" ||
            (status === "open" && isOpen(statusOf(item, local.decisions))) ||
            statusOf(item, local.decisions) === status) &&
          `${item.meterName} ${item.title} ${item.cameraId} ${item.zone}`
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

  const editable = can(siteId, "operations.manage");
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

  const openCase = (item: ReadingCase) => {
    setSelected(item);
    setNote("");
    setDialogError("");
  };

  const openCaseForReading = (readingId: string) => {
    const found = allCases.find((c) => c.id === `${readingId}:alm`);
    if (found) openCase(found);
  };

  const updateCase = (next: CaseStatus) => {
    if (!selected || !editable) return;
    if ((next === "Resolved" || next === "False positive") && !note.trim()) {
      setDialogError("Add a verification note before closing this alarm.");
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
    exportCsv(`safeact-${siteId}-instruments-${filters.period}.csv`, [
      ["SafeAct Instrument Reading Report", plant?.city ?? siteId],
      ["Window", filters.period],
      ["Station", filters.zone || "All"],
      ["Readings in band %", inBandPct ?? "No data"],
      ["Total readings", readings.length],
      ["Open out-of-band alarms", open.length],
      ["Code & marking decodes", codeAndMarkReads.length],
      [],
      ["Alarm ID", "Channel", "Meter", "Time (IST)", "Camera", "Reading", "Setpoint Band", "Confidence %", "Status", "Note"],
      ...filteredCases.map((item) => [
        item.id,
        item.channelKind,
        item.meterName,
        formatIst(item.at),
        `${item.cameraId} · ${cameraNameFor(item.cameraId)}`,
        item.displayValue,
        `${item.minLimit}-${item.maxLimit} ${item.unit}`,
        `${item.confidencePct}%`,
        CASE_STATUS_LABEL[statusOf(item, local.decisions)],
        local.decisions[item.id]?.at(-1)?.note ?? "",
      ]),
    ]);

  return (
    <div className="ppe-workspace">
      <header className="ppe-heading">
        <div>
          <div className="ppe-title-row">
            <h1>Instrument Reading</h1>
          </div>
        </div>
        <div className="ppe-heading-actions">
          <InfoTooltip
            title="Optical Meter, Code & Part-Marking Reader"
            description="Reads 7-segment digital meters, analog dial gauges by needle angle, odometer roller counters, engraved/laser markings, and QR/DataMatrix codes—checking live values against configurable setpoint alarms."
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

      <nav className="ppe-tabs ops-tabs" aria-label="Instrument Reading sections">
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
        <section className="ppe-filters" aria-label="Reading filters">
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
              <option value="">All assigned cameras</option>
              {assignedCoverage
                .filter((c) => !filters.zone || c.camera.zone === filters.zone)
                .map((c) => (
                  <option key={c.camera.id} value={c.camera.id}>
                    {c.camera.id} · {c.camera.name}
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
          Loading instrument cameras and reading models…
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
          1. LIVE & DASHBOARD — Live Optical Monitor + Setpoint Watchlist
         ===================================================================== */}
      {slug === "dashboard" && !loading && !error && (
        <>
          <Panel
            title="Live optical meter &amp; marking monitor"
            hint="Real-time digital OCR, dial angle geometry, roller drums, markings & batch codes"
          >
            {activeLiveCam && currentReading ? (
              <div className="inst-live-split">
                <div className="inst-live-left">
                  <div className="def-live-toolbar">
                    <div className="def-live-station">
                      <select
                        aria-label="Select optical reader camera"
                        value={activeLiveCam.camera.id}
                        onChange={(e) => setLiveCamId(e.target.value)}
                      >
                        {visibleAssigned.map((c) => (
                          <option key={c.camera.id} value={c.camera.id}>
                            {c.camera.id} · {c.camera.name} ({c.camera.zone})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className={`cr-pulse-btn ${liveRunning ? "on" : ""}`}
                        onClick={() => setLiveRunning((r) => !r)}
                      >
                        {liveRunning ? <Pause size={13} /> : <Play size={13} />}
                        <span>{liveRunning ? "Live capture" : "Paused"}</span>
                      </button>
                    </div>

                    <span
                      className={`def-verdict-pill ${
                        currentReading.alarmState === "In band" ? "pass" : "reject"
                      }`}
                    >
                      <Activity size={13} aria-hidden="true" />
                      {currentReading.alarmState === "In band"
                        ? `${currentReading.channelKind} · In band`
                        : `${currentReading.alarmState.toUpperCase()} · ${currentReading.displayValue}`}
                    </span>
                  </div>

                  <LiveOpticalScene
                    item={fromReadingSample(currentReading)}
                    cameraName={activeLiveCam.camera.name}
                    tick={liveTick}
                  />

                  <div className="def-telemetry-row" aria-label="Decoded optical parameters">
                    <div className="def-tel-box">
                      <span>Channel</span>
                      <strong>{currentReading.meterName.split(" ")[0]} · {currentReading.channelKind}</strong>
                    </div>
                    <div className="def-tel-box">
                      <span>Decoded value</span>
                      <strong
                        className={
                          currentReading.alarmState !== "In band" ? "ppe-crit-text" : ""
                        }
                      >
                        {currentReading.displayValue}
                      </strong>
                    </div>
                    <div className="def-tel-box">
                      <span>
                        {currentReading.minLimit !== null
                          ? "Setpoint band"
                          : "Batch record"}
                      </span>
                      <strong>
                        {currentReading.minLimit !== null && currentReading.maxLimit !== null
                          ? `${currentReading.minLimit}–${currentReading.maxLimit} ${currentReading.unit}`
                          : currentReading.batchLink ?? "Linked"}
                      </strong>
                    </div>
                    <div className="def-tel-box">
                      <span>
                        {currentReading.decimalAccPct !== null
                          ? "Decimal score"
                          : currentReading.needleAngleDeg !== null
                            ? "Needle angle"
                            : "Confidence"}
                      </span>
                      <strong>
                        {currentReading.decimalAccPct !== null
                          ? `${currentReading.decimalAccPct}%`
                          : currentReading.needleAngleDeg !== null
                            ? `${currentReading.needleAngleDeg}°`
                            : `${currentReading.confidencePct}%`}
                      </strong>
                    </div>
                  </div>
                </div>

                <aside className="def-feed-panel" aria-label="Live optical reading stream">
                  <div className="def-feed-head">
                    <strong>Recent channel reads</strong>
                    <span>{cameraReadings.length} samples</span>
                  </div>
                  <div className="def-feed-list">
                    {liveFeedRows.map((row) => {
                      const active = row.id === currentReading.id;
                      const isAlarm = row.alarmState !== "In band";
                      return (
                        <button
                          type="button"
                          key={row.id}
                          className={`def-feed-row ${active ? "is-current" : ""}`}
                          onClick={() => isAlarm && openCaseForReading(row.id)}
                        >
                          <div>
                            <strong>
                              {row.meterName} · {row.displayValue}
                            </strong>
                            <small>
                              {row.channelKind} · {formatIst(row.at)}
                              {row.batchLink ? ` · ${row.batchLink}` : ""}
                            </small>
                          </div>
                          <span
                            className={`ppe-status ${isAlarm ? "critical" : "resolved"}`}
                          >
                            {row.alarmState}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </aside>
              </div>
            ) : (
              <div className="ppe-notice" style={{ margin: 16 }}>
                <EyeOff size={18} />
                <span>
                  No cameras are assigned to Instrument Reading for this plant yet.
                </span>
                <Link to={`${base}/coverage`}>Check cameras &amp; models</Link>
              </div>
            )}
          </Panel>

          <div className="ppe-metrics">
            <article className="ppe-metric accent">
              <div>
                <span>Readings in band</span>
                <ShieldCheck />
              </div>
              <strong>{inBandPct === null ? "—" : `${inBandPct}%`}</strong>
              <small>
                {inBandCount} of {readings.length} reads inside setpoint
              </small>
            </article>
            <article className="ppe-metric">
              <div>
                <span>Active meters &amp; channels</span>
                <Gauge />
              </div>
              <strong>{latestByMeter.length}</strong>
              <small>Across {readyCameras.length} online cameras</small>
            </article>
            <article
              className={`ppe-metric ${critical.length ? "critical" : open.length ? "warn" : ""}`}
            >
              <div>
                <span>Open setpoint alarms</span>
                <AlertTriangle />
              </div>
              <strong>{open.length}</strong>
              <small>
                {critical.length
                  ? `${critical.length} critical high alarms`
                  : "Out-of-band readings awaiting check"}
              </small>
            </article>
            <article className="ppe-metric">
              <div>
                <span>Markings &amp; codes linked</span>
                <QrCode />
              </div>
              <strong>{codeAndMarkReads.length}</strong>
              <small>Engraved, laser &amp; DataMatrix decodes</small>
            </article>
          </div>

          <div className="ppe-overview-charts">
            <Panel
              title="Reading stream &amp; out-of-band alarms"
              hint="In-band reads vs. setpoint excursions"
            >
              {readings.length ? (
                <div className="ppe-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={trendData}
                      margin={{ top: 14, right: 14, left: -18, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="instOkGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="var(--ok)" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="var(--ok)" stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="instAlmGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="var(--crit)" stopOpacity={0.45} />
                          <stop offset="95%" stopColor="var(--crit)" stopOpacity={0.05} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="var(--line-soft)" vertical={false} />
                      <XAxis
                        dataKey="name"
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
                          color: "var(--ink)",
                          borderRadius: 6,
                          fontSize: 12,
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Area
                        type="monotone"
                        isAnimationActive={false}
                        dataKey="inBand"
                        name="In band"
                        stroke="var(--ok)"
                        strokeWidth={2}
                        fill="url(#instOkGrad)"
                      />
                      <Area
                        type="monotone"
                        isAnimationActive={false}
                        dataKey="alarms"
                        name="Out-of-band alarm"
                        stroke="var(--crit)"
                        strokeWidth={2}
                        fill="url(#instAlmGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="ppe-empty-compact">No optical readings in scope.</p>
              )}
            </Panel>

            <Panel
              title="Reads by channel type"
              hint="Digital, analog, roller, markings & codes"
            >
              {channelMix.length ? (
                <div className="ppe-distribution">
                  <div className="ppe-donut" aria-hidden="true">
                    <ResponsiveContainer width="100%" height={168}>
                      <PieChart>
                        <Pie
                          data={channelMix}
                          dataKey="value"
                          nameKey="name"
                          innerRadius="58%"
                          outerRadius="90%"
                          isAnimationActive={false}
                          stroke="var(--surface)"
                          strokeWidth={2}
                        >
                          {channelMix.map((entry) => (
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
                      <b>{readings.length}</b>
                      <small>reads</small>
                    </span>
                  </div>
                  <dl className="ppe-outcomes">
                    {channelMix.map((entry) => (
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
                <p className="ppe-empty-compact">No channels active.</p>
              )}
            </Panel>
          </div>

          <Panel
            title="Latest meter readings &amp; batch marking watchlist"
            hint="Click any row to filter or review out-of-band alarms"
          >
            {latestByMeter.length ? (
              <div className="ppe-table-scroll">
                <table className="ppe-table">
                  <thead>
                    <tr>
                      <th>Instrument / Channel</th>
                      <th>Type</th>
                      <th>Latest Reading</th>
                      <th>Setpoint Band / Batch</th>
                      <th>OCR / Angle Confidence</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {latestByMeter.map((r) => (
                      <tr key={r.meterId}>
                        <td>
                          <strong>{r.meterName}</strong>
                          <small>
                            {r.cameraId} · {r.zone}
                          </small>
                        </td>
                        <td>{r.channelKind}</td>
                        <td className="ppe-mono">
                          <strong>{r.displayValue}</strong>
                        </td>
                        <td className="ppe-mono">
                          {r.minLimit !== null && r.maxLimit !== null
                            ? `${r.minLimit}–${r.maxLimit} ${r.unit}`
                            : r.batchLink ?? "Batch linked"}
                        </td>
                        <td className="ppe-mono">
                          {r.confidencePct}%
                          {r.needleAngleDeg !== null ? ` · ${r.needleAngleDeg}°` : ""}
                        </td>
                        <td>
                          <span
                            className={`ppe-status ${
                              r.alarmState === "In band" ? "resolved" : "critical"
                            }`}
                          >
                            {r.alarmState}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="ppe-empty-compact">No active meters in scope.</p>
            )}
          </Panel>
        </>
      )}

      {/* =====================================================================
          2. ALARMS & PROOF
         ===================================================================== */}
      {slug === "incidents" && !loading && !error && (
        <Panel
          title="Out-of-band alarms &amp; reading proof"
          hint={`${filteredCases.length} matching alarms`}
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
                placeholder="Meter, reading value, or camera"
              />
            </label>
            <label>
              Channel
              <select
                value={channelFilter}
                onChange={(e) => {
                  setChannelFilter(e.target.value);
                  setPage(0);
                }}
              >
                <option value="all">All channels</option>
                {["Digital", "Analog", "Roller"].map((c) => (
                  <option key={c}>{c}</option>
                ))}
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
                {["Critical", "High"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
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
                <option value="open">Open alarms</option>
                <option value="all">All statuses</option>
                {(["New", "Acknowledged", "Resolved", "False positive"] as const).map(
                  (s) => (
                    <option key={s} value={s}>
                      {CASE_STATUS_LABEL[s]}
                    </option>
                  ),
                )}
              </select>
            </label>
            <div className="ppe-view-toggle" role="group" aria-label="View layout">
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
                        <ReadingProofThumb
                          item={item}
                          cameraName={cameraNameFor(item.cameraId)}
                        />
                        <span
                          className={`ppe-status ${item.severity.toLowerCase()} ppe-proof-sev`}
                        >
                          {item.alarmState}
                        </span>
                      </div>
                      <div className="ppe-proof-body">
                        <strong>{item.title}</strong>
                        <small>
                          Band {item.minLimit}–{item.maxLimit} {item.unit} · {item.cameraId} ·{" "}
                          {item.zone}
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
                <h3>No matching alarms</h3>
                <p>No out-of-band readings match the selected filters.</p>
              </div>
            )
          ) : (
            <div className="ppe-table-scroll">
              <table className="ppe-table">
                <thead>
                  <tr>
                    <th>Snapshot</th>
                    <th>Meter / Alarm</th>
                    <th>Reading</th>
                    <th>Setpoint Band</th>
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
                          <ReadingProofThumb
                            item={item}
                            cameraName={cameraNameFor(item.cameraId)}
                          />
                        </div>
                      </td>
                      <td>
                        <strong>{item.meterName}</strong>
                        <small>{item.channelKind}</small>
                      </td>
                      <td className="ppe-mono">{item.displayValue}</td>
                      <td className="ppe-mono">
                        {item.minLimit}–{item.maxLimit} {item.unit}
                      </td>
                      <td>
                        {item.cameraId} · {item.zone}
                      </td>
                      <td>
                        <span
                          className={`ppe-status ${statusOf(item, local.decisions).toLowerCase().replace(" ", "-")}`}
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
                          Inspect proof
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="ppe-pagination">
            <span>
              {filteredCases.length ? currentPage * pageSize + 1 : 0}–
              {Math.min((currentPage + 1) * pageSize, filteredCases.length)} of{" "}
              {filteredCases.length}
            </span>
            <div>
              <button
                type="button"
                className="ppe-icon-button"
                aria-label="Previous page"
                disabled={currentPage === 0}
                onClick={() => setPage(currentPage - 1)}
              >
                <ChevronLeft size={16} />
              </button>
              <span>
                Page {currentPage + 1} of {maxPage + 1}
              </span>
              <button
                type="button"
                className="ppe-icon-button"
                aria-label="Next page"
                disabled={currentPage >= maxPage}
                onClick={() => setPage(currentPage + 1)}
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </Panel>
      )}

      {/* =====================================================================
          3. SETPOINTS & CHANNELS — Checklist + Min/Max Alarm Bands
         ===================================================================== */}
      {slug === "zones" && !loading && !error && (
        <Panel
          title="Reading channels &amp; setpoint alarm thresholds"
          hint={
            draft
              ? "Editing — click Save policy when ready"
              : "Enable optical reader channels and adjust min/max setpoint bands per area"
          }
        >
          <div className="ppe-section-intro">
            <div className="title-with-info">
              <h2>Configure channels &amp; alarm bands</h2>
              <InfoTooltip
                title="Channel & Setpoint Configuration"
                description="Select which meters, counters, etched/engraved markings, and barcodes are active per area, and configure min/max alarm thresholds."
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
                      zoneChannels: draft.zoneChannels,
                      setpoints: draft.setpoints,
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
                onClick={() =>
                  setDraft({
                    zoneChannels: structuredClone(zoneChannels),
                    setpoints: structuredClone(setpoints),
                  })
                }
              >
                <SlidersHorizontal size={15} /> Edit channels
              </button>
            )}
          </div>

          <div className={`ppe-zone-cards ${zones.length === 1 ? "inst-zone-cards--single" : ""}`}>
            {zones.map((z) => {
              const active = draft ? (draft.zoneChannels[z] ?? []) : (zoneChannels[z] ?? []);
              const areaMeters = meters.filter(
                (m) => m.zone === z && m.defaultMax > 0 && m.channelKind !== "Engraved" && m.channelKind !== "Laser" && m.channelKind !== "QR / Barcode",
              );

              return (
                <article className="ppe-zone-card" key={z}>
                  <header className="ppe-zone-card-head">
                    <div>
                      <strong>{z}</strong>
                      <small>
                        {assignedCoverage.filter((c) => c.camera.zone === z).length} assigned
                        cameras · {areaMeters.length} numeric setpoints
                      </small>
                    </div>
                  </header>

                  <div className={zones.length === 1 && areaMeters.length > 0 ? "inst-zone-body--split" : ""}>
                    <div className="veh-zone-checklists">
                      {INSTRUMENT_CAPABILITIES.map((cap) => {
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
                                  zoneChannels: {
                                    ...draft.zoneChannels,
                                    [z]: e.target.checked
                                      ? [...(draft.zoneChannels[z] ?? []), cap.id]
                                      : (draft.zoneChannels[z] ?? []).filter(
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

                    {areaMeters.length > 0 && (
                      <div
                        className={zones.length === 1 ? "inst-setpoints-col" : ""}
                        style={
                          zones.length === 1
                            ? undefined
                            : { display: "grid", gap: 8, padding: "0 14px 14px" }
                        }
                      >
                        {zones.length === 1 && (
                          <div className="inst-setpoints-col-head">
                            Numeric setpoint alarm bands
                          </div>
                        )}
                        {areaMeters.map((m) => {
                          const band = (draft ? draft.setpoints[m.id] : setpoints[m.id]) ?? {
                            min: m.defaultMin,
                            max: m.defaultMax,
                          };
                          return (
                            <div className="inst-setpoint-row" key={m.id}>
                              <div>
                                <strong>{m.name}</strong>
                                <small>
                                  {m.cameraId} · {m.channelKind} ({m.unit})
                                </small>
                              </div>
                              <div className="inst-band-inputs">
                                <span>Min</span>
                                {draft ? (
                                  <input
                                    type="number"
                                    step={m.decimals ? 0.5 : 1}
                                    aria-label={`${m.name}: Min setpoint`}
                                    value={band.min}
                                    onChange={(e) =>
                                      setDraft({
                                        ...draft,
                                        setpoints: {
                                          ...draft.setpoints,
                                          [m.id]: {
                                            ...band,
                                            min: Number(e.target.value) || 0,
                                          },
                                        },
                                      })
                                    }
                                  />
                                ) : (
                                  <strong className="ppe-mono">{band.min}</strong>
                                )}
                              </div>
                              <div className="inst-band-inputs">
                                <span>Max</span>
                                {draft ? (
                                  <input
                                    type="number"
                                    step={m.decimals ? 0.5 : 1}
                                    aria-label={`${m.name}: Max setpoint`}
                                    value={band.max}
                                    onChange={(e) =>
                                      setDraft({
                                        ...draft,
                                        setpoints: {
                                          ...draft.setpoints,
                                          [m.id]: {
                                            ...band,
                                            max: Number(e.target.value) || band.min + 1,
                                          },
                                        },
                                      })
                                    }
                                  />
                                ) : (
                                  <strong className="ppe-mono">
                                    {band.max} {m.unit}
                                  </strong>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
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
                    zoneChannels: draft.zoneChannels,
                    setpoints: draft.setpoints,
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
          4. CAMERAS & MODELS — Capabilities Above + Inline Station Viewer
         ===================================================================== */}
      {slug === "coverage" && !loading && !error && (
        <div className="ppe-coverage-stack">
          <div className="ppe-configuration">
            <ModuleView
              moduleId="instruments"
              showHeader={false}
              showAssignedCameras={false}
              showBuiltInModels={false}
            />
          </div>

          <Panel
            title="Assigned Instrument Reading cameras"
            hint={`${readyCameras.length} of ${visibleAssigned.length} operational · select a camera to watch live captures`}
          >
            {visibleAssigned.length ? (
              <div className="inst-cameras-split">
                <div className="ppe-cam-grid" role="list" aria-label="Assigned instrument cameras">
                  {visibleAssigned.map((c) => {
                    const isSelected = stationCov?.camera.id === c.camera.id;
                    return (
                      <button
                        type="button"
                        key={c.camera.id}
                        aria-pressed={isSelected}
                        className={`ppe-cam-card ${isSelected ? "active" : ""}`}
                        onClick={() => setSelectedCamId(c.camera.id)}
                      >
                        <div className="ppe-cam-card-top">
                          <span className="ppe-cam-id">{c.camera.id}</span>
                          <span
                            className={`ppe-status ${c.available ? "resolved" : "acknowledged"}`}
                          >
                            {c.camera.status}
                          </span>
                        </div>
                        <strong>{c.camera.name}</strong>
                        <small>
                          {c.camera.zone} · {c.classes.length}{" "}
                          {c.classes.length === 1 ? "class" : "classes"}
                        </small>
                      </button>
                    );
                  })}
                </div>

                {stationCov && (
                  <aside className="ppe-cam-live" aria-label="Live camera reader stream">
                    <header className="ppe-cam-live-head">
                      <div>
                        <strong>
                          {stationCov.camera.id} · {stationCov.camera.name}
                        </strong>
                        <small>
                          {stationCov.camera.zone} · {stationCov.camera.width}×
                          {stationCov.camera.height} @ {stationCov.camera.fps} fps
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
                        <LiveOpticalScene
                          item={fromReadingSample(stationSample)}
                          cameraName={stationCov.camera.name}
                          tick={liveTick}
                        />
                      ) : (
                        <p className="ppe-muted">No optical channels active on this camera.</p>
                      )}
                    </div>

                    <div className="ppe-cam-meta">
                      <div>
                        <h3>Live optical channels ({stationMeterReads.length})</h3>
                        {stationMeterReads.length ? (
                          <ul className="ppe-cam-det-list">
                            {stationMeterReads.map((r) => (
                              <li
                                key={r.meterId}
                                className={r.alarmState === "In band" ? "tone-ok" : "tone-danger"}
                              >
                                <span>
                                  {r.meterName} · {r.displayValue}
                                </span>
                                <strong className="ppe-mono">{r.confidencePct}%</strong>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="ppe-muted">No active readings on current frame.</p>
                        )}
                      </div>
                      <div>
                        <h3>Enabled OCR &amp; gauge classes ({stationCov.classes.length})</h3>
                        <div className="ppe-cam-classes">
                          {stationCov.classes.map((cls) => (
                            <span key={cls} className="ppe-cam-class-tag">
                              {cls}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </aside>
                )}
              </div>
            ) : (
              <p className="ppe-empty">
                No cameras are assigned to Instrument Reading in this plant yet.
              </p>
            )}
          </Panel>
        </div>
      )}

      {!TABS.some((t) => t.slug === slug) && (
        <section className="ppe-empty">
          <h2>Section not found</h2>
          <Link to={base}>Return to Instrument Reading dashboard</Link>
        </section>
      )}


      {selected && (() => {
        const selectedStatus = statusOf(selected, local.decisions);
        const solved = selectedStatus === "Resolved";
        const notSolved =
          selectedStatus === "New" || selectedStatus === "Acknowledged";
        const falseAlarm = selectedStatus === "False positive";

        return (
          <InstDialog
            title="Out-of-band reading proof &amp; response"
            close={() => setSelected(null)}
          >
            <div className="ppe-dialog-body">
              <div className="ppe-dialog-media">
                <ReadingProofViewer
                  item={selected}
                  cameraName={cameraNameFor(selected.cameraId)}
                />
                <div className="ppe-observation-items">
                  <div>
                    <span>Instrument</span>
                    <b>{selected.meterName}</b>
                  </div>
                  <div>
                    <span>Channel type</span>
                    <b>{selected.channelKind}</b>
                  </div>
                  <div>
                    <span>Measured value</span>
                    <b className="missing">{selected.displayValue}</b>
                  </div>
                  <div>
                    <span>Setpoint band</span>
                    <b>
                      {selected.minLimit}–{selected.maxLimit} {selected.unit}
                    </b>
                  </div>
                </div>
              </div>

              <div className="ppe-dialog-panel">
                <div className="ppe-case-heading">
                  <span className={`ppe-status ${selected.severity.toLowerCase()}`}>
                    {selected.alarmState}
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
                </div>

                <label className="ppe-note-label">
                  Verification note
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={3}
                    placeholder="Record setpoint check, valve/pressure adjustment, or sensor verification."
                  />
                </label>

                {dialogError && (
                  <p className="ppe-error" role="alert">
                    {dialogError}
                  </p>
                )}

                <div className="ppe-decision-box">
                  <span className="ppe-decision-label">Alarm resolution</span>
                  <div className="ppe-dialog-actions" role="group" aria-label="Alarm resolution actions">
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
                      category: "reading",
                    })}`}
                    state={location.state}
                  >
                    Open related clips in Evidence Room <ArrowRight size={14} />
                  </Link>
                )}

                <div className="ppe-history">
                  <h3>Response &amp; audit trail</h3>
                  {(local.decisions[selected.id] ?? []).map((entry, i) => (
                    <div key={i}>
                      <strong>
                        {CASE_STATUS_LABEL[entry.status]} · {entry.actor}
                      </strong>
                      <small>{formatIst(entry.at)} IST</small>
                      <p>{entry.note || "Marked as not solved."}</p>
                    </div>
                  ))}
                  {!local.decisions[selected.id]?.length && (
                    <p>No operator review actions recorded yet.</p>
                  )}
                </div>
              </div>
            </div>
          </InstDialog>
        );
      })()}
    </div>
  );
}
