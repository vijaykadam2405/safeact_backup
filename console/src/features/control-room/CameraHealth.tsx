import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Play, RefreshCw, Search, Wifi } from 'lucide-react'
import { services } from '@/services'
import { deriveLifecycleState, type Camera } from '@/domain/camera'
import { useAssignments, useCameras, usePlantAnalytics } from '@/hooks/data'
import { KpiTile } from '@/components/KpiTile'
import { Meter, Panel, Tag } from '@/components/primitives'
import { retryFailedCameras, startProvisioningJob } from './provisioningEngine'

/** Availability, stream quality, active model count, batch stream probing, and failure retry per camera. */
export function CameraHealth({
  onConfigureCamera,
}: {
  onConfigureCamera?: (cameraId: string) => void
}) {
  const { siteId = '' } = useParams()
  const cameras = useCameras(siteId)
  const assignments = useAssignments(siteId)
  const analytics = usePlantAnalytics({ siteId, rangeDays: 1 })
  const [pingResult, setPingResult] = useState<Record<string, { ok: boolean; message: string }>>({})
  const [testingId, setTestingId] = useState<string | null>(null)
  const [filterMode, setFilterMode] = useState<'all' | 'failed' | 'online'>('all')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)

  const list = cameras.data ?? []

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return list.filter(item => {
      const lc = deriveLifecycleState(item)
      if (filterMode === 'failed' && !(lc === 'failed' || item.status === 'offline' || item.status === 'degraded')) return false
      if (filterMode === 'online' && item.status !== 'online') return false
      if (q && !`${item.id} ${item.name} ${item.zone} ${item.failureReason ?? ''}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [list, filterMode, query])

  useEffect(() => {
    setPage(1)
  }, [filterMode, query, pageSize])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const pagedList = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize],
  )

  if (cameras.loading) return <p className="note" role="status">Loading camera diagnostics…</p>

  const isApi = services.source === 'api'
  const active = list.filter(item => item.status !== 'disabled')
  const online = list.filter(item => item.status === 'online').length
  const failedCount = list.filter(item => deriveLifecycleState(item) === 'failed' || item.status === 'offline' || item.status === 'degraded').length
  const counts = new Map((analytics.data?.byCamera ?? []).map(item => [item.id, item.count]))
  const hasMeasuredTelemetry = active.some(item => item.healthMetricsAvailable !== false)
  const uptime = active.length ? active.reduce((sum, item) => sum + item.health.uptime24hPct, 0) / active.length : 0

  const testCamera = async (cam: Camera) => {
    setTestingId(cam.id)
    try {
      const res = await services.cameras.testConnection(cam)
      setPingResult(prev => ({ ...prev, [cam.id]: res }))
    } catch (reason) {
      setPingResult(prev => ({
        ...prev,
        [cam.id]: { ok: false, message: reason instanceof Error ? reason.message : 'Stream test failed' },
      }))
    } finally {
      setTestingId(null)
    }
  }

  return (
    <>
      <div className="kpi-row">
        <KpiTile label="Cameras online" value={`${online}/${list.length}`} tone={online === active.length ? 'good' : 'warn'} />
        <KpiTile
          label="Failed / Degraded"
          value={failedCount}
          tone={failedCount > 0 ? 'bad' : undefined}
        />
        <KpiTile
          label="Average uptime (24h)"
          value={!hasMeasuredTelemetry ? '—' : `${uptime.toFixed(1)}%`}
        />
        <KpiTile label="Detections (24h)" value={[...counts.values()].reduce((sum, value) => sum + value, 0)} hint="across all pipelines" />
      </div>

      <Panel title="Stream Health & Diagnostics" hint={`${filtered.length} of ${list.length} cameras`}>
        <div className="toolrow cr-cameras-bar">
          <label className="control-search">
            <Search size={14} aria-hidden="true" />
            <input type="search" placeholder="Search camera, zone or error..." value={query} onChange={e => setQuery(e.target.value)} />
          </label>
          <select aria-label="Filter diagnostics" value={filterMode} onChange={e => setFilterMode(e.target.value as typeof filterMode)}>
            <option value="all">All cameras ({list.length})</option>
            <option value="failed">Failed / Degraded ({failedCount})</option>
            <option value="online">Healthy only ({online})</option>
          </select>

          {services.source === 'demo' && (
            <div className="cr-cameras-cta">
              {failedCount > 0 && (
                <button type="button" className="btn ghost" onClick={() => void retryFailedCameras(siteId)}>
                  <RefreshCw size={14} aria-hidden="true" /> Retry failed ({failedCount})
                </button>
              )}
              <button type="button" className="btn" onClick={() => void startProvisioningJob(siteId, list)}>
                <Play size={14} aria-hidden="true" /> Run Batch Probe &amp; Verify ({list.length})
              </button>
            </div>
          )}
        </div>

        <div className="tblwrap">
          <table>
            <thead>
              <tr>
                <th>Camera</th>
                <th>Status</th>
                <th>FPS</th>
                <th>Bitrate</th>
                <th>Dropped</th>
                <th>Uptime 24h</th>
                <th>Models</th>
                <th>Detections 24h</th>
                <th>Last Issue / Check</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {pagedList.map(item => {
                const ping = pingResult[item.id]
                const lc = deriveLifecycleState(item)
                const modelCount = new Set((assignments.data ?? []).filter(entry => entry.cameraId === item.id).map(entry => entry.instanceId)).size
                const metricsMeasured = item.healthMetricsAvailable !== false && (!isApi || item.healthMetricsAvailable === true)
                return (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.id}</strong> {item.name}
                      <small className="cr-cell-sub">{item.zone}</small>
                    </td>
                    <td>
                      <Tag kind={item.status === 'online' ? 'ready' : item.status === 'disabled' ? 'planned' : item.status === 'degraded' ? 'degraded' : 'unbuilt'}>
                        {lc === 'failed' ? 'failed' : item.status}
                      </Tag>
                    </td>
                    <td className="num">{metricsMeasured ? `${item.health.fpsActual.toFixed(1)} / ${item.fps}` : 'Not measured'}</td>
                    <td className="num">{metricsMeasured ? `${item.health.bitrateMbps.toFixed(2)} Mbps` : 'Not measured'}</td>
                    <td className="num">{metricsMeasured ? `${item.health.dropRatePct.toFixed(1)}%` : 'Not measured'}</td>
                    <td>
                      {metricsMeasured ? (
                        <>
                          <Meter pct={item.health.uptime24hPct} warnAt={101} critAt={101} />
                          <span className="num">{item.health.uptime24hPct.toFixed(1)}%</span>
                        </>
                      ) : (
                        <span className="note">Not measured</span>
                      )}
                    </td>
                    <td className="num">{modelCount}</td>
                    <td className="num">{counts.get(item.id) ?? '—'}</td>
                    <td>
                      {ping ? (
                        <span className={ping.ok ? 'note' : 'field-error'}>{ping.message}</span>
                      ) : (
                        item.failureReason ?? item.health.lastError ?? (item.health.lastSeen ? `Verified ${new Date(item.health.lastSeen).toLocaleString()}` : '—')
                      )}
                    </td>
                    <td className="row-actions">
                      <button
                        type="button"
                        className="linkbtn"
                        disabled={testingId === item.id}
                        onClick={() => void testCamera(item)}
                      >
                        <Wifi size={12} aria-hidden="true" /> {testingId === item.id ? 'Testing…' : 'Test stream'}
                      </button>
                      {services.source === 'demo' && lc === 'failed' && (
                        <button type="button" className="linkbtn" onClick={() => void retryFailedCameras(siteId, [item.id])}>
                          <RefreshCw size={12} aria-hidden="true" /> Retry
                        </button>
                      )}
                      {onConfigureCamera && (
                        <button type="button" className="linkbtn" onClick={() => onConfigureCamera(item.id)}>
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="cr-pagination">
            <span>
              Showing <strong className="num">{filtered.length ? (safePage - 1) * pageSize + 1 : 0}–{Math.min(safePage * pageSize, filtered.length)}</strong> of <strong className="num">{filtered.length}</strong>
            </span>
            <div className="cr-page-controls">
              <label>
                Rows
                <select aria-label="Diagnostic rows per page" value={pageSize} onChange={e => setPageSize(Number(e.target.value))}>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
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
      </Panel>
    </>
  )
}
