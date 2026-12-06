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
  LayoutGrid,
  List,
  Package,
  Pause,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  Truck,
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
  buildBayStates,
  buildStockyardStacks,
  buildTransits,
  buildVehicleCases,
  coverageFor,
  defaultDwellLimits,
  defaultSpeedLimits,
  defaultZoneDetections,
  fleetBreakdown,
  inScope,
  isOpen,
  readLocalState,
  statusOf,
  VEHICLE_DETECTIONS,
  vehicleTrend,
  type CaseStatus,
  type Filters,
  type LocalState,
  type VehicleCase,
  type ZoneDetections,
  type ZoneDwellLimits,
  type ZoneSpeedLimits,
} from "./data";
import { VehicleProofThumb, VehicleProofViewer } from "./VehicleProofViewer";
import "../ppe/ppe.css";
import "./vehicles.css";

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

const TABS = inspectionTabs.vehicles;

const ALERT_COLORS: Record<string, string> = {
  "Near-miss": "var(--crit)",
  Overspeed: "var(--warn)",
  "Zone breach": "var(--accent)",
};

function VehDialog({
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

export function VehiclesWorkspace() {
  const { siteId = "" } = useParams();
  const { plant } = useConsole();
  const { session, can } = useSession();
  const location = useLocation();
  const cameras = useCameras(siteId);
  const assignments = useAssignments(siteId);
  const definitions = useModelDefinitions();
  const [params, setParams] = useSearchParams();
  const canViewEvidence = can(siteId, "evidence.view");

  const storageKey = `safeact:vehicles-dashboard:v1:${siteId}`;
  const [local, setLocal] = useState<LocalState>(() =>
    readLocalState(readJson(storageKey, {})),
  );
  useEffect(() => {
    setLocal(readLocalState(readJson(storageKey, {})));
  }, [storageKey]);

  const [selected, setSelected] = useState<VehicleCase | null>(null);
  const [note, setNote] = useState("");
  const [dialogError, setDialogError] = useState("");

  // Incident gallery filters
  const [proofView, setProofView] = useState<"gallery" | "table">("gallery");
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState("all");
  const [status, setStatus] = useState("open");
  const [type, setType] = useState("all");
  const [page, setPage] = useState(0);

  // Zone rule edit draft
  const [draft, setDraft] = useState<{
    zoneDetections: ZoneDetections;
    zoneSpeedLimits: ZoneSpeedLimits;
    zoneDwellLimits: ZoneDwellLimits;
  } | null>(null);

  // Inline live camera preview state on Cameras & models
  const [selectedCamId, setSelectedCamId] = useState("");
  const [livePaused, setLivePaused] = useState(false);
  const [liveTick, setLiveTick] = useState(0);

  const base = `/site/${siteId}/module/vehicles`;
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

  const zoneDetections = useMemo(
    () => ({ ...defaultZoneDetections(zones), ...local.zoneDetections }),
    [zones, local.zoneDetections],
  );
  const speedLimits = useMemo(
    () => ({ ...defaultSpeedLimits(zones), ...local.zoneSpeedLimits }),
    [zones, local.zoneSpeedLimits],
  );
  const dwellLimits = useMemo(
    () => ({ ...defaultDwellLimits(zones), ...local.zoneDwellLimits }),
    [zones, local.zoneDwellLimits],
  );

  const filters: Filters = {
    period: ["shift", "24h", "7d"].includes(params.get("period") ?? "")
      ? (params.get("period") as Filters["period"])
      : "shift",
    zone: params.get("zone") ?? "",
    camera: params.get("camera") ?? "",
  };

  const allTransits = useMemo(
    () => buildTransits(coverage, speedLimits, dwellLimits, zoneDetections),
    [coverage, speedLimits, dwellLimits, zoneDetections],
  );
  const transits = useMemo(
    () => allTransits.filter((t) => inScope(t, filters)),
    [allTransits, filters.period, filters.zone, filters.camera],
  );
  const allCases = useMemo(() => buildVehicleCases(allTransits), [allTransits]);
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

  const safeTransits = transits.filter((t) => !t.breach).length;
  const compliancePct = transits.length
    ? Math.round((safeTransits / transits.length) * 1000) / 10
    : null;

  const trendData = useMemo(
    () => vehicleTrend(transits, filters.period),
    [transits, filters.period],
  );

  const alertMix = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of open) {
      counts.set(item.type, (counts.get(item.type) ?? 0) + 1);
    }
    return [...counts.entries()].map(([name, value]) => ({
      name,
      value,
      color: ALERT_COLORS[name] ?? "var(--accent)",
    }));
  }, [open]);

  const fleetStats = useMemo(() => fleetBreakdown(transits), [transits]);

  const bayStates = useMemo(
    () =>
      buildBayStates(coverage, zoneDetections).filter(
        (b) =>
          (!filters.zone || b.zone === filters.zone) &&
          (!filters.camera || b.cameraId === filters.camera),
      ),
    [coverage, zoneDetections, filters.zone, filters.camera],
  );
  const occupiedBays = bayStates.filter((b) => b.status !== "Clear");
  const avgCycleMin = occupiedBays.length
    ? Math.round(
        occupiedBays.reduce((s, b) => s + b.cycleMin, 0) / occupiedBays.length,
      )
    : 0;

  const stockStacks = useMemo(
    () =>
      buildStockyardStacks(coverage, zoneDetections).filter(
        (s) =>
          (!filters.zone || s.zone === filters.zone) &&
          (!filters.camera || s.cameraId === filters.camera),
      ),
    [coverage, zoneDetections, filters.zone, filters.camera],
  );
  const totalPrecastUnits = stockStacks.reduce((s, x) => s + x.totalUnits, 0);

  const visibleAssigned = assignedCoverage.filter(
    (c) =>
      (!filters.zone || c.camera.zone === filters.zone) &&
      (!filters.camera || c.camera.id === filters.camera),
  );
  const readyCameras = visibleAssigned.filter((c) => c.available);

  useEffect(() => {
    if (slug !== "coverage" || livePaused) return;
    const timer = window.setInterval(() => setLiveTick((t) => (t + 1) % 60), 2600);
    return () => window.clearInterval(timer);
  }, [slug, livePaused]);

  const activeCoverage =
    visibleAssigned.find((c) => c.camera.id === selectedCamId) ??
    visibleAssigned[0] ??
    null;
  const activePipeline = useMemo(
    () =>
      activeCoverage
        ? buildCameraLivePipeline(
            activeCoverage.camera,
            assignments.data ?? [],
            definitions.data ?? [],
            liveTick,
          )
        : null,
    [activeCoverage, assignments.data, definitions.data, liveTick],
  );

  const priority = useMemo(
    () =>
      [...open].sort(
        (a, b) =>
          ["Critical", "High", "Medium"].indexOf(a.severity) -
            ["Critical", "High", "Medium"].indexOf(b.severity) ||
          Date.parse(b.at) - Date.parse(a.at),
      ),
    [open],
  );

  const filteredCases = useMemo(
    () =>
      cases.filter(
        (item) =>
          (severity === "all" || item.severity === severity) &&
          (status === "all" ||
            (status === "open" && isOpen(statusOf(item, local.decisions))) ||
            statusOf(item, local.decisions) === status) &&
          (type === "all" || item.type === type) &&
          `${item.id} ${item.title} ${item.cameraId} ${item.zone} ${item.vehicleLabel}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
    [cases, severity, status, type, search, local.decisions],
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

  const openCase = (item: VehicleCase) => {
    setSelected(item);
    setNote("");
    setDialogError("");
  };

  const updateCase = (next: CaseStatus) => {
    if (!selected || !editable) return;
    if ((next === "Resolved" || next === "False positive") && !note.trim()) {
      setDialogError("Add a verification note before closing this case.");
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
    exportCsv(`safeact-${siteId}-vehicles-${filters.period}.csv`, [
      ["SafeAct Industrial Vehicles Report", plant?.city ?? siteId],
      ["Window", filters.period],
      ["Zone", filters.zone || "All"],
      ["Camera", filters.camera || "All"],
      ["Yard safety compliance %", compliancePct ?? "No data"],
      ["Monitored vehicle moves", transits.length],
      ["Open safety alerts", open.length],
      ["Stockyard inventory units", totalPrecastUnits],
      [],
      ["Case ID", "Time (IST)", "Camera", "Zone", "Type", "Vehicle", "Summary", "Severity", "Status", "Note"],
      ...filteredCases.map((item) => [
        item.id,
        formatIst(item.at),
        `${item.cameraId} · ${cameraNameFor(item.cameraId)}`,
        item.zone,
        item.type,
        item.vehicleLabel,
        item.title,
        item.severity,
        CASE_STATUS_LABEL[statusOf(item, local.decisions)],
        local.decisions[item.id]?.at(-1)?.note ?? "",
      ]),
    ]);

  return (
    <div className="ppe-workspace">
      <header className="ppe-heading">
        <div>
          <div className="ppe-title-row">
            <h1>Industrial Vehicles</h1>
          </div>
        </div>
        <div className="ppe-heading-actions">
          <InfoTooltip
            title="Industrial Vehicles detections"
            description="Tracks yard proximity near-misses, ground-plane speed limits, restricted-zone breaches, forklifts and heavy plant, loading bay cycle states, and stockyard precast inventory."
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

      <nav className="ppe-tabs ops-tabs" aria-label="Industrial Vehicles sections">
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
        <section className="ppe-filters" aria-label="Shared vehicle filters">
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
              <option value="">All work areas</option>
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
          Loading industrial vehicle cameras and detection data…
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
          1. DASHBOARD — Fleet, Near-miss, Speed, Bay State & Stockyard
         ===================================================================== */}
      {slug === "dashboard" && !loading && !error && (
        <>
          <div className="ppe-metrics">
            <article className="ppe-metric accent">
              <div>
                <span>Yard safety compliance</span>
                <ShieldCheck />
              </div>
              <strong>{compliancePct === null ? "—" : `${compliancePct}%`}</strong>
              <small>
                {safeTransits} of {transits.length} monitored transits safe
              </small>
            </article>
            <article className={`ppe-metric ${critical.length ? "critical" : open.length ? "warn" : ""}`}>
              <div>
                <span>Open safety alerts</span>
                <AlertTriangle />
              </div>
              <strong>{open.length}</strong>
              <small>
                {critical.length
                  ? `${critical.length} critical near-miss alerts`
                  : "Near-miss, overspeed & zone breaches"}
              </small>
            </article>
            <article className="ppe-metric">
              <div>
                <span>Loading &amp; unloading bays</span>
                <Truck />
              </div>
              <strong>
                {bayStates.length ? `${occupiedBays.length} / ${bayStates.length}` : "—"}
              </strong>
              <small>
                {occupiedBays.length
                  ? `Occupied · avg cycle ${avgCycleMin} min`
                  : "No active bays in scope"}
              </small>
            </article>
            <article className="ppe-metric">
              <div>
                <span>Stockyard precast inventory</span>
                <Package />
              </div>
              <strong>{totalPrecastUnits.toLocaleString()}</strong>
              <small>
                {stockStacks.length} stacks across {readyCameras.length} active cameras
              </small>
            </article>
          </div>

          {!assignedCoverage.length && (
            <div className="ppe-notice">
              <EyeOff size={18} />
              <span>
                No cameras are assigned to Industrial Vehicles for this plant yet. Assign yard cameras in Control Room to monitor live traffic.
              </span>
              <Link to={`${base}/coverage`}>View model &amp; camera readiness</Link>
            </div>
          )}

          <div className="ppe-overview-charts">
            <Panel
              title="Vehicle movements &amp; safety alerts"
              hint="Safe transits vs. near-miss / speed / zone violations"
            >
              {transits.length ? (
                <div className="ppe-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={trendData}
                      margin={{ top: 14, right: 14, left: -18, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="vehSafeGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="var(--ok)" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="var(--ok)" stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="vehAlertGrad" x1="0" y1="0" x2="0" y2="1">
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
                        dataKey="safe"
                        name="Safe transits"
                        stroke="var(--ok)"
                        strokeWidth={2}
                        fill="url(#vehSafeGrad)"
                      />
                      <Area
                        type="monotone"
                        isAnimationActive={false}
                        dataKey="alerts"
                        name="Safety alerts"
                        stroke="var(--crit)"
                        strokeWidth={2}
                        fill="url(#vehAlertGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="ppe-empty-compact">No vehicle transits recorded in scope.</p>
              )}
            </Panel>

            <Panel
              title="Open alerts by detection rule"
              hint="Near-miss, overspeed & restricted zones"
            >
              {alertMix.length ? (
                <div className="ppe-distribution">
                  <div className="ppe-donut" aria-hidden="true">
                    <ResponsiveContainer width="100%" height={168}>
                      <PieChart>
                        <Pie
                          data={alertMix}
                          dataKey="value"
                          nameKey="name"
                          innerRadius="58%"
                          outerRadius="90%"
                          isAnimationActive={false}
                          stroke="var(--surface)"
                          strokeWidth={2}
                        >
                          {alertMix.map((entry) => (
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
                      <b>{open.length}</b>
                      <small>alerts</small>
                    </span>
                  </div>
                  <dl className="ppe-outcomes">
                    {alertMix.map((entry) => (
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
                <p className="ppe-empty-compact">No open vehicle alerts in scope.</p>
              )}
            </Panel>
          </div>

          <div className="ppe-dashboard-grid">
            <Panel
              title="Detected fleet mix &amp; speed compliance"
              hint="Forklifts, tippers, heavy loaders & cranes"
            >
              {transits.length ? (
                <div className="veh-fleet-list">
                  {fleetStats.map((row) => (
                    <div className="veh-fleet-row" key={row.id}>
                      <div>
                        <strong>{row.label}</strong>
                        <small>{row.transits} detected passes</small>
                      </div>
                      <div className="veh-fleet-metric">
                        <span>Avg speed</span>
                        <b>{row.avgSpeed} km/h</b>
                      </div>
                      <div className="veh-fleet-metric">
                        <span>Overspeed</span>
                        <b className={row.overspeeds ? "ppe-warn-text" : ""}>
                          {row.overspeeds}
                        </b>
                      </div>
                      <div className="veh-fleet-metric">
                        <span>Near-miss</span>
                        <b className={row.nearMisses ? "ppe-crit-text" : ""}>
                          {row.nearMisses}
                        </b>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="ppe-empty-compact">No fleet activity in scope.</p>
              )}
            </Panel>

            <Panel
              title="Loading bay state &amp; stockyard inventory"
              hint="Tailgate status, bay cycle & precast element counts"
            >
              {bayStates.length ? (
                <>
                  <div className="ppe-table-scroll">
                    <table className="ppe-table">
                      <thead>
                        <tr>
                          <th>Bay / Camera</th>
                          <th>State</th>
                          <th>Vehicle</th>
                          <th>Cycle</th>
                        </tr>
                      </thead>
                      <tbody>
                        {bayStates.map((bay) => (
                          <tr
                            key={bay.id}
                            className="ppe-row-clickable"
                            onClick={() =>
                              setFilter(
                                "camera",
                                filters.camera === bay.cameraId ? "" : bay.cameraId,
                              )
                            }
                          >
                            <td>
                              <strong>{bay.bayName}</strong>
                              <small>
                                {bay.cameraId} · {bay.zone}
                              </small>
                            </td>
                            <td>
                              <span
                                className={`ppe-status ${
                                  bay.status === "Clear" ? "resolved" : "high"
                                }`}
                              >
                                {bay.status}
                              </span>
                            </td>
                            <td>{bay.vehicleLabel}</td>
                            <td className="ppe-mono">
                              {bay.cycleMin ? `${bay.cycleMin} min` : "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {stockStacks.length > 0 && (
                    <div className="veh-stock-strip" aria-label="Stockyard precast inventory">
                      {stockStacks.slice(0, 4).map((stack) => (
                        <div className="veh-stock-tile" key={`${stack.cameraId}-${stack.elementType}`}>
                          <span>{stack.elementType}</span>
                          <strong>{stack.totalUnits} units</strong>
                          <small>
                            {stack.stacks} stacks · {stack.zone}
                          </small>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <p className="ppe-empty-compact">No active bays or stockyard zones in scope.</p>
              )}
            </Panel>
          </div>

          <Panel
            title="Recent yard safety alerts"
            hint={
              <Link to={`${base}/incidents${location.search}`} state={location.state}>
                All {open.length} open alerts <ArrowRight size={13} />
              </Link>
            }
          >
            {priority.length ? (
              <div className="ppe-proof-strip">
                {priority.slice(0, 4).map((item) => (
                  <article className="ppe-proof-card" key={item.id}>
                    <div className="ppe-proof-media-wrap">
                      <VehicleProofThumb
                        item={item}
                        cameraName={cameraNameFor(item.cameraId)}
                      />
                      <span
                        className={`ppe-status ${item.severity.toLowerCase()} ppe-proof-sev`}
                      >
                        {item.severity}
                      </span>
                    </div>
                    <div className="ppe-proof-body">
                      <strong>{item.title}</strong>
                      <small>
                        {item.cameraId} · {item.zone} · {formatIst(item.at)}
                      </small>
                      <div className="ppe-proof-card-foot">
                        <span
                          className={`ppe-status ${statusOf(item, local.decisions).toLowerCase().replace(" ", "-")}`}
                        >
                          {CASE_STATUS_LABEL[statusOf(item, local.decisions)]}
                        </span>
                        <button
                          type="button"
                          className="btn ghost"
                          onClick={() => openCase(item)}
                        >
                          View photo / clip
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="ppe-empty-compact">No open yard incidents in scope.</p>
            )}
          </Panel>
        </>
      )}

      {/* =====================================================================
          2. INCIDENTS & PROOF
         ===================================================================== */}
      {slug === "incidents" && !loading && !error && (
        <Panel
          title="Yard incidents &amp; capture proof"
          hint={`${filteredCases.length} matching incidents`}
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
                placeholder="Vehicle, camera, or zone"
              />
            </label>
            <label>
              Detection type
              <select
                value={type}
                onChange={(e) => {
                  setType(e.target.value);
                  setPage(0);
                }}
              >
                <option value="all">All types</option>
                {["Near-miss", "Overspeed", "Zone breach"].map((t) => (
                  <option key={t}>{t}</option>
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
                <option value="open">Open cases</option>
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
                        <VehicleProofThumb
                          item={item}
                          cameraName={cameraNameFor(item.cameraId)}
                        />
                        <span
                          className={`ppe-status ${item.severity.toLowerCase()} ppe-proof-sev`}
                        >
                          {item.severity}
                        </span>
                      </div>
                      <div className="ppe-proof-body">
                        <strong>{item.title}</strong>
                        <small>
                          {item.cameraId} · {cameraNameFor(item.cameraId)} · {item.zone}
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
                <h3>No matching incidents</h3>
                <p>No yard alerts match the selected filters.</p>
              </div>
            )
          ) : (
            <div className="ppe-table-scroll">
              <table className="ppe-table">
                <thead>
                  <tr>
                    <th>Snapshot</th>
                    <th>Incident</th>
                    <th>Area / Camera</th>
                    <th>Severity</th>
                    <th>Time · IST</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedCases.map((item) => (
                    <tr key={item.id}>
                      <td style={{ width: 108 }}>
                        <div className="ppe-table-thumb">
                          <VehicleProofThumb
                            item={item}
                            cameraName={cameraNameFor(item.cameraId)}
                          />
                        </div>
                      </td>
                      <td>
                        <strong>{item.title}</strong>
                        <small>{item.type}</small>
                      </td>
                      <td>
                        {item.zone}
                        <small>
                          {item.cameraId} · {cameraNameFor(item.cameraId)}
                        </small>
                      </td>
                      <td>
                        <span className={`ppe-status ${item.severity.toLowerCase()}`}>
                          {item.severity}
                        </span>
                      </td>
                      <td className="ppe-mono">{formatIst(item.at)}</td>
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
              {!pagedCases.length && (
                <div className="ppe-empty">
                  <CheckCheck size={26} />
                  <h3>No matching incidents</h3>
                  <p>No yard alerts match the selected filters.</p>
                </div>
              )}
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
          3. BAYS, ZONES & RULES — Per-Zone Checklist + Speed/Dwell Thresholds
         ===================================================================== */}
      {slug === "zones" && !loading && !error && (
        <Panel
          title="Yard detection &amp; rule checklist"
          hint={
            draft
              ? "Editing — click Save policy when ready"
              : "Choose which vehicle rules and classes are active in each area"
          }
        >
          <div className="ppe-section-intro">
            <div className="title-with-info">
              <h2>What to detect in each yard area</h2>
              <InfoTooltip
                title="Yard detection checklist"
                description="Configure swept-path proximity, yard speed limits, restricted-zone dwell limits, fleet tracking, bay state, and stockyard inventory counting per work area."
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
                      zoneDetections: draft.zoneDetections,
                      zoneSpeedLimits: draft.zoneSpeedLimits,
                      zoneDwellLimits: draft.zoneDwellLimits,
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
                    zoneDetections: structuredClone(zoneDetections),
                    zoneSpeedLimits: { ...speedLimits },
                    zoneDwellLimits: { ...dwellLimits },
                  })
                }
              >
                <SlidersHorizontal size={15} /> Edit rules
              </button>
            )}
          </div>

          <div className="ppe-zone-cards">
            {zones.map((z) => {
              const active = draft
                ? (draft.zoneDetections[z] ?? [])
                : (zoneDetections[z] ?? []);
              const speedCap = draft ? (draft.zoneSpeedLimits[z] ?? 15) : (speedLimits[z] ?? 15);
              const dwellCap = draft ? (draft.zoneDwellLimits[z] ?? 10) : (dwellLimits[z] ?? 10);
              const assignedCount = assignedCoverage.filter((c) => c.camera.zone === z).length;

              return (
                <article className="ppe-zone-card" key={z}>
                  <header className="ppe-zone-card-head">
                    <div>
                      <strong>{z}</strong>
                      <small>{assignedCount} assigned cameras</small>
                    </div>
                    <div className="veh-zone-thresholds">
                      <div className="ppe-zone-limit">
                        <span>Speed</span>
                        {draft ? (
                          <input
                            type="number"
                            min={5}
                            max={60}
                            aria-label={`${z}: Speed limit`}
                            value={speedCap}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                zoneSpeedLimits: {
                                  ...draft.zoneSpeedLimits,
                                  [z]: Math.max(5, Math.min(60, Number(e.target.value) || 5)),
                                },
                              })
                            }
                          />
                        ) : (
                          <strong className="ppe-mono">{speedCap} km/h</strong>
                        )}
                      </div>
                      <div className="ppe-zone-limit">
                        <span>Dwell</span>
                        {draft ? (
                          <input
                            type="number"
                            min={2}
                            max={120}
                            aria-label={`${z}: Dwell limit`}
                            value={dwellCap}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                zoneDwellLimits: {
                                  ...draft.zoneDwellLimits,
                                  [z]: Math.max(2, Math.min(120, Number(e.target.value) || 2)),
                                },
                              })
                            }
                          />
                        ) : (
                          <strong className="ppe-mono">{dwellCap}s</strong>
                        )}
                      </div>
                    </div>
                  </header>

                  <div className="veh-zone-checklists">
                    {VEHICLE_DETECTIONS.map((det) => {
                      const checked = active.includes(det.id);
                      return draft ? (
                        <label
                          className={`ppe-check-item ${checked ? "is-checked" : ""}`}
                          key={det.id}
                        >
                          <input
                            type="checkbox"
                            aria-label={`${z}: ${det.label}`}
                            checked={checked}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                zoneDetections: {
                                  ...draft.zoneDetections,
                                  [z]: e.target.checked
                                    ? [...(draft.zoneDetections[z] ?? []), det.id]
                                    : (draft.zoneDetections[z] ?? []).filter(
                                        (id) => id !== det.id,
                                      ),
                                },
                              })
                            }
                          />
                          <span>{det.label}</span>
                        </label>
                      ) : (
                        <div
                          className={`ppe-check-item ${checked ? "is-checked" : ""}`}
                          key={det.id}
                        >
                          {checked ? (
                            <Check size={14} className="ppe-check-on" aria-hidden="true" />
                          ) : (
                            <span className="ppe-check-dot" aria-hidden="true" />
                          )}
                          <span>{det.label}</span>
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
                    zoneDetections: draft.zoneDetections,
                    zoneSpeedLimits: draft.zoneSpeedLimits,
                    zoneDwellLimits: draft.zoneDwellLimits,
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
          4. CAMERAS & MODELS — Capabilities Above + Assigned Cameras & Live View
         ===================================================================== */}
      {slug === "coverage" && !loading && !error && (
        <div className="ppe-coverage-stack">
          <div className="ppe-configuration">
            <ModuleView
              moduleId="vehicles"
              showHeader={false}
              showAssignedCameras={false}
              showBuiltInModels={false}
            />
          </div>

          <Panel
            title="Assigned Industrial Vehicles cameras"
            hint={`${readyCameras.length} of ${visibleAssigned.length} operational · select a camera to watch live detections`}
          >
            {visibleAssigned.length ? (
              <div className="ppe-cameras-split">
                <div className="ppe-cam-grid" role="list" aria-label="Assigned vehicle cameras">
                  {visibleAssigned.map((c) => {
                    const isSelected = activeCoverage?.camera.id === c.camera.id;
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

                {activeCoverage && activePipeline && (
                  <aside className="ppe-cam-live" aria-label="Live camera detection stream">
                    <header className="ppe-cam-live-head">
                      <div>
                        <strong>
                          {activeCoverage.camera.id} · {activeCoverage.camera.name}
                        </strong>
                        <small>
                          {activeCoverage.camera.zone} · {activeCoverage.camera.width}×
                          {activeCoverage.camera.height} @ {activeCoverage.camera.fps} fps
                        </small>
                      </div>
                      <div className="ppe-cam-live-actions">
                        <button
                          type="button"
                          className={`cr-pulse-btn ${!livePaused ? "on" : ""}`}
                          onClick={() => setLivePaused((p) => !p)}
                        >
                          {livePaused ? <Play size={13} /> : <Pause size={13} />}
                          <span>{livePaused ? "Paused" : "Live"}</span>
                        </button>
                        <Link
                          className="btn ghost ppe-live-link"
                          to={`/site/${siteId}/live?camera=${encodeURIComponent(activeCoverage.camera.id)}`}
                          state={location.state}
                        >
                          Control Room <ArrowRight size={13} />
                        </Link>
                      </div>
                    </header>

                    <div className="ppe-cam-stage">
                      <LiveFeedScene pipeline={activePipeline} large />
                    </div>

                    <div className="ppe-cam-meta">
                      <div>
                        <h3>Live detections ({activePipeline.detections.length})</h3>
                        {activePipeline.detections.length ? (
                          <ul className="ppe-cam-det-list">
                            {activePipeline.detections.map((det) => (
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
                        <h3>Enabled vehicle classes ({activeCoverage.classes.length})</h3>
                        <div className="ppe-cam-classes">
                          {activeCoverage.classes.map((cls) => (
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
                No cameras are assigned to Industrial Vehicles in this plant yet.
              </p>
            )}
          </Panel>
        </div>
      )}

      {!TABS.some((t) => t.slug === slug) && (
        <section className="ppe-empty">
          <h2>Section not found</h2>
          <Link to={base}>Return to Industrial Vehicles dashboard</Link>
        </section>
      )}


      {selected && (() => {
        const selectedStatus = statusOf(selected, local.decisions);
        const solved = selectedStatus === "Resolved";
        const notSolved =
          selectedStatus === "New" || selectedStatus === "Acknowledged";
        const falseAlarm = selectedStatus === "False positive";

        return (
          <VehDialog
            title="Yard incident proof &amp; response"
            close={() => setSelected(null)}
          >
            <div className="ppe-dialog-body">
              <div className="ppe-dialog-media">
                <VehicleProofViewer
                  item={selected}
                  cameraName={cameraNameFor(selected.cameraId)}
                />
                <div className="ppe-observation-items">
                  <div>
                    <span>Vehicle</span>
                    <b>{selected.vehicleLabel}</b>
                  </div>
                  <div>
                    <span>Detection</span>
                    <b>{selected.type}</b>
                  </div>
                  {selected.speedKmh !== undefined && (
                    <div>
                      <span>Speed measured</span>
                      <b className={selected.type === "Overspeed" ? "missing" : "worn"}>
                        {selected.speedKmh} km/h (limit {selected.speedLimitKmh} km/h)
                      </b>
                    </div>
                  )}
                  {selected.distanceM !== undefined && (
                    <div>
                      <span>Swept-path clearance</span>
                      <b className="missing">{selected.distanceM} m</b>
                    </div>
                  )}
                  {selected.dwellSec !== undefined && (
                    <div>
                      <span>Zone dwell duration</span>
                      <b className="missing">{selected.dwellSec} s</b>
                    </div>
                  )}
                </div>
              </div>

              <div className="ppe-dialog-panel">
                <div className="ppe-case-heading">
                  <span className={`ppe-status ${selected.severity.toLowerCase()}`}>
                    {selected.severity}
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
                    placeholder="Describe what was verified and why this case is solved or not solved."
                  />
                </label>

                {dialogError && (
                  <p className="ppe-error" role="alert">
                    {dialogError}
                  </p>
                )}

                <div className="ppe-decision-box">
                  <span className="ppe-decision-label">Case resolution</span>
                  <div className="ppe-dialog-actions" role="group" aria-label="Case resolution actions">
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
                      category:
                        selected.type === "Near-miss"
                          ? "nearmiss"
                          : selected.type === "Overspeed"
                            ? "overspeed"
                            : "zone",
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
                    <p>No review actions recorded yet.</p>
                  )}
                </div>
              </div>
            </div>
          </VehDialog>
        );
      })()}
    </div>
  );
}
