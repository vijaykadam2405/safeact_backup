import { realWorkspace } from '@/auth/workspace'
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  Camera,
  Cpu,
  Layers,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import {
  INFERENCE_KINDS,
  MODELS,
  RESOLVED_MODULES,
  SHIPPABLE,
  modelCost,
  type ModelStatus,
} from "@/registry";
import { services } from "@/services";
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
  const plants = usePlants();
  const definitions = useModelDefinitions();

  const def = definitions.data?.find((item) => item.id === modelId);
  const builtIn = realWorkspace ? undefined : MODELS.find((item) => item.id === modelId);

  const [deployments, setDeployments] = useState<PlantDeploymentInfo[]>([]);
  const [deploymentsLoading, setDeploymentsLoading] = useState(true);
  const [deploymentsError, setDeploymentsError] = useState("");
  const deploymentGenRef = useRef(0);

  const loadFleetDeployments = useCallback(async () => {
    if (!def) return;
    const gen = ++deploymentGenRef.current;
    setDeploymentsLoading(true);
    setDeploymentsError("");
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
      if (gen === deploymentGenRef.current) setDeployments(rows);
    } catch (err) {
      if (gen === deploymentGenRef.current) {
        setDeploymentsError(
          err instanceof Error ? err.message : "Could not load fleet deployment usage.",
        );
      }
    } finally {
      if (gen === deploymentGenRef.current) setDeploymentsLoading(false);
    }
  }, [def, plants]);

  useEffect(() => {
    void loadFleetDeployments();
  }, [loadFleetDeployments]);

  const effectiveDef = def;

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
            description="Displays official architecture, licence compliance, artefacts, vocabulary, and current plant deployments."
            align="end"
          />
        </div>
      </header>

      {note && <InfoTooltip title="Model notes" description={note} />}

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
          <InfoTooltip title="Licence and compliance" description={shippable ? "Commercial-safe for production shipping"
              : isAbsent
                ? "Not licensed — model not built yet"
                : "Restricted licence — blocked from shipping"} />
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
            {totalAssignedCameras} camera assignment
            {totalAssignedCameras === 1 ? "" : "s"}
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
          <InfoTooltip title="GPU compute load" description="Appliance share per camera-frame at 1 fps." />
        </article>
      </div>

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
              hint="Managed in Control Room → Models & Detections"
            >
              {deploymentsLoading ? (
                <p className="ppe-empty-compact">Loading fleet deployments…</p>
              ) : deploymentsError ? (
                <div className="ppe-empty-compact" role="alert">
                  {deploymentsError}{" "}
                  <button type="button" className="btn ghost" onClick={() => void loadFleetDeployments()}>
                    Retry
                  </button>
                </div>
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
                          <span className="ppe-status acknowledged">Enabled · 0 cameras</span>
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
    </div>
  );
}
