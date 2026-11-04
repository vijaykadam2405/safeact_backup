import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useSession } from '@/auth/SessionProvider'
import { services } from '@/services'
import type { Camera, CameraStatus } from '@/domain/camera'
import { useCameras } from '@/hooks/data'
import { Panel, Tag } from '@/components/primitives'
import { EmptyState } from '@/components/KpiTile'

const STATUS_TAG: Record<CameraStatus, string> = { online: 'ready', degraded: 'degraded', offline: 'unbuilt', disabled: 'planned' }

/** Registered cameras for the current plant. Works the same for every plant. */
export function CameraInventory() {
  const { siteId = '' } = useParams()
  const { isAdmin } = useSession()
  const admin = isAdmin(siteId)
  const cameras = useCameras(siteId)
  const [query, setQuery] = useState(''), [zone, setZone] = useState(''), [status, setStatus] = useState('')
  const zones = useMemo(() => [...new Set((cameras.data ?? []).map(item => item.zone))], [cameras.data])
  const rows = (cameras.data ?? []).filter(item => (!query || `${item.name} ${item.id} ${item.zone}`.toLowerCase().includes(query.toLowerCase())) && (!zone || item.zone === zone) && (!status || item.status === status))

  const setState = async (camera: Camera, next: CameraStatus) => { await services.cameras.save({ ...camera, status: next }); cameras.reload() }
  const remove = async (camera: Camera) => {
    if (!window.confirm(`Remove ${camera.name} (${camera.id}) from this plant? Its model assignments will no longer apply.`)) return
    await services.cameras.remove(siteId, camera.id)
    cameras.reload()
  }

  return <Panel title="Camera inventory" hint={`${rows.length} of ${cameras.data?.length ?? 0} cameras`}>
    <div className="toolrow">
      <input type="search" aria-label="Search cameras" placeholder="Search name, id or zone" value={query} onChange={event => setQuery(event.target.value)} />
      <select aria-label="Filter by zone" value={zone} onChange={event => setZone(event.target.value)}><option value="">All zones</option>{zones.map(item => <option key={item}>{item}</option>)}</select>
      <select aria-label="Filter by status" value={status} onChange={event => setStatus(event.target.value)}><option value="">Any status</option>{(['online', 'degraded', 'offline', 'disabled'] as const).map(item => <option key={item}>{item}</option>)}</select>
      {admin && <Link className="btn" to={`/site/${siteId}/live/camera/new`}>Add camera</Link>}
    </div>
    {cameras.loading && <p className="note" role="status">Loading cameras…</p>}
    {cameras.error && <p className="note warn" role="alert">{cameras.error}</p>}
    {!cameras.loading && !cameras.data?.length && <EmptyState title="No cameras registered" action={admin ? <Link className="btn" to={`/site/${siteId}/live/camera/new`}>Add the first camera</Link> : undefined}>Register a camera to start monitoring this plant.</EmptyState>}
    {rows.length > 0 && <div className="tblwrap"><table><thead><tr><th>Camera</th><th>Zone</th><th>Protocol</th><th>Resolution</th><th>FPS</th><th>Status</th>{admin && <th>Actions</th>}</tr></thead><tbody>{rows.map(camera => <tr key={camera.id}>
      <td><strong>{camera.id}</strong> {camera.name}</td><td>{camera.zone}</td><td>{camera.protocol.toUpperCase()}</td><td>{camera.width}×{camera.height}</td><td>{camera.fps}</td><td><Tag kind={STATUS_TAG[camera.status]}>{camera.status}</Tag></td>
      {admin && <td className="row-actions"><Link to={`/site/${siteId}/live/camera/${camera.id}`}>Edit</Link>{camera.status === 'disabled' ? <button type="button" className="linkbtn" onClick={() => void setState(camera, 'online')}>Enable</button> : <button type="button" className="linkbtn" onClick={() => void setState(camera, 'disabled')}>Disable</button>}<button type="button" className="linkbtn danger" onClick={() => void remove(camera)}>Remove</button></td>}
    </tr>)}</tbody></table></div>}
  </Panel>
}
