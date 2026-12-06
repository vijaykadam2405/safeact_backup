import { useEffect, useRef, useState } from 'react';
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

interface GateCameraDef {
  id: string;
  label: string;
  location: string;
  status: 'online' | 'offline';
  angle: string;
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

const CAMERAS: GateCameraDef[] = [
  {
    id: 'CAM-01',
    label: 'Gate 1 — North Entry',
    location: 'Main Entry Boom',
    status: 'online',
    angle: '160°',
    fps: 30,
    maxFps: 30,
    res: '4K',
    dimensions: '3840×2160',
    host: '10.134.1.101',
    protocol: 'RTSP',
    port: 554,
    streamUrl: 'rtsp://10.134.1.101:554/stream1',
    bitrateMbps: 5.4,
    codec: 'H265',
    uptimePct: 99.8,
    modules: ['Access & ANPR', 'Plate OCR'],
    detections: [
      { id: 'd1', label: 'LICENSE PLATE', confidence: 0.97, tone: 'accent', xPct: 36, yPct: 52, wPct: 28, hPct: 18 },
      { id: 'd2', label: 'HEAVY TRUCK', confidence: 0.94, tone: 'ok', xPct: 22, yPct: 24, wPct: 52, hPct: 54 },
    ],
  },
  {
    id: 'CAM-02',
    label: 'Gate 2 — North Exit',
    location: 'Main Exit Boom',
    status: 'online',
    angle: '145°',
    fps: 30,
    maxFps: 30,
    res: '4K',
    dimensions: '3840×2160',
    host: '10.134.1.102',
    protocol: 'RTSP',
    port: 554,
    streamUrl: 'rtsp://10.134.1.102:554/stream1',
    bitrateMbps: 5.1,
    codec: 'H265',
    uptimePct: 99.6,
    modules: ['Access & ANPR', 'Exit Gate Trigger'],
    detections: [
      { id: 'd3', label: 'LICENSE PLATE', confidence: 0.95, tone: 'accent', xPct: 34, yPct: 54, wPct: 26, hPct: 18 },
      { id: 'd4', label: 'DUMPER', confidence: 0.92, tone: 'ok', xPct: 20, yPct: 26, wPct: 54, hPct: 52 },
    ],
  },
  {
    id: 'CAM-03',
    label: 'Gate 3 — South Entry',
    location: 'South Boom A',
    status: 'online',
    angle: '120°',
    fps: 25,
    maxFps: 25,
    res: '1080p',
    dimensions: '1920×1080',
    host: '10.134.1.103',
    protocol: 'RTSP',
    port: 554,
    streamUrl: 'rtsp://10.134.1.103:554/stream1',
    bitrateMbps: 3.8,
    codec: 'H264',
    uptimePct: 99.2,
    modules: ['Access & ANPR'],
    detections: [
      { id: 'd5', label: 'CAR', confidence: 0.93, tone: 'ok', xPct: 28, yPct: 32, wPct: 44, hPct: 42 },
    ],
  },
  {
    id: 'CAM-04',
    label: 'Gate 4 — South Exit',
    location: 'South Boom B',
    status: 'offline',
    angle: '120°',
    fps: 0,
    maxFps: 25,
    res: '1080p',
    dimensions: '1920×1080',
    host: '10.134.1.104',
    protocol: 'RTSP',
    port: 554,
    streamUrl: 'rtsp://10.134.1.104:554/stream1',
    bitrateMbps: 0,
    codec: 'H264',
    uptimePct: 74.3,
    modules: ['Access & ANPR'],
    detections: [],
  },
  {
    id: 'CAM-05',
    label: 'Weighbridge 1 — Inbound',
    location: 'WB Platform 1',
    status: 'online',
    angle: '90°',
    fps: 30,
    maxFps: 30,
    res: '4K',
    dimensions: '3840×2160',
    host: '10.134.1.105',
    protocol: 'RTSP',
    port: 554,
    streamUrl: 'rtsp://10.134.1.105:554/stream1',
    bitrateMbps: 4.9,
    codec: 'H265',
    uptimePct: 99.9,
    modules: ['Access & ANPR', 'Weighbridge Sync'],
    detections: [
      { id: 'd6', label: 'WHEEL ALIGNMENT', confidence: 0.96, tone: 'ok', xPct: 18, yPct: 40, wPct: 62, hPct: 36 },
    ],
  },
  {
    id: 'CAM-06',
    label: 'Weighbridge 2 — Outbound',
    location: 'WB Platform 2',
    status: 'online',
    angle: '90°',
    fps: 25,
    maxFps: 25,
    res: '1080p',
    dimensions: '1920×1080',
    host: '10.134.1.106',
    protocol: 'RTSP',
    port: 554,
    streamUrl: 'rtsp://10.134.1.106:554/stream1',
    bitrateMbps: 3.7,
    codec: 'H264',
    uptimePct: 99.4,
    modules: ['Access & ANPR', 'Weighbridge Sync'],
    detections: [
      { id: 'd7', label: 'TRAILER', confidence: 0.91, tone: 'ok', xPct: 24, yPct: 30, wPct: 50, hPct: 44 },
    ],
  },
  {
    id: 'CAM-07',
    label: 'Yard Overview — PTZ',
    location: 'Mast Cam (12m)',
    status: 'online',
    angle: '360°',
    fps: 30,
    maxFps: 30,
    res: '4K',
    dimensions: '3840×2160',
    host: '10.134.1.107',
    protocol: 'ONVIF',
    port: 80,
    streamUrl: 'rtsp://10.134.1.107:554/ptz_main',
    bitrateMbps: 5.8,
    codec: 'H265',
    uptimePct: 99.7,
    modules: ['Yard Tracking', 'Industrial Vehicles'],
    detections: [
      { id: 'd8', label: 'PTZ AUTO · TRUCK', confidence: 0.89, tone: 'accent', xPct: 38, yPct: 34, wPct: 26, hPct: 32 },
    ],
  },
  {
    id: 'CAM-08',
    label: 'Perimeter — East Fence',
    location: 'Fence Line East',
    status: 'online',
    angle: '180°',
    fps: 15,
    maxFps: 15,
    res: '720p',
    dimensions: '1280×720',
    host: '10.134.1.108',
    protocol: 'RTSP',
    port: 554,
    streamUrl: 'rtsp://10.134.1.108:554/stream1',
    bitrateMbps: 2.1,
    codec: 'H264',
    uptimePct: 98.9,
    modules: ['Perimeter Watch'],
    detections: [
      { id: 'd9', label: 'ZONE CLEAR', confidence: 0.98, tone: 'ok', xPct: 16, yPct: 28, wPct: 68, hPct: 46 },
    ],
  },
  {
    id: 'CAM-09',
    label: 'Guard Post — Booth A',
    location: 'Guard Kiosk',
    status: 'online',
    angle: '100°',
    fps: 30,
    maxFps: 30,
    res: '1080p',
    dimensions: '1920×1080',
    host: '10.134.1.109',
    protocol: 'RTSP',
    port: 554,
    streamUrl: 'rtsp://10.134.1.109:554/stream1',
    bitrateMbps: 3.5,
    codec: 'H264',
    uptimePct: 99.5,
    modules: ['Driver Face Verify'],
    detections: [
      { id: 'd10', label: 'DRIVER CHECK', confidence: 0.95, tone: 'accent', xPct: 35, yPct: 25, wPct: 30, hPct: 48 },
    ],
  },
];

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
  const isOffline = cam.status === 'offline';

  return (
    <div className={`cr-scene ${large ? 'cr-scene-large' : ''}`}>
      <div className="cr-scene-grid" aria-hidden="true" />
      <div className="cr-scene-horizon" aria-hidden="true" />

      <div className="cr-hud-top">
        <span className={`cr-live-badge ${isOffline ? 'warn' : 'ok'}`}>
          <i aria-hidden="true" />
          {isOffline ? 'OFFLINE' : 'LIVE'}
        </span>
      </div>

      {isOffline ? (
        <div className="cr-raw-overlay">
          <WifiOff size={18} aria-hidden="true" />
          <span>Signal Lost · Stream offline</span>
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
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [layout, setLayout] = useState<'grid' | 'wide'>('grid');
  const time = useClock();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const onlineCount = CAMERAS.filter(c => c.status === 'online').length;
  const offlineCount = CAMERAS.filter(c => c.status === 'offline').length;

  const expandedIndex = expandedId ? CAMERAS.findIndex(c => c.id === expandedId) : -1;
  const expandedCam = expandedIndex >= 0 ? CAMERAS[expandedIndex] : null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (expandedId) {
      if (!dialog.open) dialog.showModal?.();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [expandedId]);

  useEffect(() => {
    if (!expandedId) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpandedId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [expandedId]);

  return (
    <div className="p-6 space-y-5 min-h-full">
      {/* Header row */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500" />
            </span>
            <span className="text-[11px] font-mono font-bold text-red-500 tracking-widest">LIVE MONITORING</span>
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
                <WifiOff size={13} /> {offlineCount} Offline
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
            onClick={() => setExpandedId(null)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-[12px] text-slate-500 hover:bg-slate-50 transition font-medium"
          >
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
      </div>

      {/* Camera grid (clean Control Room style tiles) */}
      <div className={layout === 'grid' ? 'control-camera-grid' : 'grid gap-3 grid-cols-2'}>
        {CAMERAS.map(cam => (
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

      {/* Expanded modal: Feed on left + Full camera details on right panel (matching Control Room) */}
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
                    const prevIdx = (expandedIndex - 1 + CAMERAS.length) % CAMERAS.length;
                    setExpandedId(CAMERAS[prevIdx].id);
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
                    const nextIdx = (expandedIndex + 1) % CAMERAS.length;
                    setExpandedId(CAMERAS[nextIdx].id);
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
                    <div><dt>Field of View</dt><dd className="num">{expandedCam.angle}</dd></div>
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
                      <span>Camera stream is offline — no live detections.</span>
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
