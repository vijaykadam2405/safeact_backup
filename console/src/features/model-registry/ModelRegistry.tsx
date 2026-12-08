import { realWorkspace } from '@/auth/workspace'
import { useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  Cpu,
  LayoutGrid,
  List,
  PackageCheck,
  PackageX,
  Plus,
  Search,
  Server,
  ShieldCheck,
} from "lucide-react";
import {
  INFERENCE_KINDS,
  MODELS,
  RESOLVED_MODULES,
  SHIPPABLE,
  modelCost,
  type Artefacts,
  type InferenceKindId,
  type Licence,
  type ModelStatus,
} from "@/registry";
import { InfoTooltip } from "@/components/InfoTooltip";
import { LicenceTag, Panel, Tag } from "@/components/primitives";
import {
  useAssignments,
  useModelDefinitions,
  useModelInstances,
} from "@/hooks/data";
import { useSession } from "@/auth/SessionProvider";
import { useConsole } from "@/state/console";
import { exportCsv } from "@/features/anpr/export";
import "../ppe/ppe.css";
import "./registry.css";

/** Operator-facing state labels. Accuracy/mAP are never displayed in the UI. */
const STATE_LABEL: Record<ModelStatus, string> = {
  deployed: "Running",
  exported: "Ready to deploy",
  trained: "Needs export",
  degraded: "Degraded",
  absent: "Not built",
};

const STATE_CLASS: Record<ModelStatus, string> = {
  deployed: "resolved",
  exported: "resolved",
  trained: "acknowledged",
  degraded: "critical",
  absent: "false-positive",
};

const usedByModules = new Map<string, { id: string; name: string }[]>();
for (const mod of RESOLVED_MODULES) {
  for (const cap of mod.capabilities) {
    for (const id of cap.requires) {
      const list = usedByModules.get(id) ?? [];
      if (!list.some((item) => item.id === mod.id)) {
        list.push({ id: mod.id, name: mod.name });
      }
      usedByModules.set(id, list);
    }
  }
}

interface EnrichedModel {
  id: string;
  name: string;
  kind: InferenceKindId;
  arch: string;
  classes: string[];
  status: ModelStatus;
  licence: Licence;
  shippable: boolean;
  cost: number | null;
  modules: { id: string; name: string }[];
  artefacts?: Artefacts;
  note?: string;
  assignedCameraIds: string[];
  plantEnabled: boolean;
}

type RegistryTab = "usable" | "all" | "absent" | "kinds";

export function ModelRegistry() {
  const { siteId = "" } = useParams();
  const { state } = useLocation();
  const { can } = useSession();
  const { plant } = useConsole();

  const definitions = useModelDefinitions();
  const instances = useModelInstances(siteId);
  const assignments = useAssignments(siteId);

  const [tab, setTab] = useState<RegistryTab>("usable");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [licenceFilter, setLicenceFilter] = useState("all");

  const canManage = can(siteId, "operations.manage");


  const enriched = useMemo<EnrichedModel[]>(() => {
    const instanceMap = new Map(
      (instances.data ?? []).map((inst) => [inst.modelId, inst]),
    );
    const camsByModel = new Map<string, Set<string>>();
    for (const asg of assignments.data ?? []) {
      const [, modelId] = asg.instanceId.split(":");
      const id = modelId || asg.instanceId;
      const set = camsByModel.get(id) ?? new Set<string>();
      set.add(asg.cameraId);
      camsByModel.set(id, set);
    }

    const baseRows =
      definitions.data?.map((def) => {
        const builtIn = realWorkspace ? undefined : MODELS.find((item) => item.id === def.id);
        const rawModList = def.moduleIds.length
          ? def.moduleIds
              .map((mid) => {
                const found = RESOLVED_MODULES.find((m) => m.id === mid);
                return found ? { id: found.id, name: found.name } : null;
              })
              .filter((x): x is { id: string; name: string } => Boolean(x))
          : (usedByModules.get(def.id) ?? []);
        const modList = rawModList.slice(0, 1);
        return {
          id: def.id,
          name: def.name,
          kind: def.kind,
          arch: def.arch ?? builtIn?.arch ?? `${def.kind} · v${def.version}`,
          classes: def.classes.map((c) => c.id),
          status: def.status,
          licence: def.licence,
          costOverride: def.costOverride ?? builtIn?.costOverride,
          modules: modList,
          artefacts: def.artefacts ?? builtIn?.artefacts,
          note: def.note ?? builtIn?.note,
        };
      }) ??
      (realWorkspace ? [] : MODELS).map((m) => ({
        id: m.id,
        name: m.name,
        kind: m.kind,
        arch: m.arch,
        classes: m.classes,
        status: m.status,
        licence: m.licence,
        costOverride: m.costOverride,
        modules: (usedByModules.get(m.id) ?? []).slice(0, 1),
        artefacts: m.artefacts,
        note: m.note,
      }));

    return baseRows.map((row) => {
      const inst = instanceMap.get(row.id);
      const camSet = camsByModel.get(row.id);
      const assignedCameraIds = camSet ? [...camSet].sort() : [];
      const cost =
        row.status === "absent"
          ? null
          : modelCost({ kind: row.kind, costOverride: row.costOverride });
      return {
        id: row.id,
        name: row.name,
        kind: row.kind,
        arch: row.arch,
        classes: row.classes,
        status: row.status,
        licence: row.licence,
        shippable: SHIPPABLE[row.licence],
        cost,
        modules: row.modules,
        artefacts: row.artefacts,
        note: row.note,
        assignedCameraIds,
        plantEnabled: Boolean(inst?.enabled ?? assignedCameraIds.length > 0),
      };
    });
  }, [definitions.data, instances.data, assignments.data]);

  const usableModels = useMemo(
    () => enriched.filter((m) => m.status !== "absent"),
    [enriched],
  );
  const absentModels = useMemo(
    () => enriched.filter((m) => m.status === "absent"),
    [enriched],
  );
  const shippableReady = useMemo(
    () => usableModels.filter((m) => m.shippable && m.status !== "degraded"),
    [usableModels],
  );
  const armedAtPlant = useMemo(
    () =>
      usableModels.filter(
        (m) => m.assignedCameraIds.length > 0 || m.plantEnabled,
      ),
    [usableModels],
  );
  const blockedOrRestricted = useMemo(
    () => usableModels.filter((m) => !m.shippable || m.status === "degraded"),
    [usableModels],
  );

  const visibleModels = useMemo(() => {
    const pool =
      tab === "usable"
        ? usableModels
        : tab === "absent"
          ? absentModels
          : enriched;
    const q = search.trim().toLowerCase();

    return pool.filter((m) => {
      if (moduleFilter !== "all" && !m.modules.some((mod) => mod.id === moduleFilter)) {
        return false;
      }
      if (statusFilter !== "all" && m.status !== statusFilter) {
        return false;
      }
      if (licenceFilter === "shippable" && !m.shippable) return false;
      if (licenceFilter === "restricted" && m.shippable) return false;
      if (!q) return true;
      return [
        m.name,
        m.id,
        m.arch,
        INFERENCE_KINDS[m.kind].name,
        m.note ?? "",
        ...m.classes,
        ...m.modules.map((mod) => mod.name),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [
    tab,
    usableModels,
    absentModels,
    enriched,
    moduleFilter,
    statusFilter,
    licenceFilter,
    search,
  ]);

  const exportRegistryCsv = () => {
    exportCsv(`safeact-${siteId || "fleet"}-model-registry.csv`, [
      ["SafeAct Model Registry Inventory", plant?.city ?? siteId],
      [],
      [
        "Model ID",
        "Name",
        "Inference Kind",
        "Architecture",
        "State",
        "Licence",
        "Shippable",
        "Cost (% GPU/cam-fps)",
        "Classes",
        "Modules",
        "Assigned Cameras",
        "Weights",
        "ONNX",
        "TensorRT Engine",
        "Note",
      ],
      ...visibleModels.map((m) => [
        m.id,
        m.name,
        INFERENCE_KINDS[m.kind].name,
        m.arch,
        STATE_LABEL[m.status],
        m.licence,
        m.shippable ? "Yes" : "No",
        m.cost !== null ? m.cost.toFixed(2) : "-",
        String(m.classes.length),
        m.modules.map((mod) => mod.name).join("; ") || "Unused",
        m.assignedCameraIds.join(", ") || "None",
        m.artefacts?.weights ?? "",
        m.artefacts?.onnx ?? "",
        m.artefacts?.engine ?? "",
        m.note ?? "",
      ]),
    ]);
  };

  const runningCount = usableModels.filter((m) => m.status === "deployed").length;
  const exportedCount = usableModels.filter((m) => m.status === "exported").length;
  const trainedCount = usableModels.filter((m) => m.status === "trained").length;

  return (
    <div className="ppe-workspace">
      <header className="ppe-heading">
        <div>
          <div className="ppe-title-row">
            <h1>Model registry</h1>
          </div>
          <p className="ppe-muted" style={{ margin: "4px 0 0", fontSize: 12.5 }}>
            {usableModels.length} models with artifacts or rules · {absentModels.length}{" "}
            unbuilt · {blockedOrRestricted.length} restricted or degraded
          </p>
        </div>
        <div className="ppe-heading-actions">
          <InfoTooltip
            title="MLOps Model & Rule Registry"
            description="Central catalog tracking inference architectures, commercial licence shippability, ONNX/TensorRT export state, per-frame GPU compute cost, and live camera assignments."
            align="end"
          />
          <button type="button" className="btn ghost" onClick={exportRegistryCsv}>
            <ArrowDownToLine size={15} /> Export CSV
          </button>
          {canManage && (
            <Link className="btn primary" to="new">
              <Plus size={15} aria-hidden="true" /> Add model
            </Link>
          )}
        </div>
      </header>

      <div className="ppe-metrics" aria-label="Registry summary metrics">
        <article className="ppe-metric accent">
          <div>
            <span>Shippable &amp; usable</span>
            <ShieldCheck />
          </div>
          <strong>{shippableReady.length}</strong>
          <small>
            {runningCount} running · {exportedCount} ONNX ready · {trainedCount} needs
            export
          </small>
        </article>

        <article className="ppe-metric">
          <div>
            <span>Armed at {plant?.city ?? siteId}</span>
            <Cpu />
          </div>
          <strong>{armedAtPlant.length}</strong>
          <small>
            Models assigned to {assignments.data?.length ?? 0} camera pipelines
          </small>
        </article>

        <article className={`ppe-metric ${blockedOrRestricted.length > 0 ? "warn" : ""}`}>
          <div>
            <span>Restricted / degraded</span>
            <AlertTriangle />
          </div>
          <strong>{blockedOrRestricted.length}</strong>
          <small>Blocked by non-commercial licence or domain drift</small>
        </article>

        <article className="ppe-metric">
          <div>
            <span>Missing / not built</span>
            <PackageX />
          </div>
          <strong>{absentModels.length}</strong>
          <small>Capabilities waiting on model training or porting</small>
        </article>
      </div>

      <nav className="reg-tabs" aria-label="Registry sections">
        <button
          type="button"
          className={tab === "usable" ? "active" : ""}
          onClick={() => setTab("usable")}
        >
          <span>Usable models</span>
          <span className="reg-tab-count">{usableModels.length}</span>
        </button>
        <button
          type="button"
          className={tab === "all" ? "active" : ""}
          onClick={() => setTab("all")}
        >
          <span>All entries</span>
          <span className="reg-tab-count">{enriched.length}</span>
        </button>
        <button
          type="button"
          className={tab === "absent" ? "active" : ""}
          onClick={() => setTab("absent")}
        >
          <span>Missing / unbuilt</span>
          <span className="reg-tab-count">{absentModels.length}</span>
        </button>
        <button
          type="button"
          className={tab === "kinds" ? "active" : ""}
          onClick={() => setTab("kinds")}
        >
          <span>Inference runtimes</span>
          <span className="reg-tab-count">
            {Object.keys(INFERENCE_KINDS).length}
          </span>
        </button>
      </nav>

      {tab !== "kinds" ? (
        <Panel
          title={
            tab === "usable"
              ? "Deployable models & geometric rules"
              : tab === "absent"
                ? "Unbuilt models blocking module capabilities"
                : "Complete model & capability inventory"
          }
          hint={`${visibleModels.length} showing · cost is % of one appliance per camera-frame`}
        >
          <div className="reg-toolbar">
            <label className="reg-search">
              Search models
              <span className="reg-search-wrap">
                <Search size={14} aria-hidden="true" />
                <input
                  type="search"
                  aria-label="Search model registry"
                  placeholder="Search by model, ID, detection class, module, or architecture"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </span>
            </label>

            <label className="reg-filter-field">
              Module
              <select
                value={moduleFilter}
                onChange={(e) => setModuleFilter(e.target.value)}
              >
                <option value="all">All modules</option>
                {RESOLVED_MODULES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="reg-filter-field">
              State
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All states</option>
                <option value="deployed">Running</option>
                <option value="exported">Ready to deploy</option>
                <option value="trained">Needs export</option>
                <option value="degraded">Degraded</option>
                <option value="absent">Not built</option>
              </select>
            </label>

            <label className="reg-filter-field">
              Licence
              <select
                value={licenceFilter}
                onChange={(e) => setLicenceFilter(e.target.value)}
              >
                <option value="all">All licences</option>
                <option value="shippable">Shippable (commercial)</option>
                <option value="restricted">Restricted / unlicensed</option>
              </select>
            </label>

            <div className="ppe-view-toggle" role="group" aria-label="Display layout">
              <button
                type="button"
                className={viewMode === "cards" ? "active" : ""}
                onClick={() => setViewMode("cards")}
              >
                <LayoutGrid size={15} /> Cards
              </button>
              <button
                type="button"
                className={viewMode === "table" ? "active" : ""}
                onClick={() => setViewMode("table")}
              >
                <List size={15} /> Table
              </button>
            </div>
          </div>

          {visibleModels.length || viewMode === "table" ? (
            viewMode === "cards" ? (
              <div className="reg-cards-grid">
                {visibleModels.map((m) => {
                  const isAbsent = m.status === "absent";
                  return (
                    <article
                      className={`reg-card ${isAbsent ? "is-absent" : ""}`}
                      key={m.id}
                    >
                      <div className="reg-card-top">
                        <div className="reg-badges">
                          <span className={`ppe-status ${STATE_CLASS[m.status]}`}>
                            {STATE_LABEL[m.status]}
                          </span>
                          {m.licence === "unknown" ? (
                            <Tag kind="unbuilt">Unlicensed</Tag>
                          ) : (
                            <LicenceTag licence={m.licence} />
                          )}
                        </div>
                        {m.assignedCameraIds.length > 0 && (
                          <span className="ppe-status resolved">
                            {m.assignedCameraIds.length} cam
                            {m.assignedCameraIds.length === 1 ? "" : "s"}
                          </span>
                        )}
                      </div>

                      <div className="reg-title-block">
                        {canManage ? (
                          <Link
                            className="reg-title-link"
                            state={state}
                            to={`/site/${siteId}/registry/models/${encodeURIComponent(m.id)}`}
                          >
                            {m.name}
                          </Link>
                        ) : (
                          <strong>{m.name}</strong>
                        )}
                        <span className="reg-subtitle">
                          {m.arch} · {INFERENCE_KINDS[m.kind].name}
                        </span>
                      </div>

                      {m.note && <p className="reg-note">{m.note}</p>}

                      <div className="reg-meta-group">
                        <span className="reg-meta-label">Used by modules</span>
                        <div className="reg-chip-row">
                          {m.modules.length ? (
                            m.modules.map((mod) => (
                              <span key={mod.id} className="reg-mod-chip">
                                {mod.name}
                              </span>
                            ))
                          ) : (
                            <span className="ppe-muted">Unused / standalone</span>
                          )}
                        </div>
                      </div>

                      {m.classes.length > 0 && (
                        <div className="reg-meta-group">
                          <span className="reg-meta-label">
                            Classes ({m.classes.length})
                          </span>
                          <div className="reg-chip-row">
                            {m.classes.slice(0, 4).map((cls) => (
                              <span key={cls} className="reg-chip">
                                {cls.replace(/_/g, " ")}
                              </span>
                            ))}
                            {m.classes.length > 4 && (
                              <span className="reg-chip">
                                +{m.classes.length - 4} more
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      <div className="reg-card-foot">
                        <div className="reg-pipeline" aria-label="Artefact stages">
                          <span
                            className={`reg-stage ${m.artefacts?.weights ? "ready" : ""}`}
                          >
                            Weights
                          </span>
                          <span
                            className={`reg-stage ${m.artefacts?.onnx ? "ready" : ""}`}
                          >
                            ONNX
                          </span>
                          <span
                            className={`reg-stage ${m.artefacts?.engine ? "ready" : ""}`}
                          >
                            TRT
                          </span>
                        </div>

                        <div style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
                          <span className="reg-cost">
                            {m.cost !== null ? `${m.cost.toFixed(2)}% GPU` : "—"}
                          </span>
                          {canManage && (
                            <Link
                              className="ppe-text-button"
                              state={state}
                              to={`/site/${siteId}/registry/models/${encodeURIComponent(m.id)}`}
                            >
                              View specs <ArrowRight size={12} />
                            </Link>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="ppe-table-scroll">
                <table className="ppe-table">
                  <thead>
                    <tr>
                      <th>Model &amp; Architecture</th>
                      <th>Runtime Kind</th>
                      <th>Modules</th>
                      <th>Classes</th>
                      <th>Artefacts</th>
                      <th>Cost %</th>
                      <th>Licence</th>
                      <th>State</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleModels.map((m) => (
                      <tr key={m.id}>
                        <td>
                          {canManage ? (
                            <Link
                              state={state}
                              to={`/site/${siteId}/registry/models/${encodeURIComponent(m.id)}`}
                            >
                              <strong>{m.name}</strong>
                            </Link>
                          ) : (
                            <strong>{m.name}</strong>
                          )}
                          <small>{m.arch}</small>
                        </td>
                        <td>{INFERENCE_KINDS[m.kind].name}</td>
                        <td>
                          {m.modules.map((mod) => mod.name).join(", ") || (
                            <span className="ppe-muted">unused</span>
                          )}
                        </td>
                        <td className="ppe-mono">
                          {m.classes.length || "—"}
                        </td>
                        <td>
                          <div className="reg-pipeline">
                            <span className={`reg-stage ${m.artefacts?.weights ? "ready" : ""}`}>
                              W
                            </span>
                            <span className={`reg-stage ${m.artefacts?.onnx ? "ready" : ""}`}>
                              ONNX
                            </span>
                            <span className={`reg-stage ${m.artefacts?.engine ? "ready" : ""}`}>
                              TRT
                            </span>
                          </div>
                        </td>
                        <td className="ppe-mono">
                          {m.cost !== null ? m.cost.toFixed(2) : "—"}
                        </td>
                        <td>
                          {m.licence === "unknown" ? (
                            <Tag kind="unbuilt">unlicensed</Tag>
                          ) : (
                            <LicenceTag licence={m.licence} />
                          )}
                        </td>
                        <td>
                          <span className={`ppe-status ${STATE_CLASS[m.status]}`}>
                            {STATE_LABEL[m.status]}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : (
            <div className="ppe-empty">
              <PackageCheck size={26} />
              <h3>No matching models</h3>
              <p>Try clearing filters or switching to All entries.</p>
            </div>
          )}
        </Panel>
      ) : (
        <Panel
          title="Inference pipeline stages"
          hint="Supported stage architectures, I/O contracts, and baseline compute cost"
        >
          <div className="reg-kinds-grid">
            {Object.values(INFERENCE_KINDS).map((k) => (
              <article className="reg-kind-card" key={k.id}>
                <div className="reg-kind-head">
                  <strong>{k.name}</strong>
                  <span className="reg-cost">
                    <Server size={12} style={{ marginRight: 4, verticalAlign: "-1px" }} />
                    {k.baseCost.toFixed(2)}% base GPU
                  </span>
                </div>
                <div className="reg-kind-io">
                  <span className="reg-chip">consumes: {k.consumes}</span>
                  <ArrowRight size={12} aria-hidden="true" />
                  <span className="reg-chip">emits: {k.emits}</span>
                </div>
                <p className="reg-kind-note">{k.note}</p>
              </article>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}
