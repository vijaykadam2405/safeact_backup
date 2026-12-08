import { realWorkspace } from '@/auth/workspace'
import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  RefreshCw,
  VideoOff,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { stripStreamUrlCredentials, type Camera } from '@/domain/camera';
import { useAssignments, useCameras, useModelDefinitions, useModelInstances } from '@/hooks/data';
import { moduleById } from '@/registry';

interface GateCameraDef {
  id: string;
  label: string;
  location: string;
  status: Camera['status'];
  fps: number;
  maxFps: number;
  res: string;
  dimensions: string;
  host: string;
  protocol: string;
  port: number;
  streamUrl: string;
  bitrateMbps: number;
  codec: string;
  uptimePct: number;
  modules: string[];
  detections: { id: string; label: string; confidence: number; tone: 'ok' | 'warn' | 'accent'; xPct: number; yPct: number; wPct: number; hPct: number }[];
}

const GATE_CAMERA_PATTERN = /\b(gate|entry|exit|weighbridge|wb|anpr|boom|guard|yard|perimeter)\b/i;

function toGateCamera(
  camera: Camera,
  modules: string[],
  detectionLabels: string[],
): GateCameraDef {
  const isLive = camera.status === 'online' || camera.status === 'degraded';
  return {
    id: camera.id,
    label: camera.name,
    location: camera.zone,
    status: camera.status,
    fps: isLive ? camera.health.fpsActual : 0,
    maxFps: camera.fps,
    res: camera.height >= 2160 ? '4K' : camera.height >= 1080 ? '1080p' : `${camera.height}p`,
    dimensions: `${camera.width}×${camera.height}`,
    host: camera.host,
    protocol: camera.protocol.toUpperCase(),
    port: camera.port ?? (camera.protocol === 'rtsp' ? 554 : 80),
    streamUrl: stripStreamUrlCredentials(camera.streamUrl),
    bitrateMbps: isLive ? camera.health.bitrateMbps : 0,
    codec: camera.codec.toUpperCase(),
    uptimePct: camera.health.uptime24hPct,
    modules: modules.length ? modules : ['Access & ANPR'],
    detections: !realWorkspace && isLive
      ? detectionLabels.slice(0, 2).map((label, idx) => ({
          id: `${camera.id}-d-${idx}`,
          label: label.toUpperCase(),
          confidence: idx === 0 ? 0.96 : 0.92,
          tone: idx === 0 ? 'accent' : 'ok',
          xPct: idx === 0 ? 32 : 20,
          yPct: idx === 0 ? 50 : 24,
          wPct: idx === 0 ? 30 : 52,
          hPct: idx === 0 ? 18 : 50,
        }))
      : [],
  };
}

function useClock() {
  const [time, setTime] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return time;
}

function GateCameraScene({
  cam,
  large = false,
}: {
  cam: GateCameraDef;
  large?: boolean;
}) {
  const isOffline = cam.status === 'offline' || cam.status === 'disabled';
  if (realWorkspace) return <div className={`cr-scene ${large ? 'cr-scene-large' : ''}`} aria-label="Camera preview">
    <div className="cr-raw-overlay"><span>—</span></div>
  </div>

  return (
    <div className={`cr-scene ${large ? 'cr-scene-large' : ''}`}>
      <div className="cr-scene-grid" aria-hidden="true" />
      <div className="cr-scene-horizon" aria-hidden="true" />

      <div className="cr-hud-top">
        <span className={`cr-live-badge ${isOffline ? 'warn' : 'ok'}`}>
          <i aria-hidden="true" />
          {cam.status === 'disabled' ? 'DISABLED' : isOffline ? 'OFFLINE' : cam.status === 'degraded' ? 'DEGRADED' : 'LIVE'}
        </span>
      </div>

      {isOffline ? (
        <div className="cr-raw-overlay">
          <WifiOff size={18} aria-hidden="true" />
          <span>{cam.status === 'disabled' ? 'Camera disabled in Control Room' : 'Signal Lost · Stream offline'}</span>
        </div>
      ) : (
        <div className="cr-box-layer" aria-label="Live gate detections overlay">
          {cam.detections.map(box => (
            <div
              key={box.id}
              className={`cr-det-box tone-${box.tone}`}
              style={{
                left: `${box.xPct}%`,
                top: `${box.yPct}%`,
                width: `${box.wPct}%`,
                height: `${box.hPct}%`,
              }}
            >
              <span className="cr-det-label">
                {box.label} <b>{Math.round(box.confidence * 100)}%</b>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function GateCameras() {
  const { siteId = '' } = useParams();
  const camerasState = useCameras(siteId);
  const assignmentsState = useAssignments(siteId);
  const instancesState = useModelInstances(siteId);
  const definitionsState = useModelDefinitions();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [layout, setLayout] = useState<'grid' | 'wide'>('grid');
  const time = useClock();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const gateCameras = useMemo<GateCameraDef[]>(() => {
    const allCameras = camerasState.data ?? [];
    const allAssignments = assignmentsState.data ?? [];
    const allInstances = instancesState.data ?? [];
    const allDefinitions = definitionsState.data ?? [];

    const enriched = allCameras.map(camera => {
      const camAssignments = allAssignments.filter(a => a.cameraId === camera.id);
      const moduleIds = new Set<string>();
      const detectionLabels: string[] = [];

      for (const assignment of camAssignments) {
        const instance = allInstances.find(inst => inst.id === assignment.instanceId);
        const def = instance ? allDefinitions.find(d => d.id === instance.modelId) : undefined;
        if (!def) continue;
        for (const mId of def.moduleIds) moduleIds.add(mId);
        if (assignment.moduleId) moduleIds.add(assignment.moduleId);
        for (const clsId of assignment.enabledClasses) {
          const cls = def.classes.find(c => c.id === clsId);
          if (cls && cls.enabled) detectionLabels.push(cls.label);
        }
      }

      const assignedAccess = moduleIds.has('access');
      const matchesGate = assignedAccess
        || GATE_CAMERA_PATTERN.test(camera.name)
        || GATE_CAMERA_PATTERN.test(camera.zone)
        || camera.tags.some(tag => GATE_CAMERA_PATTERN.test(tag));

      const moduleNames = [...moduleIds].map(mId => moduleById(mId)?.name ?? mId);
      return {
        camera: toGateCamera(
          camera,
          moduleNames,
          detectionLabels.length ? detectionLabels : ['License Plate', 'Vehicle'],
        ),
        matchesGate,
      };
    });

    const filtered = enriched.filter(item => item.matchesGate);
    return (filtered.length > 0 ? filtered : enriched).map(item => item.camera);
  }, [camerasState.data, assignmentsState.data, instancesState.data, definitionsState.data]);

  const onlineCount = gateCameras.filter(c => c.status === 'online' || c.status === 'degraded').length;
  const offlineCount = gateCameras.filter(c => c.status === 'offline' || c.status === 'disabled').length;

  const expandedIndex = expandedId ? gateCameras.findIndex(c => c.id === expandedId) : -1;
  const expandedCam = expandedIndex >= 0 ? gateCameras[expandedIndex] : null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (expandedCam) {
      if (!dialog.open) dialog.showModal?.();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [expandedCam]);

  useEffect(() => {
    if (!expandedId) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpandedId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [expandedId]);

  return (
    <div className="p-4 sm:p-6 space-y-5 min-h-full min-w-0">
      {/* Header row */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500" />
            </span>
            <span className="text-[11px] font-mono font-bold text-red-500 tracking-widest">{realWorkspace ? 'GATE CAMERAS' : 'LIVE MONITORING'}</span>
          </div>
          <span className="text-slate-300 text-[10px]">|</span>
          <span className="text-[11px] font-mono text-slate-500 tabular-nums">
            {time.toLocaleTimeString('en-IN', { hour12: false })}
          </span>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-4 text-[12px]">
            <span className="flex items-center gap-1.5 text-green-600 font-medium">
              <Wifi size={13} /> {onlineCount} Online
            </span>
            {offlineCount > 0 && (
              <span className="flex items-center gap-1.5 text-red-600 font-medium">
                <WifiOff size={13} /> {offlineCount} Offline / Disabled
              </span>
            )}
          </div>
          <div className="h-4 w-px bg-slate-200" />
          <div className="flex items-center rounded-lg border border-slate-200 overflow-hidden">
            <button
              type="button"
              onClick={() => setLayout('grid')}
              className={`px-3 py-1.5 text-[11px] font-medium transition ${layout === 'grid' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:bg-slate-50'}`}
            >
              3×3 Grid
            </button>
            <button
              type="button"
              onClick={() => setLayout('wide')}
              className={`px-3 py-1.5 text-[11px] font-medium transition border-l border-slate-200 ${layout === 'wide' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:bg-slate-50'}`}
            >
              Wide
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setExpandedId(null);
              camerasState.reload();
              assignmentsState.reload();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-[12px] text-slate-500 hover:bg-slate-50 transition font-medium"
          >
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
      </div>

      {camerasState.loading && !gateCameras.length && (
        <p className="note" role="status">Loading plant gate cameras…</p>
      )}
      {camerasState.error && (
        <p className="note warn" role="alert">{camerasState.error}</p>
      )}
      {!camerasState.loading && !camerasState.error && gateCameras.length === 0 && (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-[13px] text-slate-500">
          No gate or ANPR cameras registered for this plant yet. Register cameras in the Control Room to monitor feeds here.
        </div>
      )}

      {/* Camera grid (unified Control Room camera inventory) */}
      {gateCameras.length > 0 && (
        <div className={layout === 'grid' ? 'control-camera-grid' : 'grid gap-3 grid-cols-1 md:grid-cols-2'}>
          {gateCameras.map(cam => (
            <article className="control-camera-card" key={cam.id}>
              <button
                type="button"
                className="cr-card-hitarea"
                onClick={() => setExpandedId(cam.id)}
                aria-label={`Expand live feed for ${cam.id} ${cam.label}`}
              >
                <GateCameraScene cam={cam} />
                <footer className="control-camera-caption">
                  <div className="cr-cap-title-row">
                    <h3>{cam.id} · {cam.label}</h3>
                    <Maximize2 size={14} className="cr-expand-ico" aria-hidden="true" />
                  </div>
                </footer>
              </button>
            </article>
          ))}
        </div>
      )}

      {/* Expanded modal */}
      {expandedCam && (
        <dialog
          ref={dialogRef}
          className="cr-expand-dialog"
          aria-labelledby="gc-expand-title"
          onClose={() => setExpandedId(null)}
          onClick={e => {
            if (e.target === e.currentTarget) setExpandedId(null);
          }}
        >
          <div className="cr-expand-shell">
            <header className="cr-expand-head">
              <div>
                <h2 id="gc-expand-title">
                  {expandedCam.id} · {expandedCam.label}
                </h2>
                <p>
                  {expandedCam.location} · {expandedCam.dimensions} @ {expandedCam.maxFps} fps · {expandedCam.status.toUpperCase()}
                </p>
              </div>
              <div className="cr-expand-actions">
                <button
                  type="button"
                  className="cr-icon-btn"
                  onClick={() => {
                    const prevIdx = (expandedIndex - 1 + gateCameras.length) % gateCameras.length;
                    setExpandedId(gateCameras[prevIdx].id);
                  }}
                  aria-label="Previous camera"
                  title="Previous camera"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  className="cr-icon-btn"
                  onClick={() => {
                    const nextIdx = (expandedIndex + 1) % gateCameras.length;
                    setExpandedId(gateCameras[nextIdx].id);
                  }}
                  aria-label="Next camera"
                  title="Next camera"
                >
                  <ChevronRight size={16} />
                </button>
                <button
                  type="button"
                  className="cr-icon-btn"
                  onClick={() => setExpandedId(null)}
                  aria-label="Close expanded camera view"
                >
                  <X size={16} />
                </button>
              </div>
            </header>

            <div className="cr-expand-body">
              <div className="cr-expand-stage">
                <GateCameraScene cam={expandedCam} large />
              </div>

              <aside className="cr-expand-meta">
                <div className="cr-expand-panel">
                  <h3>Camera &amp; Network Details</h3>
                  <dl className="cr-diag-kv cr-diag-kv-full">
                    <div><dt>IP / Host</dt><dd className="num">{expandedCam.host}</dd></div>
                    <div><dt>Protocol / Port</dt><dd className="num">{expandedCam.protocol} :{expandedCam.port}</dd></div>
                    <div><dt>Gate / Location</dt><dd>{expandedCam.location}</dd></div>
                    <div><dt>Status</dt><dd>{expandedCam.status.toUpperCase()}</dd></div>
                    <div className="cr-diag-span"><dt>Stream Endpoint</dt><dd className="num cr-uri">{expandedCam.streamUrl}</dd></div>
                    <div><dt>Resolution</dt><dd className="num">{expandedCam.res} ({expandedCam.dimensions})</dd></div>
                    <div><dt>Frame Rate</dt><dd className="num">{expandedCam.fps} / {expandedCam.maxFps} fps</dd></div>
                    <div><dt>Bitrate / Codec</dt><dd className="num">{expandedCam.bitrateMbps.toFixed(1)} Mbps · {expandedCam.codec}</dd></div>
                    <div><dt>24h Uptime</dt><dd className="num">{expandedCam.uptimePct.toFixed(1)}%</dd></div>
                  </dl>
                </div>

                <div className="cr-expand-panel">
                  <h3>Assigned Gate Modules</h3>
                  <div className="cr-module-badges">
                    {expandedCam.modules.map(m => (
                      <span key={m} className="cr-mod-badge">{m}</span>
                    ))}
                  </div>
                </div>

                <div className="cr-expand-panel">
                  <h3>Live Detections ({expandedCam.detections.length})</h3>
                  {expandedCam.detections.length > 0 ? (
                    <ul className="cr-det-list">
                      {expandedCam.detections.map(det => (
                        <li key={det.id} className={`tone-${det.tone}`}>
                          <span>{det.label}</span>
                          <strong className="num">{Math.round(det.confidence * 100)}%</strong>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="cr-empty-inline">
                      <VideoOff size={15} aria-hidden="true" />
                      <span>
                        {expandedCam.status === 'disabled'
                          ? 'Camera is disabled in Control Room — no live detections.'
                          : 'Camera stream is offline — no live detections.'}
                      </span>
                    </div>
                  )}
                </div>
              </aside>
            </div>
          </div>
        </dialog>
      )}
    </div>
  );
}
