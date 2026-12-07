import { cameraCompatibility } from '@/domain/camera';
import { createInstance } from '@/domain/model';
import { useCameras, useModelDefinitions } from '@/hooks/data';
import { useSession } from '@/auth/SessionProvider';
import { useEffect, useState, type ReactNode } from "react";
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

const DRAFT_STORAGE_KEY = "safeact:draft:add-model";

interface AddModelDraft {
  registeredId?: string;
  selected?: string[];
  name?: string;
  version?: string;
  kind?: InferenceKindId | "";
  status?: ModelStatus | "";
  licence?: Licence | "";
  arch?: string;
  note?: string;
  mainModuleId?: string;
  weights?: string;
  onnx?: string;
  engine?: string;
  host?: string;
  classes?: ClassDef[];
}

function readDraft(key: string): AddModelDraft {
  try {
    const raw = window.sessionStorage?.getItem(key);
    return raw ? (JSON.parse(raw) as AddModelDraft) : {};
  } catch {
    return {};
  }
}

function clearDraft(key: string) {
  try {
    window.sessionStorage?.removeItem(key);
  } catch {
    // ignore storage restriction
  }
}

export function ModelRegistration({ onDirtyChange, plantId, backLink, onCancel, onSaved, onBusyChange }: {
  onDirtyChange?: (value: boolean) => void;
  plantId?: string;
  backLink?: ReactNode;
  onCancel: () => void;
  onSaved: (model: ModelDefinition) => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const { siteId: routeSite } = useParams();
  const { session } = useSession();
  const siteId = plantId ?? routeSite ?? session!.homePlantId;
  const key = `${DRAFT_STORAGE_KEY}:${session!.userId}:${siteId}`;
  const cameras = useCameras(siteId);
  const catalog = useModelDefinitions();
  const [initialDraft] = useState<AddModelDraft>(() => readDraft(key));
  const [name, setName] = useState(initialDraft.name ?? "");
  const [version, setVersion] = useState(initialDraft.version ?? "");
  const [kind, setKind] = useState<InferenceKindId | "">(initialDraft.kind ?? "");
  const [status, setStatus] = useState<ModelStatus | "">(initialDraft.status ?? "");
  const [licence, setLicence] = useState<Licence | "">(initialDraft.licence ?? "");
  const [arch, setArch] = useState(initialDraft.arch ?? "");
  const [note, setNote] = useState(initialDraft.note ?? "");
  const [mainModuleId, setMainModuleId] = useState<string | undefined>(initialDraft.mainModuleId);
  const [weights, setWeights] = useState(initialDraft.weights ?? "");
  const [onnx, setOnnx] = useState(initialDraft.onnx ?? "");
  const [engine, setEngine] = useState(initialDraft.engine ?? "");
  const [host, setHost] = useState(initialDraft.host ?? "");
  const [classes, setClasses] = useState<ClassDef[]>(Array.isArray(initialDraft.classes) ? initialDraft.classes : []);
  const [registeredId, setRegisteredId] = useState(initialDraft.registeredId);
  const registered = catalog.data?.find(model => model.id === registeredId);
  const [selected, setSelected] = useState<string[]>(initialDraft.selected ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const dirty = Boolean(
    mainModuleId || name.trim() || version.trim() || kind || status || licence || arch.trim() || note.trim()
      || weights.trim() || onnx.trim() || engine.trim() || host.trim() || classes.length > 0,
  );

  useEffect(() => { onDirtyChange?.(dirty); return () => onDirtyChange?.(false) }, [dirty, onDirtyChange]);

  useEffect(() => {
    try {
      if (!dirty) {
        window.sessionStorage?.removeItem(key);
        return;
      }
      window.sessionStorage?.setItem(key, JSON.stringify({
        registeredId, selected, name, version, kind, status, licence, arch, note, mainModuleId, weights, onnx, engine, host, classes,
      }));
    } catch {
      // ignore storage restriction
    }
  }, [key, registeredId, selected, dirty, name, version, kind, status, licence, arch, note, mainModuleId, weights, onnx, engine, host, classes]);

  useEffect(() => {
    if (!dirty || busy) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty, busy]);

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
  if (!mainModuleId) errors.push("Choose a category.");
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
      setRegisteredId(saved.id);
      notify("success", `Model ${saved.name} registered in this browser.`);

    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not register this model.",
      );
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  };

  const cancel = () => {
    if (dirty && !window.confirm("Discard registration changes?")) return;
    clearDraft(key);
    onCancel();
  };

  const finish = async () => {
    if (!registered || busy) return;
    setBusy(true);
    onBusyChange?.(true);
    setError("");
    try {
      if (selected.length) {
        const instances = await services.models.listInstances(siteId);
        const instance = instances.find(item => item.modelId === registered.id)
          ?? await services.models.saveInstance({ ...createInstance(registered, siteId), enabled: true });
        await services.cameras.saveAssignmentsBatch(siteId, selected.map(cameraId => ({
          cameraId, instanceId: instance.id, moduleId: registered.moduleIds[0],
          enabledClasses: registered.classes.filter(item => item.enabled).map(item => item.id),
          thresholdOverrides: {},
        })));
      }
      clearDraft(key);
      onSaved(registered);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save camera assignments.");
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  };

  if (registeredId) {
    const eligible = registered ? cameras.data?.filter(camera => cameraCompatibility(camera, registered).ok) ?? [] : [];
    return <section className="ppe-workspace"><h1>3 · Select cameras</h1>
      <h2>{registered?.name}</h2>
      <fieldset disabled={busy}><legend>Configured cameras</legend>
        {eligible.map(camera => <label key={camera.id} className="ppe-check-item">
          <input type="checkbox" checked={selected.includes(camera.id)} onChange={event =>
            setSelected(current => event.target.checked ? [...current, camera.id] : current.filter(id => id !== camera.id))} />
          {camera.name} ({camera.id})
        </label>)}
        {!eligible.length && <p role="status">{cameras.loading || catalog.loading ? "Loading cameras…" : "No eligible cameras"}</p>}
      </fieldset>
      {(error || cameras.error || catalog.error) && <p role="alert">{error || cameras.error || catalog.error}</p>}
      <button type="button" disabled={busy || !registered} onClick={() => void finish()}>
        {selected.length ? "Save camera assignments" : "Finish without cameras"}
      </button>
    </section>;
  }
  return (
    <div className="ppe-workspace">
      {backLink && <div className="md-back-row">{backLink}</div>}

      <header className="ppe-heading">
        <div>
          <div className="ppe-title-row">
            <h1>Register new model</h1>
          </div>

        </div>

        <div className="ppe-heading-actions">
          <InfoTooltip
            title="Register Model"
            description="Choose a category, register the sub-model, then select configured cameras."
            align="end"
          />
          <button type="button" className="btn ghost" disabled={busy} onClick={cancel}>Cancel</button>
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

      <label className="md-field">1 · Category
        <select value={mainModuleId ?? ""} onChange={event => setMainModuleId(event.target.value)}>
          <option value="">Choose category</option>
          {RESOLVED_MODULES.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
      </label>
      {mainModuleId && <>
      <h2>2 · Sub-model details</h2>
      <div className="ppe-metrics" aria-label="New model summary preview">
        <article className={`ppe-metric ${licence ? (shippable && status !== "absent" ? "accent" : "warn") : ""}`}>
          <div>
            <span>Licence preview</span>
            {licence && (shippable ? <ShieldCheck /> : <ShieldAlert />)}
          </div>
          <strong>
            {licence === "unknown" ? "Unlicensed" : licence.toUpperCase()}
          </strong>
          {licence && <InfoTooltip title="Licence preview" description={shippable ? "Commercial use is permitted." : "Commercial use is restricted."} />}
        </article>

        <article className="ppe-metric">
          <div>
            <span>Model ID</span>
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
          {estCost !== null && <InfoTooltip title="Estimated GPU cost" description="Baseline per camera-frame at 1 fps." />}
        </article>

        <article className="ppe-metric">
          <div>
            <span>Classes and category</span>
            <Plus />
          </div>
          <strong>
            {cleanedClasses.length > 0 && `${cleanedClasses.length} ${cleanedClasses.length === 1 ? "class" : "classes"}`}
          </strong>
          <small>
            {mainModuleId
              ? `Category: ${RESOLVED_MODULES.find((m) => m.id === mainModuleId)?.name ?? mainModuleId}`
              : ""}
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
                <p role="alert" className="ppe-error" style={{ fontSize: 12, margin: 0 }}>
                  {errors[0]}
                </p>
              )}
              <div className="ppe-policy-save" style={{ padding: "8px 0 0" }}>
                <button type="button" className="btn ghost" disabled={busy} onClick={cancel}>Cancel</button>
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
      </>}
    </div>
  );
}
