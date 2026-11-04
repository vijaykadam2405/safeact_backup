import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useSession } from '@/auth/SessionProvider'
import { services } from '@/services'
import { cameraCompatibility } from '@/domain/camera'
import { createInstance } from '@/domain/model'
import { useAssignments, useCameras, useModelDefinitions, useModelInstances } from '@/hooks/data'
import { Panel, Tag } from '@/components/primitives'
import { EmptyState } from '@/components/KpiTile'

/** Which models run on which camera, and what each should detect there. */
export function Assignment() {
  const { siteId = '' } = useParams()
  const { isAdmin } = useSession()
  const admin = isAdmin(siteId)
  const cameras = useCameras(siteId), definitions = useModelDefinitions(), instances = useModelInstances(siteId), assignments = useAssignments(siteId)
  const [picked, setPicked] = useState('')
  const list = cameras.data ?? []
  const camera = list.find(item => item.id === picked) ?? list[0]
  if (cameras.loading || definitions.loading) return <p className="note" role="status">Loading…</p>
  if (!camera) return <EmptyState title="No cameras yet">Add a camera first, then choose the models it runs.</EmptyState>

  const mine = (assignments.data ?? []).filter(item => item.cameraId === camera.id)
  const reload = () => { assignments.reload(); instances.reload() }
  const assign = async (modelId: string) => {
    const def = definitions.data!.find(item => item.id === modelId)!
    const instance = instances.data?.find(item => item.modelId === modelId) ?? await services.models.saveInstance({ ...createInstance(def, siteId), enabled: true })
    // One record per module that uses the model, so each module's camera list stays accurate.
    for (const moduleId of def.moduleIds.length ? def.moduleIds : [undefined]) await services.cameras.saveAssignment(siteId, { cameraId: camera.id, instanceId: instance.id, moduleId, enabledClasses: def.classes.filter(item => item.enabled).map(item => item.id), thresholdOverrides: {} })
    reload()
  }
  const unassign = async (instanceId: string) => { await services.cameras.removeAssignment(siteId, camera.id, instanceId); reload() }
  const toggleClass = async (instanceId: string, classId: string) => {
    const variants = mine.filter(item => item.instanceId === instanceId)
    const enabledClasses = variants[0].enabledClasses.includes(classId) ? variants[0].enabledClasses.filter(id => id !== classId) : [...variants[0].enabledClasses, classId]
    for (const variant of variants) await services.cameras.saveAssignment(siteId, { ...variant, enabledClasses })
    reload()
  }

  return <Panel title="Model assignment" hint="compatibility is worked out from the camera and the model">
    <div className="toolrow"><label>Camera <select value={camera.id} onChange={event => setPicked(event.target.value)}>{list.map(item => <option key={item.id} value={item.id}>{item.id} · {item.name}</option>)}</select></label>
      <span className="note">{camera.width}×{camera.height} · {camera.fps} fps · {camera.status}</span></div>
    <div className="tblwrap"><table><thead><tr><th>Model</th><th>Compatibility</th><th>Detects here</th><th>{admin ? 'Action' : ''}</th></tr></thead><tbody>
      {definitions.data!.filter(def => def.status !== 'absent' || mine.some(item => item.instanceId === `${siteId}:${def.id}`)).map(def => {
        const fit = cameraCompatibility(camera, def), current = mine.find(item => item.instanceId === `${siteId}:${def.id}`)
        return <tr key={def.id}><td>{def.name}</td>
          <td>{fit.ok ? <Tag kind="ready">compatible</Tag> : <><Tag kind="degraded">not compatible</Tag> <small>{fit.reasons.join('; ')}</small></>}</td>
          <td>{current ? def.classes.map(item => <label className="check-label inline" key={item.id}><input type="checkbox" disabled={!admin} checked={current.enabledClasses.includes(item.id)} onChange={() => void toggleClass(current.instanceId, item.id)} />{item.label}</label>) : <span className="note">not running</span>}</td>
          <td>{admin && (current ? <button type="button" className="linkbtn danger" onClick={() => void unassign(current.instanceId)}>Remove</button> : <button type="button" className="linkbtn" disabled={!fit.ok} onClick={() => void assign(def.id)}>Assign</button>)}</td></tr>
      })}
    </tbody></table></div>
  </Panel>
}
