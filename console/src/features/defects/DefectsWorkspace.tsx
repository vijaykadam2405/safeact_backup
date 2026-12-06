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
  Grid2x2,
  LayoutGrid,
  List,
  Pause,
  Play,
  ScanLine,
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
import { LiveFeedScene } from "@/features/control-room/ControlRoom";
import { buildCameraLivePipeline } from "@/features/control-room/liveDetections";
import { exportCsv } from "@/features/anpr/export";
import {
  buildDefectCases,
  buildInspections,
  categorySummary,
  coverageFor,
  DEFECT_CAPABILITIES,
  defaultAreaLimits,
  defaultTileSizes,
  defaultZoneRules,
  defectTrend,
  inScope,
  isOpen,
  readLocalState,
  statusOf,
  type CaseStatus,
  type DefectCase,
  type Filters,
  type LocalState,
  type ZoneAreaLimits,
  type ZoneRules,
  type ZoneTileSizes,
} from "./data";
import {
  DefectProofThumb,
  DefectProofViewer,
  fromInspected,
  LiveOverheadScene,
} from "./DefectProofViewer";
import "../ppe/ppe.css";
import "../vehicles/vehicles.css";
import "./defects.css";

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

const TABS = inspectionTabs.defects;

const CAT_COLORS: Record<string, string> = {
  Concrete: "var(--warn)",
  Weld: "var(--crit)",
  Metal: "var(--accent)",
  "Edge chipping": "var(--warn)",
  PCB: "var(--ok)",
};

function DefectDialog({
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

export function DefectsWorkspace() {
  const { siteId = "" } = useParams();
  const { plant } = useConsole();
  const { session, can } = useSession();
  const location = useLocation();
  const cameras = useCameras(siteId);
  const assignments = useAssignments(siteId);
  const definitions = useModelDefinitions();
  const [params, setParams] = useSearchParams();
  const canViewEvidence = can(siteId, "evidence.view");

  const storageKey = `safeact:defects-dashboard:v1:${siteId}`;
  const [local, setLocal] = useState<LocalState>(() =>
    readLocalState(readJson(storageKey, {})),
  );
  useEffect(() => {
    setLocal(readLocalState(readJson(storageKey, {})));
  }, [storageKey]);

  const [selected, setSelected] = useState<DefectCase | null>(null);
  const [note, setNote] = useState("");
  const [dialogError, setDialogError] = useState("");

  // Live final inspection line controls
  const [liveStationId, setLiveStationId] = useState("");
  const [lineRunning, setLineRunning] = useState(true);
  const [scanTick, setScanTick] = useState(0);

  // Proof gallery filters
  const [proofView, setProofView] = useState<"gallery" | "table">("gallery");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [severity, setSeverity] = useState("all");
  const [status, setStatus] = useState("open");
  const [page, setPage] = useState(0);

  // Rules checklist draft
  const [draft, setDraft] = useState<{
    zoneRules: ZoneRules;
    areaLimits: ZoneAreaLimits;
    tileSizes: ZoneTileSizes;
  } | null>(null);

  // Stations inline live view
  const [selectedCamId, setSelectedCamId] = useState("");
  const [stationPaused, setStationPaused] = useState(false);

  const base = `/site/${siteId}/module/defects`;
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

  const zoneRules = useMemo(
    () => ({ ...defaultZoneRules(zones), ...local.zoneRules }),
    [zones, local.zoneRules],
  );
  const areaLimits = useMemo(
    () => ({ ...defaultAreaLimits(zones), ...local.areaLimits }),
    [zones, local.areaLimits],
  );
  const tileSizes = useMemo(
    () => ({ ...defaultTileSizes(zones), ...local.tileSizes }),
    [zones, local.tileSizes],
  );

  const filters: Filters = {
    period: ["shift", "24h", "7d"].includes(params.get("period") ?? "")
      ? (params.get("period") as Filters["period"])
      : "shift",
    zone: params.get("zone") ?? "",
    camera: params.get("camera") ?? "",
  };

  const allInspections = useMemo(
    () => buildInspections(coverage, zoneRules, areaLimits),
    [coverage, zoneRules, areaLimits],
  );
  const inspections = useMemo(
    () => allInspections.filter((i) => inScope(i, filters)),
    [allInspections, filters.period, filters.zone, filters.camera],
  );
  const allCases = useMemo(() => buildDefectCases(allInspections), [allInspections]);
  const cases = useMemo(
    () => allCases.filter((item) => inScope(item, filters)),
    [allCases, filters.period, filters.zone, filters.camera],
  );

  const open = useMemo(
    () => cases.filter((c) => isOpen(statusOf(c, local.decisions))),
    [cases, local.decisions],
  );
  const critical = useMemo(
    () => open.filter((c) => c.verdict === "Reject"),
    [open],
  );
  const passCount = inspections.filter((i) => i.verdict === "Pass").length;
  const yieldPct = inspections.length
    ? Math.round((passCount / inspections.length) * 1000) / 10
    : null;
  const defectiveRows = inspections.filter((i) => i.verdict !== "Pass");
  const meanAreaPct = defectiveRows.length
    ? Number(
        (
          defectiveRows.reduce((s, r) => s + r.defectAreaPct, 0) /
          defectiveRows.length
        ).toFixed(1),
      )
    : 0;

  const trendData = useMemo(
    () => defectTrend(inspections, filters.period),
    [inspections, filters.period],
  );
  const catStats = useMemo(() => categorySummary(inspections), [inspections]);
  const categoryPie = useMemo(
    () =>
      catStats
        .filter((c) => c.count > 0)
        .map((c) => ({
          name: c.category,
          value: c.count,
          color: CAT_COLORS[c.category] ?? "var(--accent)",
        })),
    [catStats],
  );

  const visibleAssigned = assignedCoverage.filter(
    (c) =>
      (!filters.zone || c.camera.zone === filters.zone) &&
      (!filters.camera || c.camera.id === filters.camera),
  );
  const readyCameras = visibleAssigned.filter((c) => c.available);

  // Real-time verification tick (advances conveyor items automatically when running)
  useEffect(() => {
    if ((slug !== "dashboard" || !lineRunning) && (slug !== "coverage" || stationPaused)) {
      return;
    }
    const timer = window.setInterval(() => setScanTick((t) => (t + 1) % 600), 2200);
    return () => window.clearInterval(timer);
  }, [slug, lineRunning, stationPaused]);

  const activeLiveCam =
    visibleAssigned.find((c) => c.camera.id === liveStationId) ??
    visibleAssigned[0] ??
    null;
  const stationInspections = useMemo(
    () =>
      inspections.filter(
        (i) => !activeLiveCam || i.cameraId === activeLiveCam.camera.id,
      ),
    [inspections, activeLiveCam],
  );
  const stepIndex = stationInspections.length
    ? Math.floor(scanTick / 2) % Math.min(10, stationInspections.length)
    : 0;
  const currentLiveItem = stationInspections[stepIndex] ?? null;
  const recentStream = stationInspections.slice(0, 8);

  const stationCov =
    visibleAssigned.find((c) => c.camera.id === selectedCamId) ??
    visibleAssigned[0] ??
    null;
  const stationPipeline = useMemo(
    () =>
      stationCov
        ? buildCameraLivePipeline(
            stationCov.camera,
            assignments.data ?? [],
            definitions.data ?? [],
            scanTick,
          )
        : null,
    [stationCov, assignments.data, definitions.data, scanTick],
  );

  const filteredCases = useMemo(
    () =>
      cases.filter(
        (item) =>
          (categoryFilter === "all" || item.category === categoryFilter) &&
          (severity === "all" || item.severity === severity) &&
          (status === "all" ||
            (status === "open" && isOpen(statusOf(item, local.decisions))) ||
            statusOf(item, local.decisions) === status) &&
          `${item.elementCode} ${item.title} ${item.cameraId} ${item.zone} ${item.material}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
    [cases, categoryFilter, severity, status, search, local.decisions],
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

  const openCase = (item: DefectCase) => {
    setSelected(item);
    setNote("");
    setDialogError("");
  };

  const openCaseForInspection = (elemId: string) => {
    const found = allCases.find((c) => c.id === `${elemId}:def`);
    if (found) openCase(found);
  };

  const updateCase = (next: CaseStatus) => {
    if (!selected || !editable) return;
    if ((next === "Resolved" || next === "False positive") && !note.trim()) {
      setDialogError("Add a verification note before closing this defect case.");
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
    exportCsv(`safeact-${siteId}-defects-${filters.period}.csv`, [
      ["SafeAct Surface & Weld Defects Report", plant?.city ?? siteId],
      ["Window", filters.period],
      ["Station", filters.zone || "All"],
      ["First-pass yield %", yieldPct ?? "No data"],
      ["Total elements inspected", inspections.length],
      ["Open defect holds", open.length],
      ["Mean defect area %", meanAreaPct],
      [],
      ["Case ID", "Element", "Material", "Time (IST)", "Camera", "Category", "Defect", "Area %", "Tiles", "Disposition", "Status", "Note"],
      ...filteredCases.map((item) => [
        item.id,
        item.elementCode,
        item.material,
        formatIst(item.at),
        `${item.cameraId} · ${cameraNameFor(item.cameraId)}`,
        item.category,
        item.defectClass,
        `${item.defectAreaPct}%`,
        `${item.tilesFlagged}/${item.tilesTotal}`,
        item.verdict,
        CASE_STATUS_LABEL[statusOf(item, local.decisions)],
        local.decisions[item.id]?.at(-1)?.note ?? "",
      ]),
    ]);

  return (
    <div className="ppe-workspace">
      <header className="ppe-heading">
        <div>
          <div className="ppe-title-row">
            <h1>Surface &amp; Weld Defects</h1>
          </div>
        </div>
        <div className="ppe-heading-actions">
          <InfoTooltip
            title="Real-time Surface & Weld Inspection"
            description="Overhead station cameras tile each finished element (concrete, weldment, metal plate, PCB) as it enters final verification, compute affected surface area %, and automatically log Rework / Reject holds."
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

      <nav className="ppe-tabs ops-tabs" aria-label="Surface & Weld Defects sections">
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
        <section className="ppe-filters" aria-label="Inspection filters">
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
            Inspection bay / zone
            <select
              value={filters.zone}
              onChange={(e) => setFilter("zone", e.target.value)}
            >
              <option value="">All stations</option>
              {zones.map((z) => (
                <option key={z}>{z}</option>
              ))}
            </select>
          </label>
          <label>
            Top camera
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
          Loading inspection stations and defect models…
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
          1. LIVE & DASHBOARD — Real-time Overhead QC + Yield & Analytics
         ===================================================================== */}
      {slug === "dashboard" && !loading && !error && (
        <>
          <Panel
            title="Live overhead final verification"
            hint="Real-time material scan under machine top camera · defects logged automatically"
          >
            {activeLiveCam && currentLiveItem ? (
              <div className="def-live-grid">
                <div className="def-live-stage">
                  <div className="def-live-toolbar">
                    <div className="def-live-station">
                      <select
                        aria-label="Select inspection camera"
                        value={activeLiveCam.camera.id}
                        onChange={(e) => setLiveStationId(e.target.value)}
                      >
                        {visibleAssigned.map((c) => (
                          <option key={c.camera.id} value={c.camera.id}>
                            {c.camera.id} · {c.camera.name} ({c.camera.zone})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className={`cr-pulse-btn ${lineRunning ? "on" : ""}`}
                        onClick={() => setLineRunning((r) => !r)}
                      >
                        {lineRunning ? <Pause size={13} /> : <Play size={13} />}
                        <span>{lineRunning ? "Live scanning" : "Paused"}</span>
                      </button>
                    </div>

                    <span
                      className={`def-verdict-pill ${currentLiveItem.verdict.toLowerCase()}`}
                    >
                      <ScanLine size={13} aria-hidden="true" />
                      {currentLiveItem.verdict === "Pass"
                        ? "PASS · Clean baseline"
                        : `${currentLiveItem.verdict.toUpperCase()} · ${currentLiveItem.defectClass}`}
                    </span>
                  </div>

                  <LiveOverheadScene
                    item={fromInspected(currentLiveItem)}
                    cameraName={activeLiveCam.camera.name}
                    tick={scanTick}
                  />

                  <div className="def-telemetry-row" aria-label="Live element parameters">
                    <div className="def-tel-box">
                      <span>Element ID</span>
                      <strong>{currentLiveItem.elementCode}</strong>
                    </div>
                    <div className="def-tel-box">
                      <span>Material</span>
                      <strong>{currentLiveItem.material.split(" ")[0]}</strong>
                    </div>
                    <div className="def-tel-box">
                      <span>Defect extent</span>
                      <strong
                        className={
                          currentLiveItem.defectAreaPct > 0 ? "ppe-crit-text" : ""
                        }
                      >
                        {currentLiveItem.defectAreaPct}% ({currentLiveItem.tilesFlagged}/
                        {currentLiveItem.tilesTotal} tiles)
                      </strong>
                    </div>
                    <div className="def-tel-box">
                      <span>Clean surface</span>
                      <strong>{currentLiveItem.cleanBaselinePct}%</strong>
                    </div>
                  </div>
                </div>

                <aside className="def-feed-panel" aria-label="Real-time detection log">
                  <div className="def-feed-head">
                    <strong>Auto-tracked verification stream</strong>
                    <span>{stationInspections.length} recent items</span>
                  </div>
                  <div className="def-feed-list">
                    {recentStream.map((row) => {
                      const active = row.id === currentLiveItem.id;
                      const caseStatus =
                        row.verdict !== "Pass"
                          ? CASE_STATUS_LABEL[
                              statusOf(
                                {
                                  id: `${row.id}:def`,
                                  elementCode: row.elementCode,
                                  material: row.material,
                                  cameraId: row.cameraId,
                                  zone: row.station,
                                  at: row.at,
                                  category:
                                    row.category === "Clean" ? "Concrete" : row.category,
                                  defectClass: row.defectClass,
                                  title: "",
                                  confidencePct: row.confidencePct,
                                  defectAreaPct: row.defectAreaPct,
                                  tilesFlagged: row.tilesFlagged,
                                  tilesTotal: row.tilesTotal,
                                  verdict:
                                    row.verdict === "Reject" ? "Reject" : "Rework",
                                  severity:
                                    row.severity === "Pass" ? "Medium" : row.severity,
                                },
                                local.decisions,
                              )
                            ]
                          : "Pass";

                      return (
                        <button
                          type="button"
                          key={row.id}
                          className={`def-feed-row ${active ? "is-current" : ""}`}
                          onClick={() =>
                            row.verdict !== "Pass" && openCaseForInspection(row.id)
                          }
                        >
                          <div>
                            <strong>
                              {row.elementCode} · {row.defectClass}
                            </strong>
                            <small>
                              {row.cameraId} · {formatIst(row.at)} ·{" "}
                              {row.defectAreaPct}% area
                            </small>
                          </div>
                          <span
                            className={`ppe-status ${
                              row.verdict === "Pass"
                                ? "resolved"
                                : row.verdict === "Reject"
                                  ? "critical"
                                  : "high"
                            }`}
                          >
                            {row.verdict === "Pass" ? "Pass" : `${row.verdict} · ${caseStatus}`}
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
                  No inspection cameras are assigned to Surface &amp; Weld Defects for this plant.
                </span>
                <Link to={`${base}/coverage`}>Check stations &amp; models</Link>
              </div>
            )}
          </Panel>

          <div className="ppe-metrics">
            <article className="ppe-metric accent">
              <div>
                <span>First-pass yield</span>
                <ShieldCheck />
              </div>
              <strong>{yieldPct === null ? "—" : `${yieldPct}%`}</strong>
              <small>
                {passCount} of {inspections.length} elements clean
              </small>
            </article>
            <article className="ppe-metric">
              <div>
                <span>Elements verified</span>
                <Grid2x2 />
              </div>
              <strong>{inspections.length}</strong>
              <small>
                {defectiveRows.filter((x) => x.verdict === "Rework").length} rework ·{" "}
                {defectiveRows.filter((x) => x.verdict === "Reject").length} reject
              </small>
            </article>
            <article
              className={`ppe-metric ${critical.length ? "critical" : open.length ? "warn" : ""}`}
            >
              <div>
                <span>Open defect holds</span>
                <AlertTriangle />
              </div>
              <strong>{open.length}</strong>
              <small>
                {critical.length
                  ? `${critical.length} critical rejects awaiting sign-off`
                  : "All flagged parts tracked"}
              </small>
            </article>
            <article className="ppe-metric">
              <div>
                <span>Mean defect extent</span>
                <ScanLine />
              </div>
              <strong>{defectiveRows.length ? `${meanAreaPct}%` : "—"}</strong>
              <small>Avg surface area affected on holds</small>
            </article>
          </div>

          <div className="ppe-overview-charts">
            <Panel
              title="Inspection yield &amp; defect detections"
              hint="Clean pass vs. defective elements over time"
            >
              {inspections.length ? (
                <div className="ppe-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={trendData}
                      margin={{ top: 14, right: 14, left: -18, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="defOkGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="var(--ok)" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="var(--ok)" stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="defBadGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="var(--warn)" stopOpacity={0.45} />
                          <stop offset="95%" stopColor="var(--warn)" stopOpacity={0.05} />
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
                        dataKey="clean"
                        name="Clean pass"
                        stroke="var(--ok)"
                        strokeWidth={2}
                        fill="url(#defOkGrad)"
                      />
                      <Area
                        type="monotone"
                        isAnimationActive={false}
                        dataKey="defective"
                        name="Defects flagged"
                        stroke="var(--warn)"
                        strokeWidth={2}
                        fill="url(#defBadGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="ppe-empty-compact">No inspections recorded in scope.</p>
              )}
            </Panel>

            <Panel
              title="Defects by material &amp; class"
              hint="Share of defective elements"
            >
              {categoryPie.length ? (
                <div className="ppe-distribution">
                  <div className="ppe-donut" aria-hidden="true">
                    <ResponsiveContainer width="100%" height={168}>
                      <PieChart>
                        <Pie
                          data={categoryPie}
                          dataKey="value"
                          nameKey="name"
                          innerRadius="58%"
                          outerRadius="90%"
                          isAnimationActive={false}
                          stroke="var(--surface)"
                          strokeWidth={2}
                        >
                          {categoryPie.map((entry) => (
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
                      <b>{defectiveRows.length}</b>
                      <small>flagged</small>
                    </span>
                  </div>
                  <dl className="ppe-outcomes">
                    {categoryPie.map((entry) => (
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
                <p className="ppe-empty-compact">No surface or weld defects flagged.</p>
              )}
            </Panel>
          </div>

          <Panel
            title="Inspection breakdown by defect family"
            hint="Concrete, Weld, Metal finish, Edge chipping & PCB lines"
          >
            <div className="ppe-table-scroll">
              <table className="ppe-table">
                <thead>
                  <tr>
                    <th>Inspection family</th>
                    <th>Material inspected</th>
                    <th>Defective items</th>
                    <th>Avg area %</th>
                    <th>Critical rejects</th>
                  </tr>
                </thead>
                <tbody>
                  {catStats.map((row) => (
                    <tr key={row.category}>
                      <td>
                        <strong>{row.category}</strong>
                      </td>
                      <td>{row.material}</td>
                      <td className="ppe-mono">{row.count}</td>
                      <td className="ppe-mono">{row.avgArea ? `${row.avgArea}%` : "—"}</td>
                      <td>
                        <span
                          className={`ppe-status ${row.rejects ? "critical" : "resolved"}`}
                        >
                          {row.rejects} rejects
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      )}

      {/* =====================================================================
          2. DEFECTS & PROOF
         ===================================================================== */}
      {slug === "incidents" && !loading && !error && (
        <Panel
          title="Flagged defects &amp; inspection proof"
          hint={`${filteredCases.length} matching defects`}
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
                placeholder="Element ID, defect class, or camera"
              />
            </label>
            <label>
              Category
              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(0);
                }}
              >
                <option value="all">All categories</option>
                {["Concrete", "Weld", "Metal", "Edge chipping", "PCB"].map((c) => (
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
                {["Critical", "High", "Medium"].map((s) => (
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
                <option value="open">Open holds</option>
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
                        <DefectProofThumb
                          item={item}
                          cameraName={cameraNameFor(item.cameraId)}
                        />
                        <span
                          className={`ppe-status ${item.severity.toLowerCase()} ppe-proof-sev`}
                        >
                          {item.verdict}
                        </span>
                      </div>
                      <div className="ppe-proof-body">
                        <strong>{item.title}</strong>
                        <small>
                          {item.material} · {item.cameraId} · {item.zone}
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
                <h3>No matching defects</h3>
                <p>No flagged defects match the selected filters.</p>
              </div>
            )
          ) : (
            <div className="ppe-table-scroll">
              <table className="ppe-table">
                <thead>
                  <tr>
                    <th>Snapshot</th>
                    <th>Element / Defect</th>
                    <th>Area %</th>
                    <th>Station / Camera</th>
                    <th>Disposition</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedCases.map((item) => (
                    <tr key={item.id}>
                      <td style={{ width: 108 }}>
                        <div className="ppe-table-thumb">
                          <DefectProofThumb
                            item={item}
                            cameraName={cameraNameFor(item.cameraId)}
                          />
                        </div>
                      </td>
                      <td>
                        <strong>{item.title}</strong>
                        <small>
                          {item.elementCode} · {item.material}
                        </small>
                      </td>
                      <td className="ppe-mono">
                        {item.defectAreaPct}%
                        <small>
                          {item.tilesFlagged}/{item.tilesTotal} tiles
                        </small>
                      </td>
                      <td>
                        {item.zone}
                        <small>
                          {item.cameraId} · {cameraNameFor(item.cameraId)}
                        </small>
                      </td>
                      <td>
                        <span className={`ppe-status ${item.severity.toLowerCase()}`}>
                          {item.verdict}
                        </span>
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
          3. QC RULES & CHECKLIST
         ===================================================================== */}
      {slug === "zones" && !loading && !error && (
        <Panel
          title="Station inspection &amp; QC rules checklist"
          hint={
            draft
              ? "Editing — click Save policy when ready"
              : "Configure defect models, tile sizes, and max area tolerances per bay"
          }
        >
          <div className="ppe-section-intro">
            <div className="title-with-info">
              <h2>What to inspect at each verification station</h2>
              <InfoTooltip
                title="Station QC rules"
                description="Choose active surface/weld defect detectors, physical tile size, and max allowable defect area % per station."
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
                      zoneRules: draft.zoneRules,
                      areaLimits: draft.areaLimits,
                      tileSizes: draft.tileSizes,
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
                    zoneRules: structuredClone(zoneRules),
                    areaLimits: { ...areaLimits },
                    tileSizes: { ...tileSizes },
                  })
                }
              >
                <SlidersHorizontal size={15} /> Edit rules
              </button>
            )}
          </div>

          <div className="ppe-zone-cards">
            {zones.map((z) => {
              const active = draft ? (draft.zoneRules[z] ?? []) : (zoneRules[z] ?? []);
              const maxArea = draft ? (draft.areaLimits[z] ?? 2.0) : (areaLimits[z] ?? 2.0);
              const tileMm = draft ? (draft.tileSizes[z] ?? 100) : (tileSizes[z] ?? 100);
              const assignedCount = assignedCoverage.filter((c) => c.camera.zone === z).length;

              return (
                <article className="ppe-zone-card" key={z}>
                  <header className="ppe-zone-card-head">
                    <div>
                      <strong>{z}</strong>
                      <small>{assignedCount} assigned top cameras</small>
                    </div>
                    <div className="veh-zone-thresholds">
                      <div className="ppe-zone-limit">
                        <span>Max area</span>
                        {draft ? (
                          <input
                            type="number"
                            step={0.5}
                            min={0.5}
                            max={20}
                            aria-label={`${z}: Max defect area %`}
                            value={maxArea}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                areaLimits: {
                                  ...draft.areaLimits,
                                  [z]: Math.max(0.5, Math.min(20, Number(e.target.value) || 0.5)),
                                },
                              })
                            }
                          />
                        ) : (
                          <strong className="ppe-mono">{maxArea}%</strong>
                        )}
                      </div>
                      <div className="ppe-zone-limit">
                        <span>Tile</span>
                        {draft ? (
                          <input
                            type="number"
                            step={25}
                            min={25}
                            max={250}
                            aria-label={`${z}: Physical tile size mm`}
                            value={tileMm}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                tileSizes: {
                                  ...draft.tileSizes,
                                  [z]: Math.max(25, Math.min(250, Number(e.target.value) || 50)),
                                },
                              })
                            }
                          />
                        ) : (
                          <strong className="ppe-mono">{tileMm}mm</strong>
                        )}
                      </div>
                    </div>
                  </header>

                  <div className="veh-zone-checklists">
                    {DEFECT_CAPABILITIES.map((cap) => {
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
                                zoneRules: {
                                  ...draft.zoneRules,
                                  [z]: e.target.checked
                                    ? [...(draft.zoneRules[z] ?? []), cap.id]
                                    : (draft.zoneRules[z] ?? []).filter(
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
                    zoneRules: draft.zoneRules,
                    areaLimits: draft.areaLimits,
                    tileSizes: draft.tileSizes,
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
          4. STATIONS & MODELS
         ===================================================================== */}
      {slug === "coverage" && !loading && !error && (
        <div className="ppe-coverage-stack">
          <div className="ppe-configuration">
            <ModuleView
              moduleId="defects"
              showHeader={false}
              showAssignedCameras={false}
              showBuiltInModels={false}
            />
          </div>

          <Panel
            title="Assigned Surface &amp; Weld inspection stations"
            hint={`${readyCameras.length} of ${visibleAssigned.length} operational · select a camera to watch live detections`}
          >
            {visibleAssigned.length ? (
              <div className="ppe-cameras-split">
                <div className="ppe-cam-grid" role="list" aria-label="Assigned defect cameras">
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
                          {c.camera.zone} · {c.classes.length} classes
                        </small>
                      </button>
                    );
                  })}
                </div>

                {stationCov && stationPipeline && (
                  <aside className="ppe-cam-live" aria-label="Live inspection stream">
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
                      <LiveFeedScene pipeline={stationPipeline} large />
                    </div>

                    <div className="ppe-cam-meta">
                      <div>
                        <h3>Live detections ({stationPipeline.detections.length})</h3>
                        {stationPipeline.detections.length ? (
                          <ul className="ppe-cam-det-list">
                            {stationPipeline.detections.map((det) => (
                              <li key={det.id} className={`tone-${det.tone}`}>
                                <span>{det.label}</span>
                                <strong className="ppe-mono">
                                  {Math.round(det.confidence * 100)}%
                                </strong>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="ppe-muted">No active detections on current frame.</p>
                        )}
                      </div>
                      <div>
                        <h3>Enabled defect classes ({stationCov.classes.length})</h3>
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
                No cameras are assigned to Surface &amp; Weld Defects in this plant yet.
              </p>
            )}
          </Panel>
        </div>
      )}

      {!TABS.some((t) => t.slug === slug) && (
        <section className="ppe-empty">
          <h2>Section not found</h2>
          <Link to={base}>Return to Surface &amp; Weld Defects dashboard</Link>
        </section>
      )}


      {selected && (() => {
        const selectedStatus = statusOf(selected, local.decisions);
        const solved = selectedStatus === "Resolved";
        const notSolved =
          selectedStatus === "New" || selectedStatus === "Acknowledged";
        const falseAlarm = selectedStatus === "False positive";

        return (
          <DefectDialog
            title="Quality verification proof &amp; disposition"
            close={() => setSelected(null)}
          >
            <div className="ppe-dialog-body">
              <div className="ppe-dialog-media">
                <DefectProofViewer
                  item={selected}
                  cameraName={cameraNameFor(selected.cameraId)}
                />
                <div className="ppe-observation-items">
                  <div>
                    <span>Element ID</span>
                    <b>{selected.elementCode}</b>
                  </div>
                  <div>
                    <span>Material</span>
                    <b>{selected.material}</b>
                  </div>
                  <div>
                    <span>Defect extent</span>
                    <b className="missing">
                      {selected.defectAreaPct}% ({selected.tilesFlagged}/{selected.tilesTotal} tiles)
                    </b>
                  </div>
                  <div>
                    <span>QC disposition</span>
                    <b className={selected.verdict === "Reject" ? "missing" : "unknown"}>
                      {selected.verdict}
                    </b>
                  </div>
                </div>
              </div>

              <div className="ppe-dialog-panel">
                <div className="ppe-case-heading">
                  <span className={`ppe-status ${selected.severity.toLowerCase()}`}>
                    {selected.verdict}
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
                    placeholder="Record rework completed, repair verification, or scrap decision."
                  />
                </label>

                {dialogError && (
                  <p className="ppe-error" role="alert">
                    {dialogError}
                  </p>
                )}

                <div className="ppe-decision-box">
                  <span className="ppe-decision-label">Quality status</span>
                  <div className="ppe-dialog-actions" role="group" aria-label="Defect resolution actions">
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
                      category: "defect",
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
                    <p>No QC review actions recorded yet.</p>
                  )}
                </div>
              </div>
            </div>
          </DefectDialog>
        );
      })()}
    </div>
  );
}
