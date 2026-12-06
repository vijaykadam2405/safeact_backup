import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Pause,
  Play,
  Search,
  SlidersHorizontal,
  VideoOff,
  X,
} from 'lucide-react'
import { EmptyState, KpiTile } from '@/components/KpiTile'
import { useAssignments, useCameras, useModelDefinitions } from '@/hooks/data'
import { RESOLVED_MODULES } from '@/registry'
import { buildCameraLivePipeline, type CameraLivePipeline } from './liveDetections'

export function LiveFeedScene({
  pipeline,
  large = false,
}: {
  pipeline: CameraLivePipeline
  large?: boolean
}) {
  const { camera, detections } = pipeline
  return (
    <div className={`cr-scene ${large ? 'cr-scene-large' : ''}`}>
      <div className="cr-scene-grid" aria-hidden="true" />
      <div className="cr-scene-horizon" aria-hidden="true" />

      <div className="cr-hud-top">
        <span className={`cr-live-badge ${camera.status === 'online' ? 'ok' : 'warn'}`}>
          <i aria-hidden="true" />
          {camera.status === 'online' ? 'LIVE' : 'DEGRADED'}
        </span>
      </div>

      {detections.length > 0 ? (
        <div className="cr-box-layer" aria-label="Live AI detections overlay">
          {detections.map(box => (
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
      ) : (
        <div className="cr-raw-overlay">
          <span>Raw stream · No model assigned</span>
        </div>
      )}
    </div>
  )
}

export function LiveWall({
  onConfigureCamera,
}: {
  onConfigureCamera?: (cameraId: string) => void
}) {
  const { siteId = '' } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const cameras = useCameras(siteId)
  const assignments = useAssignments(siteId)
  const definitions = useModelDefinitions()

  const [search, setSearch] = useState('')
  const [zoneFilter, setZoneFilter] = useState('')
  const [moduleFilter, setModuleFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'online' | 'degraded'>('all')
  const [alertsFirst, setAlertsFirst] = useState(true)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(12)
  const [livePulse, setLivePulse] = useState(true)
  const [tick, setTick] = useState(0)
  const [expandedId, setExpandedId] = useState<string | null>(() => searchParams.get('camera'))
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const requested = searchParams.get('camera')
    if (requested) setExpandedId(requested)
  }, [searchParams])

  const closeExpanded = () => {
    setExpandedId(null)
    if (searchParams.has('camera')) {
      const next = new URLSearchParams(searchParams)
      next.delete('camera')
      setSearchParams(next, { replace: true })
    }
  }

  useEffect(() => {
    if (!livePulse) return
    const timer = window.setInterval(() => setTick(prev => (prev + 1) % 60), 2600)
    return () => window.clearInterval(timer)
  }, [livePulse])

  useEffect(() => {
    if (!expandedId) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeExpanded()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [expandedId, searchParams])

  useEffect(() => {
    setPage(1)
  }, [search, zoneFilter, moduleFilter, statusFilter, pageSize])

  const liveCameras = useMemo(
    () => (cameras.data ?? []).filter(c => c.status === 'online' || c.status === 'degraded'),
    [cameras.data],
  )

  const zones = useMemo(() => [...new Set(liveCameras.map(c => c.zone))].sort(), [liveCameras])

  const pipelines = useMemo(() => {
    const asg = assignments.data ?? []
    const defs = definitions.data ?? []
    return liveCameras.map(cam => buildCameraLivePipeline(cam, asg, defs, tick))
  }, [liveCameras, assignments.data, definitions.data, tick])

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = pipelines.filter(item => {
      if (zoneFilter && item.camera.zone !== zoneFilter) return false
      if (statusFilter !== 'all' && item.camera.status !== statusFilter) return false
      if (moduleFilter && !item.activeModules.some(m => m.id === moduleFilter)) return false
      if (q && !`${item.camera.id} ${item.camera.name} ${item.camera.zone}`.toLowerCase().includes(q)) return false
      return true
    })
    if (!alertsFirst) return filtered
    return [...filtered].sort((a, b) => b.alertCount - a.alertCount)
  }, [pipelines, search, zoneFilter, statusFilter, moduleFilter, alertsFirst])

  const totalPages = Math.max(1, Math.ceil(matches.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const visibleTiles = useMemo(
    () => matches.slice((safePage - 1) * pageSize, safePage * pageSize),
    [matches, safePage, pageSize],
  )

  const expandedIndex = expandedId ? matches.findIndex(p => p.camera.id === expandedId) : -1
  const expandedPipeline = expandedIndex >= 0 ? matches[expandedIndex] : pipelines.find(p => p.camera.id === expandedId) ?? null

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (expandedId && expandedPipeline) {
      if (!dialog.open) dialog.showModal?.()
    } else if (dialog.open) {
      dialog.close()
    }
  }, [expandedId, expandedPipeline])

  const onlineCount = liveCameras.filter(c => c.status === 'online').length
  const degradedCount = liveCameras.filter(c => c.status === 'degraded').length
  const armedFeeds = pipelines.filter(p => p.activeModules.length > 0).length
  const totalLiveDetections = pipelines.reduce((sum, p) => sum + p.detections.length, 0)

  if (cameras.error && !cameras.data) {
    return (
      <EmptyState title="Camera streams unavailable" action={<button type="button" className="btn ghost" onClick={cameras.reload}>Retry</button>}>
        {cameras.error}
      </EmptyState>
    )
  }
  if (cameras.loading && !cameras.data) {
    return <p className="note" role="status">Loading live camera feeds…</p>
  }

  return (
    <div className="control-wall">
      {cameras.error && (
        <p className="note warn" role="status">
          Camera status could not be refreshed. <button type="button" className="linkbtn" onClick={cameras.reload}>Retry</button>
        </p>
      )}

      <div className="control-summary cr-wall-kpis" role="group" aria-label="Live wall summary">
        <KpiTile label="Online feeds" value={onlineCount} tone={onlineCount > 0 ? 'good' : undefined} />
        <KpiTile label="Degraded feeds" value={degradedCount} tone={degradedCount > 0 ? 'warn' : undefined} />
        <KpiTile label="AI model feeds" value={armedFeeds} hint={`of ${liveCameras.length} active streams`} />
        <KpiTile label="Active detections" value={totalLiveDetections} hint="per assigned model" />
      </div>

      <section className="control-camera-wall" aria-labelledby="camera-wall-heading">
        <header className="cr-wall-toolbar">
          <div className="cr-wall-title">
            <h2 id="camera-wall-heading">Live Camera Feeds</h2>
            <span>Select any stream to inspect diagnostics and detections</span>
          </div>

          <div className="cr-wall-filters">
            <select aria-label="Filter by work area" value={zoneFilter} onChange={e => setZoneFilter(e.target.value)}>
              <option value="">All areas</option>
              {zones.map(z => <option key={z} value={z}>{z}</option>)}
            </select>

            <select aria-label="Filter by assigned module" value={moduleFilter} onChange={e => setModuleFilter(e.target.value)}>
              <option value="">All modules</option>
              {RESOLVED_MODULES.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>

            <select aria-label="Filter by stream status" value={statusFilter} onChange={e => setStatusFilter(e.target.value as typeof statusFilter)}>
              <option value="all">Online &amp; Degraded</option>
              <option value="online">Online only</option>
              <option value="degraded">Degraded only</option>
            </select>

            <label className="cr-alerts-first">
              <input type="checkbox" checked={alertsFirst} onChange={e => setAlertsFirst(e.target.checked)} />
              <span>Alerts first</span>
            </label>

            <label className="control-search">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                aria-label="Find cameras on the wall"
                placeholder="Find camera..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </label>

            <button
              type="button"
              className={`cr-pulse-btn ${livePulse ? 'on' : ''}`}
              onClick={() => setLivePulse(prev => !prev)}
              title={livePulse ? 'Pause live inference updates' : 'Resume live inference updates'}
            >
              {livePulse ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
              <span>{livePulse ? 'Live' : 'Paused'}</span>
            </button>
          </div>
        </header>

        {!visibleTiles.length ? (
          <EmptyState title={liveCameras.length ? 'No cameras match filters' : 'No active camera streams'}>
            {liveCameras.length
              ? 'Clear filters to view other live feeds.'
              : 'Register cameras in the Cameras tab or run Bulk Onboard to start live feeds.'}
          </EmptyState>
        ) : (
          <>
            <div className="control-camera-grid">
              {visibleTiles.map(pipeline => {
                const { camera } = pipeline
                return (
                  <article className="control-camera-card" key={camera.id}>
                    <button
                      type="button"
                      className="cr-card-hitarea"
                      onClick={() => setExpandedId(camera.id)}
                      aria-label={`Expand live feed for ${camera.id} ${camera.name}`}
                    >
                      <LiveFeedScene pipeline={pipeline} />
                      <footer className="control-camera-caption">
                        <div className="cr-cap-title-row">
                          <h3>{camera.id} · {camera.name}</h3>
                          <Maximize2 size={14} className="cr-expand-ico" aria-hidden="true" />
                        </div>
                      </footer>
                    </button>
                  </article>
                )
              })}
            </div>

            {matches.length > 12 && (
              <div className="cr-pagination">
                <span>
                  Showing feeds <strong className="num">{(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, matches.length)}</strong> of <strong className="num">{matches.length}</strong>
                </span>
                <div className="cr-page-controls">
                  <label>
                    Per page
                    <select aria-label="Feeds per page" value={pageSize} onChange={e => setPageSize(Number(e.target.value))}>
                      <option value={12}>12</option>
                      <option value={24}>24</option>
                      <option value={48}>48</option>
                    </select>
                  </label>
                  <button type="button" className="btn ghost" disabled={safePage <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                    Prev
                  </button>
                  <span className="num">Page {safePage} / {totalPages}</span>
                  <button type="button" className="btn ghost" disabled={safePage >= totalPages} onClick={() => setPage(p => Math.min(totalPages, p + 1))}>
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {expandedPipeline && (
        <dialog
          ref={dialogRef}
          className="cr-expand-dialog"
          aria-labelledby="cr-expand-title"
          onClose={closeExpanded}
          onClick={e => {
            if (e.target === e.currentTarget) closeExpanded()
          }}
        >
          <div className="cr-expand-shell">
            <header className="cr-expand-head">
              <div>
                <h2 id="cr-expand-title">
                  {expandedPipeline.camera.id} · {expandedPipeline.camera.name}
                </h2>
                <p>
                  {expandedPipeline.camera.zone} · {expandedPipeline.camera.width}×{expandedPipeline.camera.height} @ {expandedPipeline.camera.fps} fps · {expandedPipeline.camera.status.toUpperCase()}
                </p>
              </div>
              <div className="cr-expand-actions">
                {matches.length > 1 && (
                  <>
                    <button
                      type="button"
                      className="cr-icon-btn"
                      onClick={() => {
                        const prevIdx = (expandedIndex - 1 + matches.length) % matches.length
                        setExpandedId(matches[prevIdx].camera.id)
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
                        const nextIdx = (expandedIndex + 1) % matches.length
                        setExpandedId(matches[nextIdx].camera.id)
                      }}
                      aria-label="Next camera"
                      title="Next camera"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </>
                )}
                {onConfigureCamera && (
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => {
                      const id = expandedPipeline.camera.id
                      closeExpanded()
                      onConfigureCamera(id)
                    }}
                  >
                    <SlidersHorizontal size={14} aria-hidden="true" />
                    <span>Configure models</span>
                  </button>
                )}
                <button
                  type="button"
                  className="cr-icon-btn"
                  onClick={closeExpanded}
                  aria-label="Close expanded camera view"
                >
                  <X size={16} />
                </button>
              </div>
            </header>

            <div className="cr-expand-body">
              <div className="cr-expand-stage">
                <LiveFeedScene pipeline={expandedPipeline} large />
              </div>

              <aside className="cr-expand-meta">
                <div className="cr-expand-panel">
                  <h3>Camera &amp; Network Details</h3>
                  <dl className="cr-diag-kv cr-diag-kv-full">
                    <div><dt>IP / Host</dt><dd className="num">{expandedPipeline.camera.host}</dd></div>
                    <div><dt>Protocol / Port</dt><dd className="num">{expandedPipeline.camera.protocol.toUpperCase()} :{expandedPipeline.camera.port ?? 554}</dd></div>
                    <div><dt>Work Area</dt><dd>{expandedPipeline.camera.zone}</dd></div>
                    <div><dt>Status</dt><dd>{expandedPipeline.camera.status.toUpperCase()}</dd></div>
                    <div className="cr-diag-span"><dt>Stream Endpoint</dt><dd className="num cr-uri">{expandedPipeline.camera.streamUrl}</dd></div>
                    <div><dt>Resolution</dt><dd className="num">{expandedPipeline.camera.width}×{expandedPipeline.camera.height}</dd></div>
                    <div><dt>Frame Rate</dt><dd className="num">{expandedPipeline.camera.health.fpsActual.toFixed(1)} / {expandedPipeline.camera.fps} fps</dd></div>
                    <div><dt>Bitrate / Codec</dt><dd className="num">{expandedPipeline.camera.health.bitrateMbps.toFixed(2)} Mbps · {expandedPipeline.camera.codec.toUpperCase()}</dd></div>
                    <div><dt>24h Uptime</dt><dd className="num">{expandedPipeline.camera.health.uptime24hPct.toFixed(1)}%</dd></div>
                    {expandedPipeline.camera.mmPerPx && (
                      <div><dt>Optical Scale</dt><dd className="num">{expandedPipeline.camera.mmPerPx} mm/px</dd></div>
                    )}
                  </dl>
                </div>

                <div className="cr-expand-panel">
                  <h3>Assigned AI Modules</h3>
                  {expandedPipeline.activeModules.length > 0 ? (
                    <div className="cr-module-badges">
                      {expandedPipeline.activeModules.map(m => (
                        <span key={m.id} className="cr-mod-badge">{m.name}</span>
                      ))}
                    </div>
                  ) : (
                    <p className="note">No AI modules assigned to this camera.</p>
                  )}
                </div>

                <div className="cr-expand-panel">
                  <h3>Live Detections ({expandedPipeline.detections.length})</h3>
                  {expandedPipeline.detections.length > 0 ? (
                    <ul className="cr-det-list">
                      {expandedPipeline.detections.map(det => (
                        <li key={det.id} className={`tone-${det.tone}`}>
                          <span>{det.label}</span>
                          <strong className="num">{Math.round(det.confidence * 100)}%</strong>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="cr-empty-inline">
                      <VideoOff size={15} aria-hidden="true" />
                      <span>Assign detection models to view live bounding boxes.</span>
                    </div>
                  )}
                </div>
              </aside>
            </div>
          </div>
        </dialog>
      )}
    </div>
  )
}
