import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { X } from 'lucide-react'
import { APPLIANCES, moduleById } from '@/registry'
import { moduleCostPerCamera } from '@/lib/capacity'
import { useConsole } from '@/state/console'

const RATES = [1, 2, 5]

export function Inspector({ id, onClose }: { id?: string; onClose?: () => void } = {}) {
  const { moduleId } = useParams()
  const { plant, appliance, setApplianceId, liveFps, setLiveFps, enabled, assignment, load, cameras } = useConsole()
  const mod = moduleId ? moduleById(moduleId) : undefined
  const [applied, setApplied] = useState(false)

  const handleApply = () => {
    setApplied(true)
    setTimeout(() => setApplied(false), 3000)
  }

  const handleExport = () => {
    const manifest = {
      plant: plant?.city,
      appliance: {
        id: appliance.id,
        name: appliance.name,
        host: appliance.host,
        shardAbove: appliance.shardAbove,
        linkMbps: appliance.linkMbps,
      },
      liveFps,
      budget: {
        inferencePct: load.gpuPct,
        ingestMbps: load.ingestMbps,
        armedCamerasCount: load.armedCameras.length,
        headroomCameras: load.headroomCameras,
      },
      cameras: cameras.map(c => ({
        id: c.id,
        name: c.name,
        zone: c.zone,
        ingestMbps: c.ingestMbps,
        mmPerPx: c.mmPerPx,
      })),
      exportedAt: new Date().toISOString(),
    }
    const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${plant?.city.toLowerCase() ?? 'plant'}-camera-manifest.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <aside id={id} className={`insp${onClose ? ' insp-collapsible' : ''}`} aria-label={onClose ? 'Plant information' : 'Inspector'} onKeyDown={event => { if (event.key === 'Escape' && onClose) { event.stopPropagation(); onClose() } }}>
      {onClose && <div className="inspector-heading"><strong>Plant information</strong><button type="button" autoFocus className="inspector-close" aria-label="Close plant information" onClick={onClose}><X size={18} aria-hidden="true" /></button></div>}
      {mod ? (
        <div className="ihead">
          <div className="k">Module</div>
          <h3>{mod.name}</h3>
          <div className="sub">
            {mod.id} · {mod.counts.available} of {mod.counts.total} checks available
          </div>
        </div>
      ) : (
        <div className="ihead">
          <div className="k">Plant</div>
          <h3>{plant?.city ?? 'Plant'}</h3>
          <div className="sub">precast · {plant?.cameras ?? 0} cameras</div>
        </div>
      )}

      <div className="isec">
        <h4>Appliance</h4>
        <div className="seg">
          {APPLIANCES.map((a) => (
            <button
              key={a.id}
              className={a.id === appliance.id ? 'on' : ''}
              onClick={() => setApplianceId(a.id)}
            >
              {a.name.replace('DGX ', '').replace('3x RTX 4500 ', '3x ')}
            </button>
          ))}
        </div>
        <dl style={{ marginTop: 10 }}>
          <div className="kv">
            <dt>Host</dt>
            <dd>{appliance.host}</dd>
          </div>
          <div className="kv">
            <dt>Shard above</dt>
            <dd>{appliance.shardAbove} streams</dd>
          </div>
        </dl>
      </div>

      <div className="isec">
        <h4>Live frame rate</h4>
        <div className="seg">
          {RATES.map((f) => (
            <button key={f} className={f === liveFps ? 'on' : ''} onClick={() => setLiveFps(f)}>
              {f} fps
            </button>
          ))}
        </div>
        <div className="note" style={{ marginTop: 10 }}>
          Pass 2 re-scores only the clips pass 1 flags, at 6–9 fps. It is event-driven, so it is
          not part of this continuous budget.
        </div>
      </div>

      <div className="isec">
        <h4>Budget</h4>
        <div className="stack">
          <div className="loadrow">
            <span>Inference</span>
            <span className="num">{load.gpuPct.toFixed(1)}%</span>
            <span className="bar2">
              <i style={{ width: `${Math.min(100, load.gpuPct)}%` }} />
            </span>
          </div>
          <div className="loadrow">
            <span>Ingest of {appliance.linkMbps / 1000} Gbps</span>
            <span className="num">{((load.ingestMbps / appliance.linkMbps) * 100).toFixed(1)}%</span>
            <span className="bar2">
              <i style={{ width: `${Math.min(100, load.ingestPctOfLink)}%` }} />
            </span>
          </div>
        </div>
        <dl style={{ marginTop: 11 }}>
          <div className="kv">
            <dt>Cameras armed</dt>
            <dd>{load.armedCameras.length}</dd>
          </div>
          <div className="kv">
            <dt>Headroom</dt>
            <dd>{load.overBudget ? 'over' : `+${load.headroomCameras} cams`}</dd>
          </div>
          <div className="kv">
            <dt>Per camera</dt>
            <dd>3.81 Mbps</dd>
          </div>
        </dl>
        {load.overBudget ? (
          <div className="note crit" style={{ marginTop: 10 }}>
            Over budget on inference. Drop the frame rate, or move cameras to the other appliance.
          </div>
        ) : null}
        {load.needsSharding ? (
          <div className="note warn" style={{ marginTop: 10 }}>
            Above {appliance.shardAbove} streams a single pipeline stops flowing buffers. Shard
            across processes rather than pushing one further.
          </div>
        ) : null}
      </div>

      {mod ? (
        <div className="isec">
          <h4>{mod.name} here</h4>
          <dl>
            <div className="kv">
              <dt>Cameras</dt>
              <dd>{assignment[mod.id]?.length ?? 0}</dd>
            </div>
            <div className="kv">
              <dt>Checks on</dt>
              <dd>
                {Object.values(enabled[mod.id] ?? {}).filter(Boolean).length} / {mod.counts.total}
              </dd>
            </div>
            <div className="kv">
              <dt>Cost per camera</dt>
              <dd>{moduleCostPerCamera(mod.id, enabled, appliance, liveFps).toFixed(2)}%</dd>
            </div>
          </dl>
          {mod.counts.blocked > 0 ? (
            <div className="note warn" style={{ marginTop: 10 }}>
              <b>{mod.counts.blocked} checks cannot be switched on.</b>{' '}
              {mod.capabilities
                .filter((c) => c.availability !== 'available')
                .map((c) => c.name)
                .join(', ')}
              .
            </div>
          ) : (
            <div className="note" style={{ marginTop: 10 }}>
              Every check in this module has a usable model behind it.
            </div>
          )}
        </div>
      ) : null}

      <div className="isec">
        {applied && (
          <div className="note" style={{ marginBottom: 8, background: 'var(--ok-wash)', borderLeftColor: 'var(--ok)', color: 'var(--ok)' }}>
            Configuration applied to {plant?.city ?? 'plant'}.
          </div>
        )}
        <button className="btn" type="button" onClick={handleApply}>Apply to plant</button>
        <button className="btn ghost" type="button" style={{ marginTop: 7 }} onClick={handleExport}>
          Export camera manifest
        </button>
      </div>
    </aside>
  )
}
