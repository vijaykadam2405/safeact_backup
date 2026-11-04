import { useState, useEffect } from 'react';
import { Maximize2, Minimize2, Wifi, WifiOff, Circle, RefreshCw, Camera } from 'lucide-react';

const CAMERAS = [
  { id: 'CAM-01', label: 'Gate 1 — North Entry', location: 'Main Entry Boom', status: 'online', angle: '160°', fps: 30, res: '4K' },
  { id: 'CAM-02', label: 'Gate 2 — North Exit', location: 'Main Exit Boom', status: 'online', angle: '145°', fps: 30, res: '4K' },
  { id: 'CAM-03', label: 'Gate 3 — South Entry', location: 'South Boom A', status: 'online', angle: '120°', fps: 25, res: '1080p' },
  { id: 'CAM-04', label: 'Gate 4 — South Exit', location: 'South Boom B', status: 'offline', angle: '120°', fps: 0, res: '1080p' },
  { id: 'CAM-05', label: 'Weighbridge 1 — Inbound', location: 'WB Platform 1', status: 'online', angle: '90°', fps: 30, res: '4K' },
  { id: 'CAM-06', label: 'Weighbridge 2 — Outbound', location: 'WB Platform 2', status: 'online', angle: '90°', fps: 25, res: '1080p' },
  { id: 'CAM-07', label: 'Yard Overview — PTZ', location: 'Mast Cam (12m)', status: 'online', angle: '360°', fps: 30, res: '4K' },
  { id: 'CAM-08', label: 'Perimeter — East Fence', location: 'Fence Line East', status: 'online', angle: '180°', fps: 15, res: '720p' },
  { id: 'CAM-09', label: 'Guard Post — Booth A', location: 'Guard Kiosk', status: 'online', angle: '100°', fps: 30, res: '1080p' },
];

const SCENE_OVERLAYS: Record<string, { tint: string; content: React.ReactNode }> = {
  'CAM-01': {
    tint: 'from-slate-900/80 via-slate-800/40 to-transparent',
    content: (
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute bottom-10 left-8 right-8 h-px bg-green-400/30" />
        <div className="absolute bottom-10 left-8 w-16 h-20 border border-green-400/40 rounded-sm" />
        <div className="absolute bottom-10 right-8 w-20 h-24 border border-yellow-400/30 rounded-sm" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-40 h-24 border border-blue-400/20 rounded" />
        <svg className="absolute inset-0 w-full h-full opacity-10" viewBox="0 0 400 250">
          <line x1="0" y1="125" x2="400" y2="125" stroke="#60a5fa" strokeWidth="0.5" strokeDasharray="4,8" />
          <line x1="200" y1="0" x2="200" y2="250" stroke="#60a5fa" strokeWidth="0.5" strokeDasharray="4,8" />
          <circle cx="200" cy="125" r="40" stroke="#60a5fa" strokeWidth="0.5" fill="none" />
        </svg>
      </div>
    ),
  },
  'CAM-07': {
    tint: 'from-slate-900/70 via-transparent to-transparent',
    content: (
      <div className="absolute inset-0 pointer-events-none">
        <svg className="absolute inset-0 w-full h-full opacity-15" viewBox="0 0 400 250">
          <circle cx="200" cy="125" r="80" stroke="#4ade80" strokeWidth="0.8" fill="none" strokeDasharray="6,6" />
          <circle cx="200" cy="125" r="40" stroke="#4ade80" strokeWidth="0.5" fill="none" />
          <line x1="0" y1="125" x2="400" y2="125" stroke="#4ade80" strokeWidth="0.4" />
          <line x1="200" y1="0" x2="200" y2="250" stroke="#4ade80" strokeWidth="0.4" />
        </svg>
        <div className="absolute top-3 right-3 text-[9px] font-mono text-green-400/80 font-bold">PTZ AUTO</div>
      </div>
    ),
  },
};

function useClock() {
  const [time, setTime] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return time;
}

function CameraFeed({ cam, expanded, onExpand }: {
  cam: typeof CAMERAS[0];
  expanded: boolean;
  onExpand: () => void;
}) {
  const time = useClock();
  const isOffline = cam.status === 'offline';
  const overlay = SCENE_OVERLAYS[cam.id];

  const bgSeeds: Record<string, string> = {
    'CAM-01': 'bg-gradient-to-br from-slate-800 via-slate-700 to-slate-900',
    'CAM-02': 'bg-gradient-to-br from-slate-900 via-slate-800 to-zinc-900',
    'CAM-03': 'bg-gradient-to-br from-zinc-800 via-slate-700 to-slate-800',
    'CAM-04': 'bg-zinc-900',
    'CAM-05': 'bg-gradient-to-br from-slate-700 via-slate-800 to-slate-900',
    'CAM-06': 'bg-gradient-to-br from-slate-800 via-zinc-800 to-slate-900',
    'CAM-07': 'bg-gradient-to-br from-slate-900 via-slate-700 to-slate-800',
    'CAM-08': 'bg-gradient-to-br from-zinc-900 via-slate-800 to-zinc-800',
    'CAM-09': 'bg-gradient-to-br from-slate-700 via-slate-900 to-zinc-800',
  };

  const ts = time.toLocaleTimeString('en-IN', { hour12: false });
  const date = time.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

  return (
    <div
      className={`relative rounded-xl overflow-hidden border flex flex-col group cursor-pointer ${
        isOffline
          ? 'border-red-900/60 bg-zinc-950'
          : 'border-slate-700/60 hover:border-blue-500/50'
      } transition-all duration-200 shadow-lg`}
      style={{ aspectRatio: '16/9' }}
      onClick={onExpand}
    >
      {/* Scene background */}
      {isOffline ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950 gap-2">
          <WifiOff size={28} className="text-red-800" />
          <p className="text-[11px] font-mono font-bold text-red-700 tracking-widest uppercase">Signal Lost</p>
        </div>
      ) : (
        <div className={`absolute inset-0 ${bgSeeds[cam.id] || 'bg-slate-800'}`}>
          {/* Simulated static noise texture */}
          <div className="absolute inset-0 opacity-[0.03]"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
              backgroundSize: '150px',
            }}
          />
          {/* Scan line effect */}
          <div className="absolute inset-0"
            style={{
              backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.04) 2px, rgba(0,0,0,0.04) 4px)',
            }}
          />
          {/* Light cone */}
          <div className="absolute inset-0 bg-gradient-to-b from-white/[0.02] via-transparent to-black/40" />
          {/* Detection overlays */}
          {overlay?.content}
        </div>
      )}

      {/* Top bar */}
      <div className="relative z-10 flex items-center justify-between px-3 py-2 bg-gradient-to-b from-black/70 to-transparent">
        <div className="flex items-center gap-2">
          <span className={`w-1.5 h-1.5 rounded-full ${isOffline ? 'bg-red-600' : 'bg-red-500 animate-pulse'}`} />
          <span className="text-[10px] font-mono font-bold text-white/90 tracking-widest">
            {isOffline ? 'OFFLINE' : 'LIVE'}
          </span>
          <span className="text-[10px] font-mono text-white/50 ml-1">{cam.id}</span>
        </div>
        <button
          onClick={e => { e.stopPropagation(); onExpand(); }}
          className="opacity-0 group-hover:opacity-100 transition p-1 rounded bg-black/40 text-white/70 hover:text-white"
        >
          {expanded ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
        </button>
      </div>

      {/* Bottom bar */}
      <div className="relative z-10 mt-auto px-3 py-2 bg-gradient-to-t from-black/80 to-transparent">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[11px] font-semibold text-white/90 leading-tight">{cam.label}</p>
            <p className="text-[9px] text-white/50 mt-0.5 font-mono">{cam.location}</p>
          </div>
          <div className="text-right">
            <p className="font-mono text-[11px] text-white/80 font-bold tabular-nums">{ts}</p>
            <p className="text-[9px] font-mono text-white/40">{date}</p>
          </div>
        </div>
        {!isOffline && (
          <div className="flex items-center gap-3 mt-1.5">
            <span className="text-[9px] font-mono text-green-400/70">{cam.res}</span>
            <span className="text-[9px] font-mono text-white/30">•</span>
            <span className="text-[9px] font-mono text-white/50">{cam.fps}fps</span>
            <span className="text-[9px] font-mono text-white/30">•</span>
            <span className="text-[9px] font-mono text-white/50">AOV {cam.angle}</span>
          </div>
        )}
      </div>
    </div>
  );
}

export default function GateCameras() {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [layout, setLayout] = useState<'grid' | 'wide'>('grid');
  const time = useClock();

  const onlineCount = CAMERAS.filter(c => c.status === 'online').length;
  const offlineCount = CAMERAS.filter(c => c.status === 'offline').length;

  const expandedCam = CAMERAS.find(c => c.id === expanded);

  return (
    <div className="p-6 space-y-5 min-h-full">

      {/* Header row */}
      <div className="flex items-center justify-between">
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

        <div className="flex items-center gap-3">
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
              onClick={() => setLayout('grid')}
              className={`px-3 py-1.5 text-[11px] font-medium transition ${layout === 'grid' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:bg-slate-50'}`}
            >
              3×3 Grid
            </button>
            <button
              onClick={() => setLayout('wide')}
              className={`px-3 py-1.5 text-[11px] font-medium transition border-l border-slate-200 ${layout === 'wide' ? 'bg-blue-600 text-white' : 'text-slate-500 hover:bg-slate-50'}`}
            >
              Wide
            </button>
          </div>
          <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-[12px] text-slate-500 hover:bg-slate-50 transition font-medium">
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
      </div>

      {/* Expanded view */}
      {expandedCam && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Camera size={15} className="text-blue-500" />
              <span className="text-[14px] font-semibold text-slate-800">{expandedCam.label}</span>
              <span className="text-[11px] font-mono text-slate-400">{expandedCam.id}</span>
            </div>
            <button
              onClick={() => setExpanded(null)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[12px] font-medium text-slate-600 transition"
            >
              <Minimize2 size={13} /> Close
            </button>
          </div>
          <div className="max-w-4xl">
            <CameraFeed cam={expandedCam} expanded={true} onExpand={() => setExpanded(null)} />
          </div>
          <div className="flex items-center gap-6 px-1">
            {[
              { label: 'Status', value: expandedCam.status === 'online' ? 'Online' : 'Offline', color: expandedCam.status === 'online' ? 'text-green-600' : 'text-red-600' },
              { label: 'Resolution', value: expandedCam.res, color: 'text-slate-700' },
              { label: 'Frame Rate', value: `${expandedCam.fps} fps`, color: 'text-slate-700' },
              { label: 'Field of View', value: expandedCam.angle, color: 'text-slate-700' },
              { label: 'Location', value: expandedCam.location, color: 'text-slate-700' },
            ].map(({ label, value, color }) => (
              <div key={label}>
                <p className="text-[10px] font-semibold text-slate-400 tracking-wider uppercase">{label}</p>
                <p className={`text-[13px] font-semibold mt-0.5 ${color}`}>{value}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Camera grid */}
      <div className={`grid gap-3 ${
        layout === 'grid'
          ? 'grid-cols-3'
          : 'grid-cols-2'
      }`}>
        {CAMERAS.map(cam => (
          <CameraFeed
            key={cam.id}
            cam={cam}
            expanded={expanded === cam.id}
            onExpand={() => setExpanded(prev => prev === cam.id ? null : cam.id)}
          />
        ))}
      </div>

      {/* Status bar */}
      <div className="flex items-center gap-4 px-4 py-3 bg-white rounded-xl border border-slate-200 shadow-sm">
        <Circle size={8} className="text-green-500 fill-green-500 flex-shrink-0" />
        <p className="text-[11px] text-slate-500 font-mono">
          Video Management System v4.2 — {onlineCount}/{CAMERAS.length} cameras active — Recording to NVR-01 (RAID 6) — Retention: 30 days
        </p>
        <div className="ml-auto text-[11px] font-mono text-slate-400 tabular-nums">
          {time.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}
          {' '}
          {time.toLocaleTimeString('en-IN', { hour12: false })}
        </div>
      </div>
    </div>
  );
}
