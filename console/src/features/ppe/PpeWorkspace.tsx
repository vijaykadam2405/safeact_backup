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
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  HardHat,
  Info,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  Video,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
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
import { ModuleView } from "@/features/modules/ModuleView";
import { exportCsv } from "@/features/anpr/export";
import {
  buildCases,
  buildObservations,
  coverageFor,
  defaultRequirements,
  GEAR,
  inScope,
  isOpen,
  readLocalState,
  SNAPSHOT,
  statusOf,
  summarize,
  trend,
  type CaseStatus,
  type Filters,
  type LocalState,
  type Requirements,
  type SafetyCase,
} from "./data";
import "./ppe.css";

const time = (at: string) =>
  new Date(at).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
const rate = (value: number | null) => (value === null ? "—" : `${value}%`);
const TABS = [
  { slug: "dashboard", label: "Safety overview" },
  { slug: "incidents", label: "Exceptions & response" },
  { slug: "zones", label: "Zones & requirements" },
  { slug: "coverage", label: "Monitoring coverage" },
  { slug: "configuration", label: "Model configuration" },
];
function ProtectionFigure() {
  return (
    <svg
      className="ppe-person"
      viewBox="0 0 170 240"
      role="img"
      aria-label="Illustrated worker wearing a helmet, high-visibility vest, gloves and safety footwear"
    >
      <circle
        cx="85"
        cy="37"
        r="22"
        fill="var(--surface-3)"
        stroke="var(--ink-3)"
      />
      <path
        d="M60 29a25 25 0 0 1 50 0v8H60z"
        fill="var(--accent-wash)"
        stroke="var(--accent)"
        strokeWidth="2"
      />
      <path d="M55 37h60M85 6v23" stroke="var(--accent)" strokeWidth="3" />
      <path
        d="M65 66L40 82l-16 60 16 5 15-44v55h60v-55l15 44 16-5-16-60-25-16"
        fill="var(--surface-2)"
        stroke="var(--ink-3)"
      />
      <path
        d="M65 67l20 15 20-15 9 89H56z"
        fill="var(--accent-wash)"
        stroke="var(--accent)"
        strokeWidth="2"
      />
      <path
        d="M67 72v80m36-80v80M57 116h56m-56 13h56"
        stroke="var(--accent)"
        strokeWidth="4"
      />
      <path d="M85 83v70" stroke="var(--ink-3)" />
      <path
        d="M55 159l4 57h20l6-53 6 53h20l4-57"
        fill="var(--surface-3)"
        stroke="var(--ink-3)"
      />
      <path
        d="M58 216h22v13H49v-8zm32 0h23l9 5v8H90z"
        fill="var(--accent-wash)"
        stroke="var(--accent)"
      />
      <path
        d="M24 144l16 5-2 15-13 1-6-9zm106 5 16-5 5 12-6 9-13-1z"
        fill="var(--accent-wash)"
        stroke="var(--accent)"
      />
      <path
        d="M111 21h43m-40 75h40m-20 60h20m-33 67h33"
        stroke="var(--line)"
        strokeDasharray="3 3"
      />
    </svg>
  );
}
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
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function PpeWorkspace() {
  const { siteId = "" } = useParams(),
    { plant, enabled } = useConsole(),
    { session, can } = useSession(),
    location = useLocation();
  const cameras = useCameras(siteId),
    assignments = useAssignments(siteId),
    definitions = useModelDefinitions();
  useEffect(() => {
    const refresh = () => {
      cameras.reload();
      assignments.reload();
      definitions.reload();
    };
    window.addEventListener("safeact:cameras-changed", refresh);
    return () => window.removeEventListener("safeact:cameras-changed", refresh);
  }, [cameras.reload, assignments.reload, definitions.reload]);
  const [params, setParams] = useSearchParams();
  const key = `safeact:ppe-dashboard:v1:${siteId}`;
  const [local, setLocal] = useState<LocalState>(() =>
    readLocalState(readJson(key, {})),
  );
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === key || event.key === null)
        setLocal(readLocalState(readJson(key, {})));
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [key]);
  const [message, setMessage] = useState(""),
    [selected, setSelected] = useState<SafetyCase | null>(null),
    [help, setHelp] = useState(false),
    [note, setNote] = useState(""),
    [dialogError, setDialogError] = useState("");
  const [search, setSearch] = useState(""),
    [severity, setSeverity] = useState("all"),
    [status, setStatus] = useState("open"),
    [type, setType] = useState("all"),
    [page, setPage] = useState(0);
  const [draft, setDraft] = useState<Requirements | null>(null),
    [reason, setReason] = useState("");
  const base = `/site/${siteId}/module/ppe`,
    slug =
      location.pathname.slice(base.length).replace(/^\/+|\/+$/g, "") ||
      "dashboard";
  const zones = useMemo(
    () => [...new Set((cameras.data ?? []).map((c) => c.zone))].sort(),
    [cameras.data],
  );
  const requirements = { ...defaultRequirements(zones), ...local.requirements };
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
  const observations = allObservations.filter((o) => inScope(o, filters)),
    metrics = summarize(observations, requirements);
  const cases = buildCases(
    allObservations,
    coverage,
    requirements,
    flags,
  ).filter((item) => inScope(item, filters));
  const open = cases.filter((item) => isOpen(statusOf(item, local.decisions)));
  const critical = open.filter((item) => item.severity === "Critical");
  const visibleCoverage = coverage.filter(
    (c) =>
      (!filters.zone || c.camera.zone === filters.zone) &&
      (!filters.camera || c.camera.id === filters.camera),
  );
  const assignedCoverage = visibleCoverage.filter((c) => c.assigned),
    ready = assignedCoverage.filter((c) => c.available);
  const priority = [...open].sort(
    (a, b) =>
      ["Critical", "High", "Medium"].indexOf(a.severity) -
        ["Critical", "High", "Medium"].indexOf(b.severity) ||
      Date.parse(b.at) - Date.parse(a.at),
  );
  const filteredCases = cases.filter(
    (item) =>
      (severity === "all" || item.severity === severity) &&
      (status === "all" ||
        (status === "open" && isOpen(statusOf(item, local.decisions))) ||
        statusOf(item, local.decisions) === status) &&
      (type === "all" || item.type === type) &&
      `${item.id} ${item.title} ${item.cameraId} ${item.zone}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const maxPage = Math.max(0, Math.ceil(filteredCases.length / 10) - 1),
    currentPage = Math.min(page, maxPage);
  const editable = can(siteId, "operations.manage");
  const loading = cameras.loading || assignments.loading || definitions.loading;
  const error = cameras.error || assignments.error || definitions.error;
  const persist = (next: LocalState) => {
    setLocal(next);
    setMessage(
      writeJson(key, next)
        ? "Saved in this browser."
        : "Browser storage unavailable. This change lasts for this session only.",
    );
  };
  const setFilter = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    if (name === "zone") next.delete("camera");
    setParams(next);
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
      setDialogError(
        "Add a verification note or corrective action before closing this case.",
      );
      return;
    }
    persist({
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
    });
    setNote("");
    setDialogError("");
  };
  const exportReport = () =>
    exportCsv(`safeact-${siteId}-ppe-${filters.period}.csv`, [
      [
        "SafeAct PPE report",
        "DEMO — synthetic observations; not a statutory compliance report",
      ],
      ["Plant", plant?.city ?? siteId],
      ["Snapshot (IST)", time(SNAPSHOT)],
      ["Window", filters.period],
      ["Zone", filters.zone || "All"],
      ["Camera", filters.camera || "All"],
      ["Person-events", metrics.total],
      ["Fully assessable events", metrics.assessable],
      ["Requirements met", metrics.met],
      ["Observed adherence %", metrics.adherence ?? "Not assessable"],
      ["Events with visibility gaps", metrics.unknown],
      [],
      [
        "Case ID",
        "Time (IST)",
        "Camera",
        "Zone",
        "Type",
        "Observation",
        "Severity",
        "Review status",
        "Latest note",
      ],
      ...filteredCases.map((item) => [
        item.id,
        time(item.at),
        item.cameraId,
        item.zone,
        item.type,
        item.title,
        item.severity,
        statusOf(item, local.decisions),
        local.decisions[item.id]?.at(-1)?.note ?? "",
      ]),
    ]);
  const caseTable = (rows: SafetyCase[], compact = false) => (
    <div className="ppe-table-scroll">
      <table className="ppe-table">
        <thead>
          <tr>
            <th>Observation</th>
            <th>Area / camera</th>
            <th>Priority</th>
            {!compact && <th>Time · IST</th>}
            <th>Status</th>
            <th>
              <span className="ppe-sr-only">Review case</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((item) => (
            <tr key={item.id}>
              <td>
                <strong>{item.title}</strong>
                <small>{item.type}</small>
              </td>
              <td>
                {item.zone}
                <small>
                  {item.cameraId} ·{" "}
                  {cameras.data?.find((c) => c.id === item.cameraId)?.name}
                </small>
              </td>
              <td>
                <span className={`ppe-status ${item.severity.toLowerCase()}`}>
                  {item.severity}
                </span>
              </td>
              {!compact && <td className="ppe-mono">{time(item.at)}</td>}
              <td>
                <span
                  className={`ppe-status ${statusOf(item, local.decisions).toLowerCase().replace(" ", "-")}`}
                >
                  {statusOf(item, local.decisions)}
                </span>
              </td>
              <td>
                <button
                  className="ppe-icon-button"
                  aria-label={`Review ${item.title} on ${item.cameraId}`}
                  onClick={() => openCase(item)}
                >
                  <ArrowRight size={17} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && (
        <div className="ppe-empty">
          <CheckCheck size={26} />
          <h3>No matching exceptions</h3>
          <p>
            {loading
              ? "Loading sample data…"
              : "No observations match these filters. This does not certify that the area is safe."}
          </p>
        </div>
      )}
    </div>
  );
  return (
    <div className="ppe-workspace">
      <div className="ppe-heading">
        <div>
          <span className="ppe-eyebrow">Safety operations / {plant?.city}</span>
          <h1>PPE &amp; Personnel</h1>
          <p>
            A clear view of protective equipment, exposed areas and the actions
            that need attention.
          </p>
        </div>
        <div className="ppe-heading-actions">
          <button
            className="ppe-icon-button"
            aria-label="How PPE metrics are calculated"
            onClick={() => setHelp(true)}
          >
            <Info size={19} />
          </button>
          <button
            className="btn"
            onClick={exportReport}
            disabled={loading || Boolean(error)}
          >
            <ArrowDownToLine size={15} /> Export report
          </button>
        </div>
      </div>
      <div className="ppe-demo">
        <span>
          <span className="ppe-demo-badge">DEMO</span> Sample snapshot ·{" "}
          {time(SNAPSHOT)} IST
        </span>
        <span>Camera streams and inference are not connected.</span>
      </div>
      <nav className="ppe-tabs" aria-label="PPE sections">
        {TABS.map((tab) => (
          <NavLink
            key={tab.slug}
            className={slug === tab.slug ? "active" : ""}
            to={`${base}/${tab.slug}${params.size ? "?" + params.toString() : ""}`}
          >
            {tab.label}
            {tab.slug === "incidents" && open.length > 0 && (
              <span>{open.length}</span>
            )}
          </NavLink>
        ))}
      </nav>
      {slug !== "configuration" && (
        <div className="ppe-filters">
          <label>
            Observation window
            <select
              value={filters.period}
              onChange={(e) => setFilter("period", e.target.value)}
            >
              <option value="shift">Shift A · 06:00–14:00</option>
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
          <button className="ppe-text-button" onClick={() => setParams({})}>
            Reset filters
          </button>
          <span className="ppe-filter-note">
            All times IST · counts are person-events, not unique workers
          </span>
        </div>
      )}
      {error && (
        <div className="ppe-notice" role="alert">
          <AlertTriangle size={18} />
          <span>{error}</span>
          <button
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
          Loading PPE coverage and sample observations…
        </p>
      )}
      {!loading && !error && slug !== "configuration" && (
        <>
          <div className="ppe-metrics">
            <Metric
              label="Observed PPE adherence"
              value={rate(metrics.adherence)}
              detail={`${metrics.met} / ${metrics.assessable} fully assessable events`}
              icon={<ShieldCheck />}
              tone="accent"
            />
            <Metric
              label="Person-events observed"
              value={metrics.total.toLocaleString()}
              detail="Repeat visits can create multiple events"
              icon={<Users />}
            />
            <Metric
              label="Open PPE exceptions"
              value={open.filter((item) => item.type === "PPE").length}
              detail="Awaiting review or corrective action"
              icon={<HardHat />}
              tone="warn"
            />
            <Metric
              label="Visibility needs review"
              value={metrics.unknown}
              detail="Partial views excluded from adherence"
              icon={<EyeOff />}
            />
            <Metric
              label="Critical hazard signals"
              value={critical.length}
              detail="Unresolved fire / smoke observations"
              icon={<AlertTriangle />}
              tone={critical.length ? "critical" : undefined}
            />
          </div>
          {!observations.length && (
            <div className="ppe-notice">
              <EyeOff size={19} />
              <span>
                No assessable sample activity in this scope. Check camera
                assignments, camera state and enabled person detection.
              </span>
              <Link to={`${base}/coverage`}>Check coverage</Link>
            </div>
          )}
        </>
      )}
      {slug === "dashboard" && !loading && !error && (
        <>
          <div className="ppe-overview-grid">
            <Panel title="Protection snapshot" hint="Required items only">
              <div className="ppe-protection">
                <ProtectionFigure />
                <div className="ppe-gear-list">
                  {GEAR.map((g) => {
                    const required = observations.filter((o) =>
                        requirements[o.zone]?.includes(g.id),
                      ),
                      assessable = required.filter(
                        (o) => o.gear[g.id] !== "unknown",
                      ),
                      worn = assessable.filter(
                        (o) => o.gear[g.id] === "worn",
                      ).length;
                    const pct = assessable.length
                      ? Math.round((worn / assessable.length) * 100)
                      : null;
                    return (
                      <div className="ppe-gear" key={g.id}>
                        <div>
                          <span>{g.short}</span>
                          <strong>{rate(pct)}</strong>
                        </div>
                        <div className="ppe-track">
                          <i style={{ width: `${pct ?? 0}%` }} />
                        </div>
                        <small>
                          {required.length
                            ? `${worn} worn · ${required.length - assessable.length} not assessable`
                            : "Not required in this example policy"}
                        </small>
                      </div>
                    );
                  })}
                </div>
              </div>
              <p className="ppe-panel-foot">
                Visibility checks are essential: an obscured item is unknown,
                not proof of missing PPE.
              </p>
            </Panel>
            <Panel
              title="Needs attention first"
              hint={
                <Link to={`${base}/incidents${location.search}`}>
                  View all <ArrowRight size={13} />
                </Link>
              }
            >
              {critical.length > 0 && (
                <div className="ppe-priority-note">
                  <AlertTriangle size={18} />
                  <div>
                    <strong>
                      {critical.length} critical hazard signals awaiting action
                    </strong>
                    <span>
                      Verify the area and follow the plant emergency procedure.
                    </span>
                  </div>
                </div>
              )}
              {caseTable(priority.slice(0, 4), true)}
              <div className="ppe-response-strip">
                <span>
                  <b>
                    {
                      cases.filter(
                        (c) => statusOf(c, local.decisions) === "Acknowledged",
                      ).length
                    }
                  </b>{" "}
                  acknowledged
                </span>
                <span>
                  <b>
                    {
                      cases.filter(
                        (c) => statusOf(c, local.decisions) === "Resolved",
                      ).length
                    }
                  </b>{" "}
                  resolved
                </span>
                <span>
                  <b>
                    {ready.length}/{assignedCoverage.length}
                  </b>{" "}
                  assigned cameras sample-ready
                </span>
              </div>
            </Panel>
          </div>
          <div className="ppe-analysis-grid">
            <Panel
              title="Shift safety trend"
              hint="Mutually exclusive person-event outcomes"
            >
              <div className="ppe-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={trend(observations, requirements, filters.period)}
                    margin={{ top: 18, right: 14, left: -22, bottom: 0 }}
                  >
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
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar
                      isAnimationActive={false}
                      dataKey="met"
                      name="Requirements met"
                      stackId="events"
                      fill="var(--accent)"
                    />
                    <Bar
                      isAnimationActive={false}
                      dataKey="exceptions"
                      name="Potential exceptions"
                      stackId="events"
                      fill="var(--warn)"
                    />
                    <Bar
                      isAnimationActive={false}
                      dataKey="unknown"
                      name="Not assessable / no policy"
                      stackId="events"
                      fill="var(--surface-3)"
                      radius={[3, 3, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>
            <Panel
              title="Work areas to review"
              hint="Compare exposure, then investigate"
            >
              <div className="ppe-zone-watch">
                {zones
                  .filter((z) => !filters.zone || z === filters.zone)
                  .map((z) => {
                    const summary = summarize(
                        observations.filter((o) => o.zone === z),
                        requirements,
                      ),
                      active = open.filter((c) => c.zone === z).length;
                    return (
                      <button key={z} onClick={() => setFilter("zone", z)}>
                        <span className="ppe-zone-icon">
                          {z.slice(0, 2).toUpperCase()}
                        </span>
                        <span>
                          <strong>{z}</strong>
                          <small>
                            {summary.total} person-events · {active} open cases
                          </small>
                        </span>
                        <span className="ppe-zone-rate">
                          {rate(summary.adherence)}
                          <small>observed adherence</small>
                        </span>
                        <ChevronRight size={15} />
                      </button>
                    );
                  })}
              </div>
              <p className="ppe-panel-foot">
                No camera data means unknown coverage. A quiet feed is not an
                all-clear.
              </p>
            </Panel>
          </div>
          <div className="ppe-bottom-note">
            <ShieldCheck size={19} />
            <span>
              <strong>Safety decisions need context.</strong> Visual PPE checks
              support site supervision. They cannot verify equipment fit,
              certification, task suitability or respirator protection.
            </span>
            <button className="ppe-text-button" onClick={() => setHelp(true)}>
              Metric definitions
            </button>
          </div>
        </>
      )}
      {slug === "incidents" && !loading && !error && (
        <Panel
          title="Exceptions & response"
          hint={`${filteredCases.length} matching observations`}
        >
          <div className="ppe-case-filters">
            <label>
              Search
              <input
                value={search}
                placeholder="Observation, camera or area"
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
              Priority
              <select
                value={severity}
                onChange={(e) => {
                  setSeverity(e.target.value);
                  setPage(0);
                }}
              >
                <option value="all">All priorities</option>
                {["Critical", "High", "Medium"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Review status
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(0);
                }}
              >
                <option value="open">All open cases</option>
                <option value="all">All statuses</option>
                {["New", "Acknowledged", "Resolved", "False positive"].map(
                  (s) => (
                    <option key={s}>{s}</option>
                  ),
                )}
              </select>
            </label>
          </div>
          {caseTable(
            filteredCases.slice(currentPage * 10, currentPage * 10 + 10),
          )}
          <div className="ppe-pagination">
            <span>
              {filteredCases.length ? currentPage * 10 + 1 : 0}–
              {Math.min((currentPage + 1) * 10, filteredCases.length)} of{" "}
              {filteredCases.length}
            </span>
            <button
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
      {slug === "zones" && !loading && !error && (
        <Panel
          title="PPE requirements by work area"
          hint={
            draft
              ? "Unsaved policy changes"
              : "Example policy · EHS review required"
          }
        >
          <div className="ppe-section-intro">
            <div>
              <h2>The right protection for the task.</h2>
              <p>
                These example requirements are not a legal checklist. Use your
                plant hazard assessment to decide which items apply. Gloves,
                shields and masks are task-dependent.
              </p>
            </div>
            <button
              className="btn"
              disabled={!editable}
              onClick={() => {
                setDraft(structuredClone(requirements));
                setReason("");
              }}
            >
              <SlidersHorizontal size={15} /> Edit requirements
            </button>
          </div>
          <div className="ppe-table-scroll">
            <table className="ppe-table ppe-requirements">
              <thead>
                <tr>
                  <th>Work area</th>
                  {GEAR.map((g) => (
                    <th key={g.id}>{g.short}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {zones
                  .filter((z) => !filters.zone || z === filters.zone)
                  .map((z) => (
                    <tr key={z}>
                      <td>
                        <strong>{z}</strong>
                        <small>
                          {
                            coverage.filter(
                              (c) => c.camera.zone === z && c.assigned,
                            ).length
                          }{" "}
                          assigned PPE cameras
                        </small>
                      </td>
                      {GEAR.map((g) => (
                        <td key={g.id}>
                          {draft ? (
                            <label className="ppe-policy-check">
                              <input
                                type="checkbox"
                                aria-label={`${z}: ${g.label} required`}
                                checked={Boolean(draft[z]?.includes(g.id))}
                                onChange={(e) =>
                                  setDraft({
                                    ...draft,
                                    [z]: e.target.checked
                                      ? [...(draft[z] ?? []), g.id]
                                      : (draft[z] ?? []).filter(
                                          (id) => id !== g.id,
                                        ),
                                  })
                                }
                              />
                              <span>
                                {draft[z]?.includes(g.id)
                                  ? "Required"
                                  : "Not required"}
                              </span>
                            </label>
                          ) : requirements[z]?.includes(g.id) ? (
                            <span className="ppe-required">
                              <Check size={13} /> Required
                            </span>
                          ) : (
                            <span className="ppe-muted">Task assessment</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          {draft && (
            <form
              className="ppe-policy-save"
              onSubmit={(e) => {
                e.preventDefault();
                if (!editable || !reason.trim()) return;
                persist({
                  ...local,
                  requirements: draft,
                  policyHistory: [
                    ...local.policyHistory,
                    {
                      at: new Date().toISOString(),
                      actor: session!.name,
                      reason: reason.trim(),
                      requirements: draft,
                    },
                  ],
                });
                setDraft(null);
              }}
            >
              <label>
                Assessment reference / reason for change
                <input
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. EHS assessment RA-014, casting operations"
                />
              </label>
              <button type="submit" className="btn">
                Save example policy
              </button>
              <button
                type="button"
                className="ppe-text-button"
                onClick={() => setDraft(null)}
              >
                Cancel
              </button>
            </form>
          )}
          <p className="ppe-panel-foot">
            Changes recalculate this demonstration using the selected
            requirements. They do not approve a real plant policy.{" "}
            {local.policyHistory.length > 0 &&
              `Latest change: ${time(local.policyHistory.at(-1)!.at)} IST · ${local.policyHistory.at(-1)!.actor} · ${local.policyHistory.at(-1)!.reason}`}
          </p>
        </Panel>
      )}
      {slug === "coverage" && !loading && !error && (
        <>
          <Panel
            title="Monitoring coverage"
            hint="Inventory status, not live connectivity"
          >
            <div className="ppe-coverage-summary">
              <Video size={30} />
              <div>
                <h2>
                  {ready.length} of {assignedCoverage.length} assigned PPE
                  cameras sample-ready
                </h2>
                <p>
                  {visibleCoverage.length - assignedCoverage.length} registered
                  cameras have no PPE assignment in this scope. Offline or
                  disabled cameras contribute no observations.
                </p>
              </div>
              <Link className="btn" to={`/site/${siteId}/live?tab=assignment`}>
                Manage assignments <ArrowRight size={14} />
              </Link>
            </div>
            <div className="ppe-table-scroll">
              <table className="ppe-table">
                <thead>
                  <tr>
                    <th>Camera / area</th>
                    <th>Assignment</th>
                    <th>Demo status</th>
                    <th>Assessment</th>
                    <th>Inspect</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleCoverage.map((c) => (
                    <tr key={c.camera.id}>
                      <td>
                        <strong>
                          {c.camera.id} · {c.camera.name}
                        </strong>
                        <small>{c.camera.zone}</small>
                      </td>
                      <td>{c.assigned ? "PPE configured" : "Not assigned"}</td>
                      <td>
                        <span
                          className={`ppe-status ${c.available ? "resolved" : "acknowledged"}`}
                        >
                          {c.camera.status}
                        </span>
                      </td>
                      <td>
                        {c.reason}
                        <small>
                          {c.classes.length} enabled output classes · stream not
                          connected
                        </small>
                      </td>
                      <td>
                        <Link to={`/site/${siteId}/live/camera/${c.camera.id}`}>
                          Camera setup
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!visibleCoverage.length && (
                <p className="ppe-empty">No cameras match this scope.</p>
              )}
            </div>
          </Panel>
          <div className="ppe-notice">
            <EyeOff size={20} />
            <span>
              Body-part gating is degraded in the current registry. Falls and
              work-at-height checks are not built. They are not included as
              active protection in this dashboard.
            </span>
            <Link to={`${base}/configuration`}>Inspect all 8 capabilities</Link>
          </div>
        </>
      )}
      {slug === "configuration" && (
        <div className="ppe-configuration">
          <p className="ppe-notice">
            Existing PPE capabilities, camera assignments and underlying models.
            Catalogue readiness is separate from live connectivity.
          </p>
          <ModuleView moduleId="ppe" />
        </div>
      )}
      {!TABS.some((tab) => tab.slug === slug) && (
        <section className="ppe-empty">
          <h2>PPE page not found</h2>
          <Link to={base}>Return to safety overview</Link>
        </section>
      )}
      {message && (
        <div className="ppe-save-status" role="status">
          {message}
          <button
            className="ppe-icon-button"
            aria-label="Dismiss save status"
            onClick={() => setMessage("")}
          >
            <X size={14} />
          </button>
        </div>
      )}
      {selected && (
        <PpeDialog
          title="Review safety observation"
          close={() => setSelected(null)}
        >
          <div className="ppe-case-heading">
            <span className={`ppe-status ${selected.severity.toLowerCase()}`}>
              {selected.severity}
            </span>
            <span className="ppe-status">
              {statusOf(selected, local.decisions)}
            </span>
            <h3>{selected.title}</h3>
            <p>
              {selected.zone} · {selected.cameraId} · {time(selected.at)} IST
            </p>
          </div>
          <dl className="ppe-case-details">
            <dt>Reference</dt>
            <dd>{selected.id}</dd>
            <dt>Source</dt>
            <dd>Synthetic demonstration · not a live detection</dd>
            <dt>Evidence</dt>
            <dd>No recorded clip is connected to this sample.</dd>
          </dl>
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
          <label className="ppe-note-label">
            Verification note / corrective action
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder="Record what was checked and the action taken."
            />
          </label>
          {dialogError && (
            <p className="ppe-error" role="alert">
              {dialogError}
            </p>
          )}
          <div className="ppe-dialog-actions">
            <button
              className="btn"
              disabled={
                !editable || statusOf(selected, local.decisions) !== "New"
              }
              onClick={() => updateCase("Acknowledged")}
            >
              Acknowledge
            </button>
            <button
              className="btn"
              disabled={
                !editable || !isOpen(statusOf(selected, local.decisions))
              }
              onClick={() => updateCase("Resolved")}
            >
              Resolve
            </button>
            <button
              className="ppe-text-button"
              disabled={
                !editable || !isOpen(statusOf(selected, local.decisions))
              }
              onClick={() => updateCase("False positive")}
            >
              Mark false positive
            </button>
          </div>
          {can(siteId, "evidence.view") && (
            <Link
              className="ppe-evidence-link"
              to={`/site/${siteId}/evidence?category=${selected.type === "PPE" ? "ppe" : selected.type === "Fire / smoke" ? "fire" : "spill"}`}
            >
              Open plant evidence library <ArrowRight size={14} />
            </Link>
          )}
          <div className="ppe-history">
            <h3>Review history</h3>
            {(local.decisions[selected.id] ?? []).map((entry, i) => (
              <div key={i}>
                <strong>
                  {entry.status} · {entry.actor}
                </strong>
                <small>{time(entry.at)} IST</small>
                <p>{entry.note || "Observation acknowledged for review."}</p>
              </div>
            ))}
            {!local.decisions[selected.id]?.length && (
              <p>No local review decisions yet.</p>
            )}
          </div>
        </PpeDialog>
      )}
      {help && (
        <PpeDialog
          title="Understand this safety dashboard"
          close={() => setHelp(false)}
        >
          <div className="ppe-help">
            <h3>Observed PPE adherence</h3>
            <p>
              Person-events where every required item was observed worn, divided
              by events where every required item could be assessed. Unknown
              visibility is excluded; zero assessable events displays a dash,
              never 100%.
            </p>
            <h3>Potential exceptions, not confirmed violations</h3>
            <p>
              Missing-item observations require human review. Visibility gaps
              can overlap potential exceptions. Counts represent repeated
              person-events, not unique employees, attendance or a worker
              performance score.
            </p>
            <h3>Plant requirements come from hazard assessment</h3>
            <p>
              Example zone policies need EHS review. A visible face mask does
              not establish respirator type, fit or protection. Camera
              observations cannot certify equipment suitability.
            </p>
            <h3>Respond and verify</h3>
            <p>
              Acknowledging a case does not resolve it. Resolution and
              false-positive decisions require a note. Decisions are stored
              locally with the actor and time; no emergency signal or
              notification is sent.
            </p>
            <h3>Monitoring boundaries</h3>
            <p>
              No camera connection, model inference or recording is active.
              Degraded body-part gating and unavailable fall/work-at-height
              models are not presented as operational safeguards.
            </p>
            <h3>Research references</h3>
            <a
              href="https://www.hse.gov.uk/ppe/managing-risk-using-ppe.htm"
              target="_blank"
              rel="noreferrer"
            >
              HSE: PPE and hazard assessment
            </a>
            <a
              href="https://www.osha.gov/leading-indicators/"
              target="_blank"
              rel="noreferrer"
            >
              OSHA: proactive safety indicators
            </a>
            <a
              href="https://www.cdc.gov/niosh/hierarchy-of-controls/about/index.html"
              target="_blank"
              rel="noreferrer"
            >
              NIOSH: hierarchy of controls
            </a>
            <p>
              These sources inform the design; this dashboard does not certify
              compliance with Indian or other statutory requirements.
            </p>
          </div>
        </PpeDialog>
      )}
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
