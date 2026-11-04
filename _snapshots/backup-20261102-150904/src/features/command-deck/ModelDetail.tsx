import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { INFERENCE_KINDS } from '@/registry'
import { useSession } from '@/auth/SessionProvider'
import { services } from '@/services'
import { createInstance, effectiveThreshold, type ModelInstance, type ParamValue } from '@/domain/model'
import { validateValues } from '@/domain/validate'
import { useAssignments, useModelDefinitions, useModelInstances } from '@/hooks/data'
import { Panel, Tag } from '@/components/primitives'
import { EmptyState } from '@/components/KpiTile'
import { SchemaForm } from '@/components/SchemaForm'

/** One component for every model: all content comes from its definition. */
export function ModelDetail() {
  const { siteId = '', modelId } = useParams()
  const { isAdmin } = useSession()
  const admin = isAdmin(siteId)
  const definitions = useModelDefinitions(), instances = useModelInstances(siteId), assignments = useAssignments(siteId)
  const def = definitions.data?.find(item => item.id === modelId)
  const [draft, setDraft] = useState<ModelInstance>()
  const [message, setMessage] = useState('')
  const saved = instances.data?.find(item => item.modelId === modelId)
  useEffect(() => { if (def && instances.data) setDraft(saved ?? createInstance(def, siteId)) }, [def, instances.data, saved, siteId])

  if (definitions.loading || instances.loading) return <p className="note" role="status">Loading model…</p>
  if (!def || !draft) return <EmptyState title="Model not found" action={<Link className="btn" to={`/site/${siteId}/command`}>Back to command deck</Link>} />

  const errors = validateValues(def, draft.values)
  const setValue = (key: string, value: ParamValue) => setDraft({ ...draft, values: { ...draft.values, [key]: value } })
  const setClass = (id: string, patch: { enabled?: boolean; threshold?: number }) => setDraft({ ...draft, classOverrides: { ...draft.classOverrides, [id]: { ...draft.classOverrides[id], ...patch } } })
  const save = async (next: ModelInstance) => {
    if (!admin || errors.length) return
    await services.models.saveInstance(next)
    setMessage('Saved for this plant.')
    instances.reload()
  }
  const cameras = (assignments.data ?? []).filter(item => item.instanceId === draft.id)
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved ?? createInstance(def, siteId))

  return <>
    <div className="shead"><div className="ttl"><h1>{def.name}</h1><p>{INFERENCE_KINDS[def.kind]?.name ?? def.kind} · version {def.version} · {def.licence}</p></div><Tag kind={def.status === 'absent' ? 'unbuilt' : 'ready'}>{def.status}</Tag></div>
    <Panel title="Status at this plant" hint={admin ? undefined : 'read-only'}>
      <label className="check-label"><input type="checkbox" disabled={!admin || def.status === 'absent'} checked={draft.enabled} onChange={event => { const next = { ...draft, enabled: event.target.checked }; setDraft(next); void save(next) }} />Enable this model at this plant{def.status === 'absent' ? ' (not trained yet)' : ''}</label>
      <p className="note">{cameras.length ? `Assigned to ${cameras.length} camera${cameras.length === 1 ? '' : 's'}: ${cameras.map(item => item.cameraId).join(', ')}` : 'Not assigned to any camera yet. Assign it from the Control room.'}</p>
    </Panel>
    <Panel title="Detection classes" hint="threshold applies per class">
      {def.classes.length ? <div className="tblwrap"><table><thead><tr><th>Class</th><th>Severity</th><th>On</th><th>Threshold</th></tr></thead><tbody>{def.classes.map(item => {
        const override = draft.classOverrides[item.id], on = override?.enabled ?? item.enabled
        return <tr key={item.id}><td>{item.label}</td><td>{item.severity}</td><td><input type="checkbox" aria-label={`Enable ${item.label}`} disabled={!admin} checked={on} onChange={event => setClass(item.id, { enabled: event.target.checked })} /></td><td><input type="number" aria-label={`${item.label} threshold`} disabled={!admin} min={0.01} max={0.99} step={0.01} value={effectiveThreshold(def, draft, item.id)} onChange={event => setClass(item.id, { threshold: Number(event.target.value) })} /></td></tr>
      })}</tbody></table></div> : <p className="note">This model has no detection classes defined.</p>}
    </Panel>
    <Panel title="Parameters" hint="generated from the model definition"><SchemaForm definition={def} values={draft.values} onChange={setValue} readOnly={!admin} /></Panel>
    {admin && <div className="form-actions"><button type="button" className="btn" disabled={!dirty || errors.length > 0} onClick={() => void save(draft)}>Save changes</button><button type="button" className="btn ghost" disabled={!dirty} onClick={() => setDraft(saved ?? createInstance(def, siteId))}>Discard</button>{message && <span role="status" className="note">{message}</span>}{errors.length > 0 && <span role="alert" className="field-error">{errors[0]}</span>}</div>}
    <Link className="btn ghost" to={`/site/${siteId}/command`}>Back to command deck</Link>
  </>
}
