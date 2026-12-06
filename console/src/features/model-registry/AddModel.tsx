import { useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  Cpu,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  INFERENCE_KINDS,
  RESOLVED_MODULES,
  SHIPPABLE,
  modelCost,
  type InferenceKindId,
  type Licence,
  type ModelStatus,
} from "@/registry";
import { notify } from "@/lib/notifications";
import { services } from "@/services";
import type { ClassDef, ModelDefinition } from "@/domain/model";
import { validateDefinition } from "@/domain/validate";
import { InfoTooltip } from "@/components/InfoTooltip";
import { LicenceTag, Panel, Tag } from "@/components/primitives";
import "../ppe/ppe.css";
import "./registry.css";

export const modelSlug = (text: string) =>
  text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const slugClassId = (text: string) =>
  text
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "");

const LICENCE_OPTIONS: { value: Licence; label: string }[] = [
  { value: "apache-2.0", label: "Apache-2.0 (Shippable)" },
  { value: "mit", label: "MIT (Shippable)" },
  { value: "bsd-3-clause", label: "BSD-3-Clause (Shippable)" },
  { value: "cc-by-4.0", label: "CC BY 4.0 (Shippable)" },
  { value: "agpl-3.0", label: "AGPL-3.0 (Restricted)" },
  { value: "research-only", label: "Research only (Restricted)" },
  { value: "unknown", label: "Unlicensed" },
];

/**
 * Redesigned dedicated full-page model registration workspace (/site/:siteId/registry/new).
 */
export function AddModel() {
  const { siteId = "" } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();

  const registryPath = `/site/${siteId}/registry`;
  return <ModelRegistration
    backLink={<Link className="md-back-link" to={registryPath} state={state}><ArrowLeft size={14} /> Back to Model registry</Link>}
    onCancel={() => navigate(registryPath, { state })}
    onSaved={model => navigate(`${registryPath}/models/${encodeURIComponent(model.id)}`, { state })}
  />;
}

export function ModelRegistration({ backLink, onCancel, onSaved, onBusyChange }: {
  backLink?: ReactNode;
  onCancel: () => void;
  onSaved: (model: ModelDefinition) => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const [name, setName] = useState("");
  const [version, setVersion] = useState("");
  const [kind, setKind] = useState<InferenceKindId | "">("");
  const [status, setStatus] = useState<ModelStatus | "">("");
  const [licence, setLicence] = useState<Licence | "">("");
  const [arch, setArch] = useState("");
  const [note, setNote] = useState("");
  const [mainModuleId, setMainModuleId] = useState<string | undefined>(undefined);
  const [weights, setWeights] = useState("");
  const [onnx, setOnnx] = useState("");
  const [engine, setEngine] = useState("");
  const [host, setHost] = useState("");
  const [classes, setClasses] = useState<ClassDef[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const modelId = modelSlug(name);
  const needsClasses =
    status !== "absent" && kind !== "geometric-rule" && kind !== "tracker-rule";

  const cleanedClasses: ClassDef[] = classes
    .filter((item) => item.id.trim() || item.label.trim())
    .map((item) => ({
      ...item,
      id: item.id.trim() || slugClassId(item.label) || "class",
      label: item.label.trim(),
    }));

  const definition: ModelDefinition | undefined = kind && status && licence ? {
    id: modelId,
    name: name.trim(),
    version: version.trim() || "1.0.0",
    kind,
    arch: arch.trim() || undefined,
    note: note.trim() || undefined,
    artefacts: {
      weights: weights.trim() || undefined,
      onnx: onnx.trim() || undefined,
      engine: engine.trim() || undefined,
      host: host.trim() || undefined,
    },
    moduleIds: mainModuleId ? [mainModuleId] : [],
    classes: cleanedClasses,
    parameters: [],
    outputs: [],
    requires: {},
    licence,
    status,
  } : undefined;

  const errors = definition ? validateDefinition(definition) : [];
  if (!kind) errors.push("Choose an inference runtime kind.");
  if (!status) errors.push("Choose an operational status.");
  if (!licence) errors.push("Choose a commercial licence.");
  if (!modelId) errors.push("Enter a model name with at least one letter or number.");

  const shippable = licence && SHIPPABLE[licence];
  const runtime = kind ? INFERENCE_KINDS[kind] : undefined;
  const estCost = !kind || status === "absent" ? null : modelCost({ kind });

  const patchClass = (index: number, patch: Partial<ClassDef>) =>
    setClasses((prev) =>
      prev.map((item, at) => (at === index ? { ...item, ...patch } : item)),
    );

  const submit = async () => {
    if (!definition || busy || errors.length) return;
    setBusy(true);
    onBusyChange?.(true);
    setError("");
    try {
      const saved = await services.models.saveDefinition(definition, {
        createOnly: true,
      });
      notify("success", `Model ${saved.name} registered in this browser.`);
      onSaved(saved);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not register this model.",
      );
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  };

  return (
    <div className="ppe-workspace">
      {backLink && <div className="md-back-row">{backLink}</div>}

      <header className="ppe-heading">
        <div>
          <div className="ppe-title-row">
            <h1>Register new model</h1>
          </div>
          <p className="ppe-muted" style={{ margin: "4px 0 0", fontSize: 12.5 }}>
            Add an AI model or rule to the fleet catalog with its architecture, licence,
            artefacts, and class vocabulary.
          </p>
        </div>

        <div className="ppe-heading-actions">
          <InfoTooltip
            title="Register Model"
            description="Registers the model metadata and class schema into the registry. Camera assignment and plant configuration continue to live inside Control Room."
            align="end"
          />
          <button type="button" className="btn ghost" disabled={busy} onClick={onCancel}>Cancel</button>
          <button
            type="button"
            className="btn"
            disabled={busy || errors.length > 0}
            onClick={() => void submit()}
          >
            <Check size={14} /> {busy ? "Registering…" : "Register model"}
          </button>
        </div>
      </header>

      <div className="ppe-metrics" aria-label="New model summary preview">
        <article className={`ppe-metric ${licence ? (shippable && status !== "absent" ? "accent" : "warn") : ""}`}>
          <div>
            <span>Licence preview</span>
            {licence && (shippable ? <ShieldCheck /> : <ShieldAlert />)}
          </div>
          <strong>
            {licence === "unknown" ? "Unlicensed" : licence.toUpperCase()}
          </strong>
          <small>
            {licence && (shippable
              ? "Commercial-safe for production shipping"
              : "Blocked or non-commercial licence")}
          </small>
        </article>

        <article className="ppe-metric">
          <div>
            <span>Generated ID slug</span>
            <Cpu />
          </div>
          <strong className="ppe-mono" style={{ fontSize: 17 }}>
            {modelId}
          </strong>
          <small>{runtime?.name}</small>
        </article>

        <article className="ppe-metric">
          <div>
            <span>Estimated GPU cost</span>
            <Cpu />
          </div>
          <strong>{estCost !== null ? `${estCost.toFixed(2)}%` : ""}</strong>
          <small>{estCost !== null && "Baseline per camera-frame at 1 fps"}</small>
        </article>

        <article className="ppe-metric">
          <div>
            <span>Classes &amp; modules</span>
            <Plus />
          </div>
          <strong>
            {cleanedClasses.length > 0 && `${cleanedClasses.length} ${cleanedClasses.length === 1 ? "class" : "classes"}`}
          </strong>
          <small>
            {mainModuleId
              ? `Module: ${RESOLVED_MODULES.find((m) => m.id === mainModuleId)?.name ?? mainModuleId}`
              : mainModuleId === "" ? "Standalone (no main module)" : ""}
          </small>
        </article>
      </div>

      <div className="md-config-split">
        <Panel
          title="Model identity, licence &amp; build artefacts"
          hint="Core registry catalog specification"
        >
          <div className="md-edit-grid">
            <div className="md-edit-2col">
              <label className="md-field">
                Model name
                <input
                  placeholder="e.g. Pallet crack detector"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label className="md-field">
                Version
                <input
                  placeholder="e.g. 1.0.0"
                  value={version}
                  onChange={(e) => setVersion(e.target.value)}
                />
              </label>
            </div>

            <div className="md-edit-2col">
              <label className="md-field">
                Operational status
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as ModelStatus)}
                >
                  <option value="">Select status</option>
                  <option value="exported">Ready to deploy (exported)</option>
                  <option value="deployed">Running (deployed)</option>
                  <option value="trained">Needs export (trained)</option>
                  <option value="degraded">Degraded</option>
                  <option value="absent">Not built (absent)</option>
                </select>
              </label>
              <label className="md-field">
                Commercial licence
                <select
                  value={licence}
                  onChange={(e) => setLicence(e.target.value as Licence)}
                >
                  <option value="">Select licence</option>
                  {LICENCE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="md-edit-2col">
              <label className="md-field">
                Architecture
                <input
                  placeholder="e.g. RF-DETR-Nano · 384px"
                  value={arch}
                  onChange={(e) => setArch(e.target.value)}
                />
              </label>
              <label className="md-field">
                Inference runtime kind
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as InferenceKindId)}
                >
                  <option value="">Select runtime kind</option>
                  {Object.values(INFERENCE_KINDS).map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="md-field">
              Registry note
              <textarea
                rows={2}
                placeholder="Training notes, licence restrictions, or handoff context"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>

            <div className="md-field">
              <span>Main module (one sub-model belongs to one module only)</span>
              <div className="md-modules-grid" role="radiogroup" aria-label="Main module">
                {RESOLVED_MODULES.map((mod) => {
                  const checked = mainModuleId === mod.id;
                  return (
                    <label
                      key={mod.id}
                      className={`ppe-check-item ${checked ? "is-checked" : ""}`}
                    >
                      <input
                        type="radio"
                        name="mainModuleId"
                        checked={checked}
                        onChange={() => setMainModuleId(mod.id)}
                      />
                      <span>{mod.name}</span>
                    </label>
                  );
                })}
                <label
                  className={`ppe-check-item ${mainModuleId === "" ? "is-checked" : ""}`}
                >
                  <input
                    type="radio"
                    name="mainModuleId"
                    checked={mainModuleId === ""}
                    onChange={() => setMainModuleId("")}
                  />
                  <span>Standalone (no module)</span>
                </label>
              </div>
            </div>

            <div className="md-edit-2col">
              <label className="md-field">
                Weights checkpoint
                <input
                  placeholder="e.g. runs/d1/best.pt"
                  value={weights}
                  onChange={(e) => setWeights(e.target.value)}
                />
              </label>
              <label className="md-field">
                ONNX export
                <input
                  placeholder="e.g. onnx/model.onnx"
                  value={onnx}
                  onChange={(e) => setOnnx(e.target.value)}
                />
              </label>
            </div>

            <div className="md-edit-2col">
              <label className="md-field">
                TensorRT engine
                <input
                  placeholder="e.g. model_fp16.engine"
                  value={engine}
                  onChange={(e) => setEngine(e.target.value)}
                />
              </label>
              <label className="md-field">
                Compute host
                <input
                  placeholder="e.g. 192.168.6.61"
                  value={host}
                  onChange={(e) => setHost(e.target.value)}
                />
              </label>
            </div>
          </div>
        </Panel>

        <div className="md-right-stack">
          <Panel
            title="Supported detection classes"
            hint={
              needsClasses
                ? "Add at least one output class label"
                : "Optional for rule / unbuilt entries"
            }
          >
            <div className="md-edit-grid">
              {classes.map((item, idx) => (
                <div className="md-class-edit-row" key={idx}>
                  <input
                    aria-label={`Class ${idx + 1} label`}
                    placeholder="Class label (e.g. No helmet)"
                    value={item.label}
                    onChange={(e) =>
                      patchClass(idx, {
                        label: e.target.value,
                        id: slugClassId(e.target.value),
                      })
                    }
                  />
                  <select
                    aria-label={`Class ${idx + 1} severity`}
                    value={item.severity}
                    onChange={(e) =>
                      patchClass(idx, {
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
                    aria-label={`Remove class ${idx + 1}`}
                    onClick={() =>
                      setClasses((prev) => prev.filter((_, at) => at !== idx))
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
                  setClasses((prev) => [
                    ...prev,
                    {
                      id: "",
                      label: "",
                      severity: "warning",
                      defaultThreshold: 0.5,
                      enabled: true,
                    },
                  ])
                }
              >
                <Plus size={14} /> Add detection class
              </button>
            </div>
          </Panel>

          <Panel
            title="Registration summary"
            hint="Verify before adding to catalog"
          >
            <div className="md-artefacts-list">
              <div className="md-artefact-row">
                <span>Runtime I/O</span>
                <code>
                  {runtime && `${runtime.consumes} → ${runtime.emits}`}
                </code>
              </div>
              <div className="md-artefact-row">
                <span>Badge preview</span>
                <div className="reg-badges">
                  {status && <Tag kind={status === "absent" ? "unbuilt" : "ready"}>{status}</Tag>}
                  {licence === "unknown" ? (
                    <Tag kind="unbuilt">Unlicensed</Tag>
                  ) : (
                    licence && <LicenceTag licence={licence} />
                  )}
                </div>
              </div>
              {error && (
                <p className="ppe-error" role="alert">
                  {error}
                </p>
              )}
              {(name || kind || status || licence) && errors.length > 0 && (
                <p className="ppe-muted" style={{ fontSize: 12, margin: 0 }}>
                  {errors[0]}
                </p>
              )}
              <div className="ppe-policy-save" style={{ padding: "8px 0 0" }}>
                <button type="button" className="btn ghost" disabled={busy} onClick={onCancel}>Cancel</button>
                <button
                  type="button"
                  className="btn"
                  disabled={busy || errors.length > 0}
                  onClick={() => void submit()}
                >
                  <Check size={14} /> {busy ? "Registering…" : "Register model"}
                </button>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
