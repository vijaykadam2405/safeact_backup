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
  HardHat,
  LayoutGrid,
  List,
  Pause,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  Video,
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
  buildCases,
  buildObservations,
  coverageFor,
  defaultRequirements,
  defaultZoneCapacities,
  defaultZoneHazards,
  GEAR,
  gearBreakdown,
  HAZARDS,
  inScope,
  isOpen,
  readLocalState,
  SNAPSHOT,
  statusOf,
  summarize,
  trend,
  zoneSummaries,
  type CaseStatus,
  type Filters,
  type LocalState,
  type Requirements,
  type SafetyCase,
  type ZoneCapacities,
  type ZoneHazards,
} from "./data";
import { PpeProofThumb, PpeProofViewer } from "./PpeProofViewer";
import "./ppe.css";

const formatIst = (at: string) =>
  new Date(at).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

const rate = (value: number | null) => (value === null ? "—" : `${value}%`);

const CASE_STATUS_LABEL: Record<CaseStatus, string> = {
  New: "New",
  Acknowledged: "Not Solved",
  Resolved: "Solved",
  "False positive": "False Alarm",
};

const TABS = inspectionTabs.ppe;

const GEAR_COLORS = [
  "var(--crit)",
  "var(--warn)",
  "var(--accent)",
  "#7b61ff",
  "#d97706",
  "#64748b",
];

function PpeDialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const target = dialog.current;
    target?.showModal();
    return () => target?.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="ppe-dialog"
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
      aria-labelledby="ppe-dialog-title"
    >
      <div className="ppe-dialog-head">
        <h2 id="ppe-dialog-title">{title}</h2>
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

export function PpeWorkspace() {
  const { siteId = "" } = useParams();
  const { plant, enabled } = useConsole();
  const { session, can } = useSession();
  const location = useLocation();
  const cameras = useCameras(siteId);
  const assignments = useAssignments(siteId);
  const definitions = useModelDefinitions();
  const [params, setParams] = useSearchParams();

  const canViewEvidence = can(siteId, "evidence.view");

  const storageKey = `safeact:ppe-dashboard:v1:${siteId}`;
  const [local, setLocal] = useState<LocalState>(() =>
    readLocalState(readJson(storageKey, {})),
  );
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null) {
        setLocal(readLocalState(readJson(storageKey, {})));
      }
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [storageKey]);

  const [selected, setSelected] = useState<SafetyCase | null>(null);
  const [note, setNote] = useState("");
  const [dialogError, setDialogError] = useState("");

  // Violations & Proof view controls
  const [proofView, setProofView] = useState<"gallery" | "table">("gallery");
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState("all");
  const [status, setStatus] = useState("open");
  const [type, setType] = useState("all");
  const [page, setPage] = useState(0);

  // Zones & Policies edit state
  const [draft, setDraft] = useState<{
    requirements: Requirements;
    zoneHazards: ZoneHazards;
    zoneCapacities: ZoneCapacities;
  } | null>(null);

  // Cameras & models inline live detection state
  const [selectedCamId, setSelectedCamId] = useState<string>("");
  const [livePaused, setLivePaused] = useState(false);
  const [liveTick, setLiveTick] = useState(0);

  const base = `/site/${siteId}/module/ppe`;
  const rawSlug =
    location.pathname.slice(base.length).replace(/^\/+|\/+$/g, "") ||
    "dashboard";
  const slug =
    rawSlug === "configuration"
      ? "coverage"
      : rawSlug === "overview"
        ? "dashboard"
        : rawSlug;

  const zones = useMemo(
    () => [...new Set((cameras.data ?? []).map((c) => c.zone))].sort(),
    [cameras.data],
  );
  const requirements = useMemo(
    () => ({ ...defaultRequirements(zones), ...local.requirements }),
    [zones, local.requirements],
  );
  const zoneHazards = useMemo(
    () => ({ ...defaultZoneHazards(zones), ...local.zoneHazards }),
    [zones, local.zoneHazards],
  );
  const zoneCapacities = useMemo(
    () => ({ ...defaultZoneCapacities(zones), ...local.zoneCapacities }),
    [zones, local.zoneCapacities],
  );
  const flags = enabled.ppe ?? {};

  const coverage = useMemo(
    () =>
      coverageFor(
        cameras.data ?? [],
        assignments.data ?? [],
        definitions.data ?? [],
        flags,
      ),
    [cameras.data, assignments.data, definitions.data, flags],
  );

  const allObservations = useMemo(
    () => buildObservations(coverage, flags),
    [coverage, flags],
  );

  const filters: Filters = {
    period: ["shift", "24h", "7d"].includes(params.get("period") ?? "")
      ? (params.get("period") as Filters["period"])
      : "shift",
    zone: params.get("zone") ?? "",
    camera: params.get("camera") ?? "",
  };

  const observations = useMemo(
    () => allObservations.filter((o) => inScope(o, filters)),
    [allObservations, filters.period, filters.zone, filters.camera],
  );
  const metrics = useMemo(
    () => summarize(observations, requirements),
    [observations, requirements],
  );
  const trendData = useMemo(
    () =>
      trend(observations, requirements, filters.period).map((row) => {
        const assessable = row.met + row.exceptions;
        return {
          ...row,
          adherencePct: assessable
            ? Math.round((row.met / assessable) * 100)
            : 0,
        };
      }),
    [observations, requirements, filters.period],
  );

  const cases = useMemo(
    () =>
      buildCases(
        allObservations,
        coverage,
        requirements,
        flags,
        zoneHazards,
      ).filter((item) => inScope(item, filters)),
    [
      allObservations,
      coverage,
      requirements,
      flags,
      zoneHazards,
      filters.period,
      filters.zone,
      filters.camera,
    ],
  );

  const open = useMemo(
    () => cases.filter((item) => isOpen(statusOf(item, local.decisions))),
    [cases, local.decisions],
  );
  const critical = useMemo(
    () => open.filter((item) => item.severity === "Critical"),
    [open],
  );
  const resolvedCount = useMemo(
    () =>
      cases.filter((c) => statusOf(c, local.decisions) === "Resolved").length,
    [cases, local.decisions],
  );

  const gearStats = useMemo(
    () => gearBreakdown(observations, requirements),
    [observations, requirements],
  );

  const missingGearPie = useMemo(
    () =>
      gearStats
        .filter((g) => g.missing > 0)
        .map((g, i) => ({
          name: g.short,
          value: g.missing,
          color: GEAR_COLORS[i % GEAR_COLORS.length],
        }))
        .sort((a, b) => b.value - a.value),
    [gearStats],
  );

  const visibleZones = useMemo(
    () => zones.filter((z) => !filters.zone || z === filters.zone),
    [zones, filters.zone],
  );

  const zoneStats = useMemo(
    () =>
      zoneSummaries(
        visibleZones,
        observations,
        coverage,
        cases,
        requirements,
        local.decisions,
        zoneCapacities,
        zoneHazards,
      ).sort((a, b) => b.openCases - a.openCases || a.zone.localeCompare(b.zone)),
    [
      visibleZones,
      observations,
      coverage,
      cases,
      requirements,
      local.decisions,
      zoneCapacities,
      zoneHazards,
    ],
  );

  const visibleCoverage = coverage.filter(
    (c) =>
      (!filters.zone || c.camera.zone === filters.zone) &&
      (!filters.camera || c.camera.id === filters.camera),
  );
  const assignedCoverage = visibleCoverage.filter((c) => c.assigned);
  const ready = assignedCoverage.filter((c) => c.available);

  useEffect(() => {
    if (slug !== "coverage" || livePaused) return;
    const timer = window.setInterval(() => setLiveTick((t) => (t + 1) % 60), 2600);
    return () => window.clearInterval(timer);
  }, [slug, livePaused]);

  const activeCoverage =
    assignedCoverage.find((c) => c.camera.id === selectedCamId) ??
    assignedCoverage[0] ??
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
  const estTotalHeadcount = zoneStats.reduce((sum, z) => sum + z.estHeadcount, 0);
  const totalZoneCapacity = zoneStats.reduce((sum, z) => sum + z.capacity, 0);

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
          `${item.id} ${item.title} ${item.cameraId} ${item.zone}`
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

  const topMissingGear = [...gearStats].sort((a, b) => b.missing - a.missing)[0];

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

  const openCase = (item: SafetyCase) => {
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
    exportCsv(`safeact-${siteId}-ppe-${filters.period}.csv`, [
      ["SafeAct PPE & Personnel Report", plant?.city ?? siteId],
      ["Snapshot (IST)", formatIst(SNAPSHOT)],
      ["Window", filters.period],
      ["Zone", filters.zone || "All"],
      ["Camera", filters.camera || "All"],
      ["Adherence %", metrics.adherence ?? "Not assessable"],
      ["Person-events", metrics.total],
      ["Est. floor headcount", estTotalHeadcount],
      ["Open cases", open.length],
      ["Resolved cases", resolvedCount],
      [],
      [
        "Case ID",
        "Time (IST)",
        "Camera",
        "Zone",
        "Type",
        "Violation / Hazard",
        "Severity",
        "Status",
        "Action / Escalation",
        "Note",
      ],
      ...filteredCases.map((item) => {
        const last = local.decisions[item.id]?.at(-1);
        return [
          item.id,
          formatIst(item.at),
          `${item.cameraId} · ${cameraNameFor(item.cameraId)}`,
          item.zone,
          item.type,
          item.title,
          item.severity,
          statusOf(item, local.decisions),
          [last?.actionTag, last?.escalatedTo].filter(Boolean).join(" / "),
          last?.note ?? "",
        ];
      }),
    ]);

  return (
    <div className="ppe-workspace">
      {/* Compact Workspace Header */}
      <header className="ppe-heading">
        <div>
          <div className="ppe-title-row">
            <h1>PPE &amp; Personnel</h1>
          </div>
        </div>
        <div className="ppe-heading-actions">
          <InfoTooltip
            title="How PPE metrics are calculated"
            description="Compliance divides compliant events by fully assessable events (zero assessable shows —). Estimated floor headcount tracks recent zone detections vs. safe limits. Each violation includes photo snapshot and 12s clip proof."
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

      {/* Primary Section Tabs */}
      <nav className="ppe-tabs ops-tabs" aria-label="PPE sections">
        {TABS.map((tab) => (
          <NavLink
            key={tab.slug}
            className={slug === tab.slug ? "active" : ""}
            aria-current={slug === tab.slug ? "page" : undefined}
            state={location.state}
            to={`${base}/${tab.slug}${params.size ? "?" + params.toString() : ""}`}
          >
            {tab.label}
            {tab.slug === "incidents" && open.length > 0 && (
              <span>{open.length}</span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Shared Scope Filters */}
      {slug !== "coverage" && (
        <div className="ppe-filters">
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
              <option value="">All cameras</option>
              {coverage
                .filter((c) => !filters.zone || c.camera.zone === filters.zone)
                .map((c) => (
                  <option key={c.camera.id} value={c.camera.id}>
                    {c.camera.id} · {c.camera.name}
                  </option>
                ))}
            </select>
          </label>
          {(filters.zone || filters.camera || filters.period !== "shift") && (
            <button
              type="button"
              className="ppe-text-button"
              onClick={() => setParams({})}
            >
              Reset filters
            </button>
          )}
        </div>
      )}

      {error && (
        <div className="ppe-notice" role="alert">
          <AlertTriangle size={18} />
          <span>{error}</span>
          <button
            type="button"
            className="ppe-text-button"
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

      {loading && (
        <p role="status" className="ppe-notice">
          Loading PPE &amp; personnel telemetry…
        </p>
      )}

      {/* =====================================================================
          1. OVERVIEW — Graphs, Pie Charts, Shift Comparison, Recent Proofs
         ===================================================================== */}
      {/* =====================================================================
          1. DASHBOARD — Compliance Rate, Headcount, Trend, Gear & Work Areas
         ===================================================================== */}
      {slug === "dashboard" && !loading && !error && (
        <>
          <div className="ppe-metrics">
            <Metric
              label="PPE compliance rate"
              value={rate(metrics.adherence)}
              detail={`${metrics.met} of ${metrics.assessable} assessable events`}
              icon={<ShieldCheck />}
              tone="accent"
            />
            <Metric
              label="Floor headcount"
              value={estTotalHeadcount}
              detail={`Safe limit ${totalZoneCapacity || "—"} across ${visibleZones.length} work areas`}
              icon={<Users />}
            />
            <Metric
              label="Open violations"
              value={open.length}
              detail={
                critical.length
                  ? `${critical.length} critical priority`
                  : topMissingGear && topMissingGear.missing > 0
                    ? `Top gap: ${topMissingGear.short} (${topMissingGear.missing})`
                    : "No open violations"
              }
              icon={<HardHat />}
              tone={critical.length ? "critical" : open.length ? "warn" : undefined}
            />
            <Metric
              label="Active PPE cameras"
              value={`${ready.length} / ${assignedCoverage.length}`}
              detail={`${visibleCoverage.length} total plant cameras`}
              icon={<Video />}
            />
          </div>

          {!observations.length && (
            <div className="ppe-notice">
              <EyeOff size={18} />
              <span>
                No active PPE observations in this plant or filter scope. Check
                camera assignments and model readiness.
              </span>
              <Link to={`${base}/coverage`}>Check cameras &amp; models</Link>
            </div>
          )}

          <div className="ppe-overview-charts">
            <Panel
              title="PPE compliance &amp; violations trend"
              hint="Compliant vs. exceptions over time"
            >
              {metrics.total ? (
                <div className="ppe-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={trendData}
                      margin={{ top: 14, right: 14, left: -18, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="ppeOkGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="var(--ok)" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="var(--ok)" stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="ppeWarnGrad" x1="0" y1="0" x2="0" y2="1">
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
                        dataKey="met"
                        name="Compliant"
                        stroke="var(--ok)"
                        strokeWidth={2}
                        fill="url(#ppeOkGrad)"
                      />
                      <Area
                        type="monotone"
                        isAnimationActive={false}
                        dataKey="exceptions"
                        name="Violations"
                        stroke="var(--warn)"
                        strokeWidth={2}
                        fill="url(#ppeWarnGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="ppe-empty-compact">No trend data in scope.</p>
              )}
            </Panel>

            <Panel
              title="Missing PPE breakdown"
              hint="By protective gear"
            >
              {missingGearPie.length ? (
                <div className="ppe-distribution">
                  <div className="ppe-donut" aria-hidden="true">
                    <ResponsiveContainer width="100%" height={168}>
                      <PieChart>
                        <Pie
                          data={missingGearPie}
                          dataKey="value"
                          nameKey="name"
                          innerRadius="58%"
                          outerRadius="90%"
                          isAnimationActive={false}
                          stroke="var(--surface)"
                          strokeWidth={2}
                        >
                          {missingGearPie.map((entry) => (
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
                      <b>
                        {missingGearPie.reduce((sum, x) => sum + x.value, 0)}
                      </b>
                      <small>missing</small>
                    </span>
                  </div>
                  <dl className="ppe-outcomes">
                    {missingGearPie.map((entry) => (
                      <div key={entry.name}>
                        <dt>
                          <i
                            aria-hidden="true"
                            style={{ background: entry.color }}
                          />
                          {entry.name}
                        </dt>
                        <dd>{entry.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ) : (
                <p className="ppe-empty-compact">
                  No missing PPE items recorded in scope.
                </p>
              )}
            </Panel>
          </div>

          <div className="ppe-dashboard-grid">
            <Panel
              title="PPE gear compliance"
              hint="Adherence by protective item"
            >
              <div className="ppe-gear-cards">
                {gearStats.map((g) => (
                  <div className="ppe-gear-stat" key={g.id}>
                    <div className="ppe-gear-stat-top">
                      <strong>{g.label}</strong>
                      <span className="ppe-mono">{rate(g.rate)}</span>
                    </div>
                    <div className="ppe-track">
                      <i
                        style={{
                          width: `${g.rate ?? 0}%`,
                          background:
                            g.rate !== null && g.rate < 85
                              ? "var(--warn)"
                              : "var(--ok)",
                        }}
                      />
                    </div>
                    <div className="ppe-gear-stat-nums">
                      <span>
                        <b>{g.worn}</b> worn
                      </span>
                      <span className={g.missing ? "ppe-crit-text" : ""}>
                        <b>{g.missing}</b> missing
                      </span>
                      <span className="ppe-top-zone">Gap: {g.topZone}</span>
                    </div>
                  </div>
                ))}
              </div>
            </Panel>

            <Panel
              title="Work area compliance &amp; headcount"
              hint="Click any row to filter"
            >
              <div className="ppe-table-scroll">
                <table className="ppe-table">
                  <thead>
                    <tr>
                      <th>Work area</th>
                      <th>Headcount / cap</th>
                      <th>Adherence</th>
                      <th>Open alerts</th>
                      <th>Top gap</th>
                    </tr>
                  </thead>
                  <tbody>
                    {zoneStats.map((z) => (
                      <tr
                        key={z.zone}
                        className="ppe-row-clickable"
                        onClick={() =>
                          setFilter(
                            "zone",
                            filters.zone === z.zone ? "" : z.zone,
                          )
                        }
                      >
                        <td>
                          <strong>{z.zone}</strong>
                          <small>
                            {z.camerasReady}/{z.camerasTotal} cameras ready
                          </small>
                        </td>
                        <td>
                          <span
                            className={`ppe-mono ${z.crowding ? "ppe-crit-text" : ""}`}
                          >
                            {z.estHeadcount} / {z.capacity}
                          </span>
                          <small>
                            {z.crowding ? "Over limit" : "Normal occupancy"}
                          </small>
                        </td>
                        <td className="ppe-mono">{rate(z.adherence)}</td>
                        <td>
                          <span
                            className={`ppe-status ${z.criticalCases ? "critical" : z.openCases ? "high" : "resolved"}`}
                          >
                            {z.openCases} open
                          </span>
                        </td>
                        <td>{z.topMissing}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          </div>

          <Panel
            title="Recent open violations"
            hint={
              <Link
                to={`${base}/incidents${location.search}`}
                state={location.state}
              >
                All {open.length} open cases <ArrowRight size={13} />
              </Link>
            }
          >
            {priority.length ? (
              <div className="ppe-proof-strip">
                {priority.slice(0, 4).map((item) => (
                  <article className="ppe-proof-card" key={item.id}>
                    <div className="ppe-proof-media-wrap">
                      <PpeProofThumb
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
              <p className="ppe-empty-compact">
                No open violations in this scope.
              </p>
            )}
          </Panel>
        </>
      )}

      {/* =====================================================================
          3. VIOLATIONS & PROOF — Image/Video Capture Proof Gallery + Table
         ===================================================================== */}
      {slug === "incidents" && !loading && !error && (
        <Panel
          title="Violations &amp; capture proof"
          hint={`${filteredCases.length} matching cases`}
        >
          <div className="ppe-case-filters">
            <label>
              Search
              <input
                value={search}
                placeholder="Violation, camera, or zone"
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
              />
            </label>
            <label>
              Type
              <select
                value={type}
                onChange={(e) => {
                  setType(e.target.value);
                  setPage(0);
                }}
              >
                <option value="all">All types</option>
                {["PPE", "Fire / smoke", "Spill"].map((t) => (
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
                aria-label="Proof gallery view"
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
                aria-label="Table list view"
              >
                <List size={15} /> List
              </button>
            </div>
          </div>

          {proofView === "gallery" ? (
            pagedCases.length ? (
              <div className="ppe-proof-gallery">
                {pagedCases.map((item) => {
                  const caseStatus = statusOf(item, local.decisions);
                  return (
                    <article className="ppe-proof-card" key={item.id}>
                      <div className="ppe-proof-media-wrap">
                        <PpeProofThumb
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
                          {item.cameraId} · {cameraNameFor(item.cameraId)} ·{" "}
                          {item.zone}
                        </small>
                        <small className="ppe-mono">
                          {formatIst(item.at)} IST
                        </small>
                        <div className="ppe-proof-card-foot">
                          <span
                            className={`ppe-status ${caseStatus.toLowerCase().replace(" ", "-")}`}
                          >
                            {CASE_STATUS_LABEL[caseStatus]}
                          </span>
                          <button
                            type="button"
                            className="btn ghost"
                            aria-label={`Review ${item.title} on ${item.cameraId}`}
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
                <h3>No matching violations</h3>
                <p>No exceptions match the selected filters.</p>
              </div>
            )
          ) : (
            <div className="ppe-table-scroll">
              <table className="ppe-table">
                <thead>
                  <tr>
                    <th>Snapshot</th>
                    <th>Violation / Hazard</th>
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
                          <PpeProofThumb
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
                        <span
                          className={`ppe-status ${item.severity.toLowerCase()}`}
                        >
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
                          aria-label={`Review ${item.title} on ${item.cameraId}`}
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
                  <h3>No matching violations</h3>
                  <p>No exceptions match the selected filters.</p>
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
            <button
              type="button"
              className="ppe-icon-button"
              disabled={!currentPage}
              onClick={() => setPage(currentPage - 1)}
              aria-label="Previous cases"
            >
              <ChevronLeft size={17} />
            </button>
            <span>
              Page {currentPage + 1} of {maxPage + 1}
            </span>
            <button
              type="button"
              className="ppe-icon-button"
              disabled={currentPage === maxPage}
              onClick={() => setPage(currentPage + 1)}
              aria-label="Next cases"
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </Panel>
      )}

      {/* =====================================================================
          4. ZONES & POLICIES — Zone PPE Matrix & Capacity Limits
         ===================================================================== */}
      {slug === "zones" && !loading && !error && (
        <Panel
          title="Zone detection &amp; PPE checklist"
          hint={
            draft
              ? "Editing — click Save policy when ready"
              : "Choose what PPE and safety hazards are detected in each work area"
          }
        >
          <div className="ppe-section-intro">
            <div className="title-with-info">
              <h2>What to detect in each work area</h2>
              <InfoTooltip
                title="Work area detection checklist"
                description="Select required PPE items, hazard detections (fire/smoke, floor spills), and safe headcount limits for each work area."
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
                      requirements: draft.requirements,
                      zoneHazards: draft.zoneHazards,
                      zoneCapacities: draft.zoneCapacities,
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
                    requirements: structuredClone(requirements),
                    zoneHazards: structuredClone(zoneHazards),
                    zoneCapacities: { ...zoneCapacities },
                  })
                }
              >
                <SlidersHorizontal size={15} /> Edit policies
              </button>
            )}
          </div>

          <div className="ppe-zone-cards">
            {visibleZones.map((z) => {
              const activeGear = draft
                ? (draft.requirements[z] ?? [])
                : (requirements[z] ?? []);
              const activeHazards = draft
                ? (draft.zoneHazards[z] ?? [])
                : (zoneHazards[z] ?? []);
              const cap = draft
                ? (draft.zoneCapacities[z] ?? 12)
                : (zoneCapacities[z] ?? 12);
              const assignedCount = coverage.filter(
                (c) => c.camera.zone === z && c.assigned,
              ).length;

              return (
                <article className="ppe-zone-card" key={z}>
                  <header className="ppe-zone-card-head">
                    <div>
                      <strong>{z}</strong>
                      <small>{assignedCount} assigned cameras</small>
                    </div>
                    <div className="ppe-zone-limit">
                      <span>Safe limit</span>
                      {draft ? (
                        <input
                          type="number"
                          min={1}
                          max={200}
                          aria-label={`${z}: Safe occupancy limit`}
                          value={cap}
                          onChange={(e) => {
                            const val = Math.max(
                              1,
                              Math.min(200, Number(e.target.value) || 1),
                            );
                            setDraft({
                              ...draft,
                              zoneCapacities: {
                                ...draft.zoneCapacities,
                                [z]: val,
                              },
                            });
                          }}
                        />
                      ) : (
                        <strong className="ppe-mono">{cap} workers</strong>
                      )}
                    </div>
                  </header>

                  <div className="ppe-zone-checklists">
                    <div className="ppe-check-group">
                      <h3>Required PPE</h3>
                      <div className="ppe-check-list">
                        {GEAR.map((g) => {
                          const checked = activeGear.includes(g.id);
                          return draft ? (
                            <label
                              className={`ppe-check-item ${checked ? "is-checked" : ""}`}
                              key={g.id}
                            >
                              <input
                                type="checkbox"
                                aria-label={`${z}: ${g.label} required`}
                                checked={checked}
                                onChange={(e) =>
                                  setDraft({
                                    ...draft,
                                    requirements: {
                                      ...draft.requirements,
                                      [z]: e.target.checked
                                        ? [...(draft.requirements[z] ?? []), g.id]
                                        : (draft.requirements[z] ?? []).filter(
                                            (id) => id !== g.id,
                                          ),
                                    },
                                  })
                                }
                              />
                              <span>{g.label}</span>
                            </label>
                          ) : (
                            <div
                              className={`ppe-check-item ${checked ? "is-checked" : ""}`}
                              key={g.id}
                            >
                              {checked ? (
                                <Check size={14} className="ppe-check-on" aria-hidden="true" />
                              ) : (
                                <span className="ppe-check-dot" aria-hidden="true" />
                              )}
                              <span>{g.label}</span>
                              <small>{checked ? "Detecting" : "Off"}</small>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="ppe-check-group">
                      <h3>Hazard &amp; safety detections</h3>
                      <div className="ppe-check-list">
                        {HAZARDS.map((h) => {
                          const checked = activeHazards.includes(h.id);
                          return draft ? (
                            <label
                              className={`ppe-check-item ${checked ? "is-checked" : ""}`}
                              key={h.id}
                            >
                              <input
                                type="checkbox"
                                aria-label={`${z}: ${h.label} detection`}
                                checked={checked}
                                onChange={(e) =>
                                  setDraft({
                                    ...draft,
                                    zoneHazards: {
                                      ...draft.zoneHazards,
                                      [z]: e.target.checked
                                        ? [...(draft.zoneHazards[z] ?? []), h.id]
                                        : (draft.zoneHazards[z] ?? []).filter(
                                            (id) => id !== h.id,
                                          ),
                                    },
                                  })
                                }
                              />
                              <span>{h.label}</span>
                            </label>
                          ) : (
                            <div
                              className={`ppe-check-item ${checked ? "is-checked" : ""}`}
                              key={h.id}
                            >
                              {checked ? (
                                <Check size={14} className="ppe-check-on" aria-hidden="true" />
                              ) : (
                                <span className="ppe-check-dot" aria-hidden="true" />
                              )}
                              <span>{h.label}</span>
                              <small>{checked ? "Detecting" : "Off"}</small>
                            </div>
                          );
                        })}
                      </div>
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
                    requirements: draft.requirements,
                    zoneHazards: draft.zoneHazards,
                    zoneCapacities: draft.zoneCapacities,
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
          5. CAMERAS & MODELS — Model Above + Assigned Cameras + Inline Live View
         ===================================================================== */}
      {slug === "coverage" && !loading && !error && (
        <div className="ppe-coverage-stack">
          <div className="ppe-configuration">
            <ModuleView
              moduleId="ppe"
              showHeader={false}
              showAssignedCameras={false}
              showBuiltInModels={false}
            />
          </div>

          <Panel
            title="Assigned PPE cameras"
            hint={`${ready.length} of ${assignedCoverage.length} operational · select a camera to watch live detections`}
          >
            {assignedCoverage.length ? (
              <div className="ppe-cameras-split">
                <div className="ppe-cam-grid" role="list" aria-label="Assigned PPE cameras">
                  {assignedCoverage.map((c) => {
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
                          {livePaused ? (
                            <Play size={13} aria-hidden="true" />
                          ) : (
                            <Pause size={13} aria-hidden="true" />
                          )}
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
                        <h3>Enabled PPE classes ({activeCoverage.classes.length})</h3>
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
                No cameras are assigned to PPE &amp; Personnel in this scope.
              </p>
            )}
          </Panel>
        </div>
      )}

      {!TABS.some((tab) => tab.slug === slug) && (
        <section className="ppe-empty">
          <h2>Section not found</h2>
          <Link to={base}>Return to PPE &amp; Personnel dashboard</Link>
        </section>
      )}


      {/* =====================================================================
          REVIEW & CAPTURE PROOF DIALOG
         ===================================================================== */}
      {selected && (() => {
        const selectedStatus = statusOf(selected, local.decisions);
        const solved = selectedStatus === "Resolved";
        const notSolved =
          selectedStatus === "New" || selectedStatus === "Acknowledged";
        const falseAlarm = selectedStatus === "False positive";

        return (
        <PpeDialog
          title="Violation capture proof &amp; response"
          close={() => setSelected(null)}
        >
          <div className="ppe-dialog-body">
            <div className="ppe-dialog-media">
              <PpeProofViewer
                item={selected}
                cameraName={cameraNameFor(selected.cameraId)}
              />

              {selected.observation && (
                <div className="ppe-observation-items">
                  {GEAR.filter((g) =>
                    requirements[selected.zone]?.includes(g.id),
                  ).map((g) => (
                    <div key={g.id}>
                      <span>{g.label}</span>
                      <b className={selected.observation!.gear[g.id]}>
                        {selected.observation!.gear[g.id] === "unknown"
                          ? "Not assessable"
                          : selected.observation!.gear[g.id] === "missing"
                            ? "Not observed"
                            : "Observed worn"}
                      </b>
                    </div>
                  ))}
                </div>
              )}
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
                  {selected.zone} · {selected.cameraId} (
                  {cameraNameFor(selected.cameraId)}) · {formatIst(selected.at)} IST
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
                      selected.type === "PPE"
                        ? "ppe"
                        : selected.type === "Fire / smoke"
                          ? "fire"
                          : "spill",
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
                      {entry.escalatedTo ? ` → Escalated: ${entry.escalatedTo}` : ""}
                    </strong>
                    <small>
                      {formatIst(entry.at)} IST
                      {entry.actionTag ? ` · ${entry.actionTag}` : ""}
                    </small>
                    <p>{entry.note || "Marked as not solved."}</p>
                  </div>
                ))}
                {!local.decisions[selected.id]?.length && (
                  <p>No review actions recorded yet.</p>
                )}
              </div>
            </div>
          </div>
        </PpeDialog>
        );
      })()}

    </div>
  );
}

function Metric({
  label,
  value,
  detail,
  icon,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  detail: string;
  icon: React.ReactNode;
  tone?: string;
}) {
  return (
    <article className={`ppe-metric ${tone ?? ""}`}>
      <div>
        <span>{label}</span>
        {icon}
      </div>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}
