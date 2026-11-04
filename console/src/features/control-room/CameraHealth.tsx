import { useParams } from 'react-router-dom'
import { useAssignments, useCameras, usePlantAnalytics } from '@/hooks/data'
import { KpiTile, EmptyState } from '@/components/KpiTile'
import { Panel, Tag } from '@/components/primitives'
import { Meter } from '@/components/primitives'

/** Availability, stream quality and detection counts per camera. */
export function CameraHealth() {
  const { siteId = '' } = useParams()
  const cameras = useCameras(siteId), assignments = useAssignments(siteId)
  const analytics = usePlantAnalytics({ siteId, rangeDays: 1 })
  const list = cameras.data ?? []
  if (cameras.loading) return <p className="note" role="status">Loading…</p>
  if (!list.length) return <EmptyState title="No cameras to monitor">Health appears here once cameras are registered.</EmptyState>
  const active = list.filter(item => item.status !== 'disabled')
  const online = list.filter(item => item.status === 'online').length
  const counts = new Map((analytics.data?.byCamera ?? []).map(item => [item.id, item.count]))
  const uptime = active.length ? active.reduce((sum, item) => sum + item.health.uptime24hPct, 0) / active.length : 0

  return <>
    <div className="kpi-row">
      <KpiTile label="Cameras online" value={`${online}/${list.length}`} tone={online === active.length ? 'good' : 'warn'} />
      <KpiTile label="Degraded or offline" value={list.filter(item => item.status === 'degraded' || item.status === 'offline').length} tone={list.some(item => item.status === 'offline') ? 'bad' : undefined} />
      <KpiTile label="Average uptime (24h)" value={`${uptime.toFixed(1)}%`} />
      <KpiTile label="Detections (24h)" value={[...counts.values()].reduce((sum, value) => sum + value, 0)} hint="demo data" />
    </div>
    <Panel title="Camera health" hint="stream quality and the last problem seen">
      <div className="tblwrap"><table><thead><tr><th>Camera</th><th>Status</th><th>FPS</th><th>Bitrate</th><th>Dropped</th><th>Uptime 24h</th><th>Models</th><th>Detections 24h</th><th>Last problem</th></tr></thead><tbody>
        {list.map(item => <tr key={item.id}><td><strong>{item.id}</strong> {item.name}</td><td><Tag kind={item.status === 'online' ? 'ready' : item.status === 'disabled' ? 'planned' : item.status === 'degraded' ? 'degraded' : 'unbuilt'}>{item.status}</Tag></td>
          <td className="num">{item.health.fpsActual.toFixed(1)} / {item.fps}</td><td className="num">{item.health.bitrateMbps.toFixed(2)} Mbps</td><td className="num">{item.health.dropRatePct.toFixed(1)}%</td>
          <td><Meter pct={item.health.uptime24hPct} warnAt={101} critAt={101} /><span className="num">{item.health.uptime24hPct.toFixed(1)}%</span></td>
          <td className="num">{(assignments.data ?? []).filter(entry => entry.cameraId === item.id).length}</td><td className="num">{counts.get(item.id) ?? '—'}</td><td>{item.health.lastError ?? '—'}</td></tr>)}
      </tbody></table></div>
    </Panel>
  </>
}
