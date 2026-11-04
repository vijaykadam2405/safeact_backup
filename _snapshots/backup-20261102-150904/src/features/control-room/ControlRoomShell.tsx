import { useSearchParams, useParams } from 'react-router-dom'
import { useCameras } from '@/hooks/data'
import { LiveWall } from './ControlRoom'
import { CameraInventory } from './CameraInventory'
import { Assignment } from './Assignment'
import { CameraHealth } from './CameraHealth'

const TABS = [
  { id: 'live', label: 'Live wall' },
  { id: 'cameras', label: 'Cameras' },
  { id: 'assignment', label: 'Model assignment' },
  { id: 'health', label: 'Health' },
] as const

/** Control room: the camera lifecycle from registration to live monitoring. */
export function ControlRoom() {
  const { siteId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const cameras = useCameras(siteId)
  const tab = TABS.find(item => item.id === params.get('tab'))?.id ?? 'live'
  const live = (cameras.data ?? []).filter(item => item.status === 'online' || item.status === 'degraded')
  return <>
    <div className="tabbar" role="tablist" aria-label="Control room sections">
      {TABS.map(item => <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} className={tab === item.id ? 'on' : ''} onClick={() => setParams(item.id === 'live' ? {} : { tab: item.id })}>{item.label}</button>)}
    </div>
    {tab === 'live' && <LiveWall cameras={live} />}
    {tab === 'cameras' && <CameraInventory />}
    {tab === 'assignment' && <Assignment />}
    {tab === 'health' && <CameraHealth />}
  </>
}
