import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Camera,
  Check,
  Cpu,
  Layers,
  Pencil,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import {
  INFERENCE_KINDS,
  MODELS,
  RESOLVED_MODULES,
  SHIPPABLE,
  modelCost,
  type Licence,
  type ModelStatus,
} from "@/registry";
import { useSession } from "@/auth/SessionProvider";
import { services } from "@/services";
import type { ClassDef, ModelDefinition } from "@/domain/model";
import { validateDefinition } from "@/domain/validate";
import { useModelDefinitions, usePlants } from "@/hooks/data";
import { InfoTooltip } from "@/components/InfoTooltip";
import { LicenceTag, Panel, Tag } from "@/components/primitives";
import { EmptyState } from "@/components/KpiTile";
import "../ppe/ppe.css";
import "./registry.css";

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

const LICENCE_OPTIONS: { value: Licence; label: string }[] = [
  { value: "apache-2.0", label: "Apache-2.0 (Shippable)" },
  { value: "mit", label: "MIT (Shippable)" },
  { value: "bsd-3-clause", label: "BSD-3-Clause (Shippable)" },
  { value: "cc-by-4.0", label: "CC BY 4.0 (Shippable)" },
  { value: "agpl-3.0", label: "AGPL-3.0 (Restricted)" },
  { value: "research-only", label: "Research only (Restricted)" },
  { value: "unknown", label: "Unlicensed" },
];

const slugClassId = (text: string) =>
  text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "");

interface PlantDeploymentInfo {
  plantId: string;
  plantName: string;
  city: string;
  enabled: boolean;
  assignedCameraIds: string[];
}

export function ModelDetail() {
  const { siteId = "", modelId } = useParams();
  const { state } = useLocation();
  const { can, isAdmin } = useSession();
  const plants = usePlants();
  const definitions = useModelDefinitions();

  const def = definitions.data?.find((item) => item.id === modelId);
  const builtIn = MODELS.find((item) => item.id === modelId);
  const adminOnly = isAdmin(siteId);

  const [deployments, setDeployments] = useState<PlantDeploymentInfo[]>([]);
  const [deploymentsLoading, setDeploymentsLoading] = useState(true);

  // Admin-only registry metadata edit state (zero thresholds, zero per-plant toggles)
  const [editing, setEditing] = useState(false);
  const [draftDef, setDraftDef] = useState<ModelDefinition | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [toast, setToast] = useState("");

  const loadFleetDeployments = useCallback(async () => {
    if (!def) return;
    setDeploymentsLoading(true);
    try {
      const rows = await Promise.all(
        plants.map(async (p) => {
          const [plantInsts, plantAsgs] = await Promise.all([
            services.models.listInstances(p.id),
            services.cameras.listAssignments(p.id),
          ]);
          const inst = plantInsts.find((item) => item.modelId === def.id);
          const cams = [
            ...new Set(
              plantAsgs
                .filter((a) => {
                  const [, mid] = a.instanceId.split(":");
                  return (mid || a.instanceId) === def.id;
                })
                .map((a) => a.cameraId),
            ),
          ].sort();
          return {
            plantId: p.id,
            plantName: p.name,
            city: p.city,
            enabled: inst ? inst.enabled : cams.length > 0,
            assignedCameraIds: cams,
          };
        }),
      );
      setDeployments(rows);
    } finally {
      setDeploymentsLoading(false);
    }
  }, [def, plants]);

  useEffect(() => {
    void loadFleetDeployments();
  }, [loadFleetDeployments]);

  const effectiveDef = editing && draftDef ? draftDef : def;

  const modulesUsing = useMemo(() => {
    if (!effectiveDef) return [];
    const list = RESOLVED_MODULES.filter(
      (m) =>
        effectiveDef.moduleIds.includes(m.id) ||
        m.capabilities.some((c) => c.requires.includes(effectiveDef.id)),
    );
    return list.slice(0, 1);
  }, [effectiveDef]);

  if (definitions.loading) {
    return (
      <p className="ppe-feedback" role="status">
        Loading model specification…
      </p>
    );
  }
  if (!def || !effectiveDef) {
    return (
      <EmptyState
        title="Model not found"
        action={
          <Link className="btn" to={`/site/${siteId}/registry`} state={state}>
            Back to Model registry
          </Link>
        }
      />
    );
  }

  const arch = effectiveDef.arch ?? builtIn?.arch ?? INFERENCE_KINDS[effectiveDef.kind]?.name;
  const note = effectiveDef.note ?? builtIn?.note;
  const artefacts = effectiveDef.artefacts ?? builtIn?.artefacts;
  const costOverride = effectiveDef.costOverride ?? builtIn?.costOverride;

  const isAbsent = effectiveDef.status === "absent";
  const shippable = SHIPPABLE[effectiveDef.licence];
  const runtime = INFERENCE_KINDS[effectiveDef.kind];
  const cost =
    effectiveDef.status === "absent"
      ? null
      : modelCost({ kind: effectiveDef.kind, costOverride });

  const activeDeployments = deployments.filter(
    (d) => d.enabled || d.assignedCameraIds.length > 0,
  );
  const totalAssignedCameras = deployments.reduce(
    (sum, d) => sum + d.assignedCameraIds.length,
    0,
  );
  const canManage = can(siteId, "operations.manage");

  const startEdit = () => {
    setDraftDef(
      structuredClone({
        ...def,
        arch: def.arch ?? builtIn?.arch ?? "",
        note: def.note ?? builtIn?.note ?? "",
        artefacts: { ...(builtIn?.artefacts ?? {}), ...(def.artefacts ?? {}) },
        costOverride: def.costOverride ?? builtIn?.costOverride,
        moduleIds:
          def.moduleIds.length > 0
            ? def.moduleIds
            : RESOLVED_MODULES.filter((m) =>
                m.capabilities.some((c) => c.requires.includes(def.id)),
              ).map((m) => m.id),
      }),
    );
    setSaveError("");
    setEditing(true);
  };

  const cancelEdit = () => {
    setEditing(false);
    setDraftDef(null);
    setSaveError("");
  };

  const validationErrors = editing && draftDef ? validateDefinition(draftDef) : [];

  const saveEdit = async () => {
    if (!adminOnly || !draftDef || saving) return;
    if (validationErrors.length) {
      setSaveError(validationErrors[0]);
      return;
    }
    setSaving(true);
    setSaveError("");
    try {
      const cleaned: ModelDefinition = {
        ...draftDef,
        name: draftDef.name.trim(),
        version: draftDef.version.trim() || "1.0.0",
        arch: draftDef.arch?.trim() || undefined,
        note: draftDef.note?.trim() || undefined,
        artefacts: {
          weights: draftDef.artefacts?.weights?.trim() || undefined,
          onnx: draftDef.artefacts?.onnx?.trim() || undefined,
          engine: draftDef.artefacts?.engine?.trim() || undefined,
          host: draftDef.artefacts?.host?.trim() || undefined,
        },
        classes: draftDef.classes
          .filter((c) => c.label.trim())
          .map((c) => ({
            ...c,
            id: c.id.trim() || slugClassId(c.label) || "class",
            label: c.label.trim(),
          })),
      };
      await services.models.saveDefinition(cleaned);
      definitions.reload();
      setEditing(false);
      setDraftDef(null);
      setToast("Model registry details updated.");
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Could not update registry details.",
      );
    } finally {
      setSaving(false);
    }
  };

  const patchClassRow = (index: number, patch: Partial<ClassDef>) => {
    if (!draftDef) return;
    setDraftDef({
      ...draftDef,
      classes: draftDef.classes.map((c, idx) => (idx === index ? { ...c, ...patch } : c)),
    });
  };

  return (
    <div className="ppe-workspace">
      <div className="md-back-row">
        <Link className="md-back-link" to={`/site/${siteId}/registry`} state={state}>
          <ArrowLeft size={14} /> Back to Model registry
        </Link>
      </div>

      <header className="ppe-heading">
        <div>
          <div className="ppe-title-row">
            <h1>{effectiveDef.name}</h1>
          </div>
          <div className="md-title-badges">
            <span className={`ppe-status ${STATE_CLASS[effectiveDef.status]}`}>
              {STATE_LABEL[effectiveDef.status]}
            </span>
            {effectiveDef.licence === "unknown" ? (
              <Tag kind="unbuilt">Unlicensed</Tag>
            ) : (
              <LicenceTag licence={effectiveDef.licence} />
            )}
            <span className="ppe-muted" style={{ fontSize: 12.5 }}>
              {arch} · {runtime?.name ?? effectiveDef.kind} · v{effectiveDef.version}
            </span>
          </div>
        </div>

        <div className="ppe-heading-actions">
          <InfoTooltip
            title="Model Registry Reference"
            description="Displays official architecture, licence compliance, artefacts, vocabulary, and current plant deployments. Admins can update registry metadata; camera & plant configuration happens inside Control Room."
            align="end"
          />
          {adminOnly &&
            (editing ? (
              <>
                <button
                  type="button"
                  className="btn ghost"
                  disabled={saving}
                  onClick={cancelEdit}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={saving || validationErrors.length > 0}
                  onClick={() => void saveEdit()}
                >
                  <Check size={14} /> {saving ? "Saving…" : "Save details"}
                </button>
              </>
            ) : (
              <button type="button" className="btn" onClick={startEdit}>
                <Pencil size={14} /> Edit registry details
              </button>
            ))}
          {!editing && canManage && !isAbsent && (
            <Link
              className="btn ghost"
              to={`/site/${siteId}/live?tab=assignment`}
              state={state}
            >
              Configure in Control Room <ArrowRight size={14} />
            </Link>
          )}
        </div>
      </header>

      {!editing && note && (
        <p className="reg-note" style={{ marginBottom: 16 }}>
          {note}
        </p>
      )}

      <div className="ppe-metrics" aria-label="Model specification summary">
        <article className={`ppe-metric ${shippable && !isAbsent ? "accent" : "warn"}`}>
          <div>
            <span>Licence &amp; compliance</span>
            {shippable ? <ShieldCheck /> : <ShieldAlert />}
          </div>
          <strong>
            {effectiveDef.licence === "unknown"
              ? "Unlicensed"
              : effectiveDef.licence.toUpperCase()}
          </strong>
          <small>
            {shippable
              ? "Commercial-safe for production shipping"
              : isAbsent
                ? "Not licensed — model not built yet"
                : "Restricted licence — blocked from shipping"}
          </small>
        </article>

        <article className="ppe-metric">
          <div>
            <span>Active across fleet</span>
            <Building2 />
          </div>
          <strong>
            {deploymentsLoading ? "—" : activeDeployments.length}
            <small> / {deployments.length || plants.length} plants</small>
          </strong>
          <small>
            {totalAssignedCameras} camera pipeline
            {totalAssignedCameras === 1 ? "" : "s"} running
          </small>
        </article>

        <article className="ppe-metric">
          <div>
            <span>Detection vocabulary</span>
            <Layers />
          </div>
          <strong>
            {effectiveDef.classes.length
              ? `${effectiveDef.classes.length} ${
                  effectiveDef.classes.length === 1 ? "class" : "classes"
                }`
              : "Rule / Geometry"}
          </strong>
          <small>
            {modulesUsing.length
              ? `Used by ${modulesUsing.map((m) => m.name).join(", ")}`
              : "Standalone / unassigned"}
          </small>
        </article>

        <article className="ppe-metric">
          <div>
            <span>GPU compute load</span>
            <Cpu />
          </div>
          <strong>{cost !== null ? `${cost.toFixed(2)}%` : "—"}</strong>
          <small>Appliance share per camera-frame at 1 fps</small>
        </article>
      </div>

      {editing && draftDef && adminOnly ? (
        <div className="md-config-split">
          <Panel
            title="Edit model registration details"
            hint="Admin-only · updates identity, status, licence &amp; build artefacts"
          >
            <div className="md-edit-grid">
              <div className="md-edit-2col">
                <label className="md-field">
                  Model name
                  <input
                    value={draftDef.name}
                    onChange={(e) => setDraftDef({ ...draftDef, name: e.target.value })}
                  />
                </label>
                <label className="md-field">
                  Version
                  <input
                    value={draftDef.version}
                    onChange={(e) => setDraftDef({ ...draftDef, version: e.target.value })}
                  />
                </label>
              </div>

              <div className="md-edit-2col">
                <label className="md-field">
                  Operational status
                  <select
                    value={draftDef.status}
                    onChange={(e) =>
                      setDraftDef({ ...draftDef, status: e.target.value as ModelStatus })
                    }
                  >
                    <option value="deployed">Running (deployed)</option>
                    <option value="exported">Ready to deploy (exported)</option>
                    <option value="trained">Needs export (trained)</option>
                    <option value="degraded">Degraded</option>
                    <option value="absent">Not built (absent)</option>
                  </select>
                </label>
                <label className="md-field">
                  Commercial licence
                  <select
                    value={draftDef.licence}
                    onChange={(e) =>
                      setDraftDef({ ...draftDef, licence: e.target.value as Licence })
                    }
                  >
                    {LICENCE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="md-field">
                Architecture
                <input
                  placeholder="e.g. RF-DETR-Nano · 384px"
                  value={draftDef.arch ?? ""}
                  onChange={(e) => setDraftDef({ ...draftDef, arch: e.target.value })}
                />
              </label>

              <label className="md-field">
                Registry note
                <textarea
                  rows={2}
                  placeholder="Domain notes, export guidance, or licence remarks"
                  value={draftDef.note ?? ""}
                  onChange={(e) => setDraftDef({ ...draftDef, note: e.target.value })}
                />
              </label>

              <div className="md-edit-2col">
                <label className="md-field">
                  Weights checkpoint
                  <input
                    value={draftDef.artefacts?.weights ?? ""}
                    onChange={(e) =>
                      setDraftDef({
                        ...draftDef,
                        artefacts: { ...draftDef.artefacts, weights: e.target.value },
                      })
                    }
                  />
                </label>
                <label className="md-field">
                  ONNX export
                  <input
                    value={draftDef.artefacts?.onnx ?? ""}
                    onChange={(e) =>
                      setDraftDef({
                        ...draftDef,
                        artefacts: { ...draftDef.artefacts, onnx: e.target.value },
                      })
                    }
                  />
                </label>
              </div>

              <div className="md-edit-2col">
                <label className="md-field">
                  TensorRT engine
                  <input
                    value={draftDef.artefacts?.engine ?? ""}
                    onChange={(e) =>
                      setDraftDef({
                        ...draftDef,
                        artefacts: { ...draftDef.artefacts, engine: e.target.value },
                      })
                    }
                  />
                </label>
                <label className="md-field">
                  Compute host
                  <input
                    placeholder="e.g. 192.168.6.61"
                    value={draftDef.artefacts?.host ?? ""}
                    onChange={(e) =>
                      setDraftDef({
                        ...draftDef,
                        artefacts: { ...draftDef.artefacts, host: e.target.value },
                      })
                    }
                  />
                </label>
              </div>

              <div className="md-artefact-row">
                <span>Runtime stage (read-only)</span>
                <code>
                  {runtime
                    ? `${runtime.name} (${runtime.consumes} -> ${runtime.emits})`
                    : effectiveDef.kind}
                </code>
              </div>

              <div className="md-artefact-row">
                <span>Modules using this model (read-only)</span>
                <div className="reg-chip-row">
                  {modulesUsing.length ? (
                    modulesUsing.map((mod) => (
                      <span key={mod.id} className="reg-mod-chip">
                        {mod.name}
                      </span>
                    ))
                  ) : (
                    <span className="ppe-muted">Unused / standalone</span>
                  )}
                </div>
              </div>
            </div>
          </Panel>

          <Panel
            title="Edit supported detection classes"
            hint="Vocabulary & default alert severity"
          >
            <div className="md-edit-grid">
              {draftDef.classes.map((cls, idx) => (
                <div className="md-class-edit-row" key={idx}>
                  <input
                    aria-label={`Class ${idx + 1} label`}
                    placeholder="Class label"
                    value={cls.label}
                    onChange={(e) =>
                      patchClassRow(idx, {
                        label: e.target.value,
                        id: slugClassId(e.target.value) || cls.id,
                      })
                    }
                  />
                  <select
                    aria-label={`Class ${idx + 1} severity`}
                    value={cls.severity}
                    onChange={(e) =>
                      patchClassRow(idx, {
                        severity: e.target.value as ClassDef["severity"],
                      })
                    }
                  >
                    <option value="critical">critical</option>
                    <option value="warning">warning</option>
                    <option value="info">info</option>
                  </select>
                  <button
                    type="button"
                    className="btn ghost"
                    aria-label={`Remove class ${cls.label || idx + 1}`}
                    onClick={() =>
                      setDraftDef({
                        ...draftDef,
                        classes: draftDef.classes.filter((_, at) => at !== idx),
                      })
                    }
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}

              <button
                type="button"
                className="btn ghost"
                onClick={() =>
                  setDraftDef({
                    ...draftDef,
                    classes: [
                      ...draftDef.classes,
                      {
                        id: "",
                        label: "",
                        severity: "info",
                        defaultThreshold: 0.5,
                        enabled: true,
                      },
                    ],
                  })
                }
              >
                <Plus size={14} /> Add detection class
              </button>

              {(saveError || validationErrors.length > 0) && (
                <p className="ppe-error" role="alert">
                  {saveError || validationErrors[0]}
                </p>
              )}

              <div className="ppe-policy-save" style={{ padding: "12px 0 0" }}>
                <button
                  type="button"
                  className="btn ghost"
                  disabled={saving}
                  onClick={cancelEdit}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={saving || validationErrors.length > 0}
                  onClick={() => void saveEdit()}
                >
                  <Check size={14} /> {saving ? "Saving…" : "Save details"}
                </button>
              </div>
            </div>
          </Panel>
        </div>
      ) : (
        <div className="md-config-split">
          <Panel
            title="Artefacts &amp; build specification"
            hint="Read-only build and inference specification"
          >
            <div className="md-artefacts-list">
              <div className="md-artefact-row">
                <span>Model ID</span>
                <code>{effectiveDef.id}</code>
              </div>
              <div className="md-artefact-row">
                <span>Architecture</span>
                <code>{arch || "—"}</code>
              </div>
              <div className="md-artefact-row">
                <span>Runtime stage</span>
                <code>
                  {runtime
                    ? `${runtime.name} (${runtime.consumes} -> ${runtime.emits})`
                    : effectiveDef.kind}
                </code>
              </div>
              <div className="md-artefact-row">
                <span>Modules using this model</span>
                <div className="reg-chip-row">
                  {modulesUsing.length ? (
                    modulesUsing.map((mod) => (
                      <Link
                        key={mod.id}
                        to={`/site/${siteId}/module/${mod.id}`}
                        state={state}
                        className="reg-mod-chip"
                        style={{ textDecoration: "none" }}
                      >
                        {mod.name}
                      </Link>
                    ))
                  ) : (
                    <span className="ppe-muted">Unused / standalone</span>
                  )}
                </div>
              </div>
              <div className="md-artefact-row">
                <span>Weights checkpoint</span>
                <code>{artefacts?.weights || "None"}</code>
              </div>
              <div className="md-artefact-row">
                <span>ONNX export</span>
                <code>{artefacts?.onnx || "Not exported"}</code>
              </div>
              <div className="md-artefact-row">
                <span>TensorRT engine</span>
                <code>{artefacts?.engine || "Not compiled"}</code>
              </div>
              <div className="md-artefact-row">
                <span>Compute host</span>
                <code>{artefacts?.host || "—"}</code>
              </div>
            </div>
          </Panel>

          <div className="md-right-stack">
            <Panel
              title="Supported detection classes"
              hint={`${effectiveDef.classes.length} output labels defined in schema`}
            >
              {effectiveDef.classes.length ? (
                <div className="ppe-table-scroll">
                  <table className="ppe-table">
                    <thead>
                      <tr>
                        <th>Class label</th>
                        <th>Default severity</th>
                      </tr>
                    </thead>
                    <tbody>
                      {effectiveDef.classes.map((item) => (
                        <tr key={item.id}>
                          <td className="ppe-mono">
                            <strong>{item.label}</strong>
                          </td>
                          <td>
                            <span
                              className={`ppe-status ${
                                item.severity === "critical"
                                  ? "critical"
                                  : item.severity === "warning"
                                    ? "acknowledged"
                                    : "resolved"
                              }`}
                            >
                              {item.severity}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="ppe-empty-compact">
                  Rule or geometric model — emits structured readings, scales, or event
                  alerts without class labels.
                </p>
              )}
            </Panel>

            <Panel
              title="Current fleet usage"
              hint="Managed inside Control Room → Assignment"
            >
              {deploymentsLoading ? (
                <p className="ppe-empty-compact">Loading fleet deployments…</p>
              ) : (
                <div className="md-artefacts-list">
                  {deployments.map((row) => (
                    <div className="md-artefact-row" key={row.plantId}>
                      <div>
                        <strong>{row.plantName}</strong>
                        <small
                          style={{ display: "block", color: "var(--ink-3)", fontSize: 11 }}
                        >
                          {row.city}
                        </small>
                      </div>
                      <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                        {row.assignedCameraIds.length > 0 ? (
                          <span className="ppe-status resolved">
                            <Camera size={11} style={{ marginRight: 4 }} />
                            {row.assignedCameraIds.join(", ")}
                          </span>
                        ) : row.enabled ? (
                          <span className="ppe-status acknowledged">Enabled · 0 cams</span>
                        ) : (
                          <span className="ppe-muted">Not deployed</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </div>
        </div>
      )}

      {toast && (
        <div className="ppe-save-status" role="status">
          {toast}
          <button
            type="button"
            className="ppe-icon-button"
            aria-label="Dismiss status message"
            onClick={() => setToast("")}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
