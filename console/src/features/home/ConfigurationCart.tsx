import { InfoTooltip } from '@/components/InfoTooltip'
import { useEffect, useRef, useState } from 'react'
import { cameraCompatibility, type Camera, type CameraAssignment } from '@/domain/camera'
import { createInstance, type ModelDefinition } from '@/domain/model'
import { CameraEditor } from '@/features/control-room/CameraForm'
import type { PlantSummary } from '@/registry/fleet'
import { services } from '@/services'
import { modelIdOf, type PlantInventory } from './atlasTopology'

interface Props {
  plants: PlantSummary[]
  inventories: Record<string, PlantInventory>
  definitions: ModelDefinition[]
  initialSiteId: string
  initialCameraId?: string
  initialModelId?: string
  startCameraEditor?: boolean
  onClose: () => void
  onSaved: (siteId: string, cameraId: string, message: string) => void
}

export function ConfigurationCart({ plants, inventories, definitions, initialSiteId, initialCameraId, initialModelId, startCameraEditor, onClose, onSaved }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [siteId, setSite] = useState(initialSiteId)
  const [cameraId, setCamera] = useState(initialCameraId ?? '')
  const [editing, setEditing] = useState<'new' | 'edit' | null>(startCameraEditor ? 'new' : null)
  const [dirty, setDirty] = useState(false)
  const allowLeave = () => !busy && (!dirty || window.confirm('Leave the current configuration? Unsaved assignments will be discarded.'))
  const close = () => { if (allowLeave()) onClose() }
  const [recentCamera, setRecentCamera] = useState<Camera>()
  const [busy, setBusy] = useState(false)
  const inventory = inventories[siteId]
  const camera = inventory?.cameras.find(item => item.id === cameraId)
    ?? (recentCamera?.siteId === siteId && recentCamera.id === cameraId ? recentCamera : undefined)
  const list = inventory?.cameras ?? []
  const options = camera && !list.some(item => item.id === camera.id) ? [...list, camera] : list
  const saved = inventory?.assignments.filter(item => item.cameraId === cameraId) ?? []

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  return <dialog
    ref={dialog}
    className="atlas-modal-shell atlas-config-shell atlas-cart-dialog"
    aria-labelledby="atlas-config-title"
    onCancel={event => { event.preventDefault(); close() }}
  >
    <header className="atlas-modal-topbar">
      <div><h2 id="atlas-config-title" className="atlas-modal-title">Configuration cart</h2><InfoTooltip title="Configuration cart" description="Camera settings and model assignments are saved to this browser." /></div>
      <button type="button" className="atlas-modal-esc" onClick={close} disabled={busy}>Close</button>
    </header>
    <div className="atlas-modal-body atlas-config-body">
      <div className="atlas-config-fields">
        <label>Plant<select value={siteId} disabled={busy || !!editing} onChange={event => { if (!allowLeave()) return; setSite(event.target.value); setCamera(''); setRecentCamera(undefined) }}>
          {plants.map(plant => <option key={plant.id} value={plant.id}>{plant.name} ({plant.city})</option>)}
        </select></label>
        <label>Camera<select value={camera?.id ?? ''} disabled={busy || !!editing} onChange={event => { if (allowLeave()) setCamera(event.target.value) }}>
          <option value="">Choose a camera</option>
          {options.map(item => <option key={item.id} value={item.id}>{item.id} · {item.name}</option>)}
        </select></label>
      </div>
      {!editing && <div className="atlas-cart-actions">
        <button type="button" className="atlas-modal-close-btn" disabled={busy || !inventory} onClick={() => { if (allowLeave()) setEditing('new') }}>Add camera</button>
        {camera && <button type="button" className="atlas-modal-close-btn" disabled={busy} onClick={() => { if (allowLeave()) setEditing('edit') }}>Edit camera</button>}
      </div>}
      {editing ? <CameraEditor
        key={`${siteId}:${editing}:${cameraId}`}
        siteId={siteId}
        existing={editing === 'edit' ? camera : undefined}
        onDirtyChange={setDirty}
        onBusyChange={setBusy}
        onCancel={() => setEditing(null)}
        onSaved={item => {
          setRecentCamera(item)
          setCamera(item.id)
          setEditing(null)
          onSaved(siteId, item.id, `${item.name} saved. Choose the models to assign.`)
        }}
      /> : camera && inventory ? <ModelBundle
        key={`${siteId}:${camera.id}`}
        camera={camera}
        saved={saved}
        definitions={definitions}
        initialModelId={initialModelId}
        onDirtyChange={setDirty}
        onBusyChange={setBusy}
        onSaved={() => onSaved(siteId, camera.id, `Model assignments saved for ${camera.name}.`)}
      /> : <p className="atlas-config-hint">{inventory ? 'No camera selected' : 'Loading camera inventory…'}</p>}
    </div>
  </dialog>
}

function ModelBundle({ camera, saved, definitions, initialModelId, onBusyChange, onDirtyChange, onSaved }: {
  camera: Camera
  saved: CameraAssignment[]
  definitions: ModelDefinition[]
  initialModelId?: string
  onDirtyChange: (dirty: boolean) => void
  onBusyChange: (busy: boolean) => void
  onSaved: () => void
}) {
  const { siteId, id: cameraId } = camera
  const [baseline, setBaseline] = useState(saved)
  const [selected, setSelected] = useState(() => new Set([
    ...saved.map(item => modelIdOf(siteId, item.instanceId)), ...(initialModelId ? [initialModelId] : []),
  ]))
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const initialIds = new Set(baseline.map(item => modelIdOf(siteId, item.instanceId)))
  const externalChange = JSON.stringify(baseline) !== JSON.stringify(saved)
  const dirty = selected.size !== initialIds.size || [...selected].some(id => !initialIds.has(id))
  useEffect(() => { onDirtyChange(dirty); return () => onDirtyChange(false) }, [dirty, onDirtyChange])
  const normalize = (value: string) => value.toLowerCase().replace(/[_-]/g, ' ')
  const query = normalize(search).trim().split(/\s+/).filter(Boolean)
  const catalog = definitions.filter(model => {
    const index = normalize([model.name, ...model.classes.map(item => item.label)].join(' '))
    return (model.status !== 'absent' || initialIds.has(model.id)) && query.every(term => index.includes(term))
  })
  const toggle = (id: string) => setSelected(previous => {
    const next = new Set(previous)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })

  const save = async () => {
    if (busy || !dirty || externalChange) return
    setError('')
    setMessage('')
    setBusy(true)
    onBusyChange(true)
    try {
      const [latestCameras, latestDefinitions, instances] = await Promise.all([
        services.cameras.list(siteId), services.models.listDefinitions(), services.models.listInstances(siteId),
      ])
      const latestCamera = latestCameras.find(item => item.id === cameraId)
      if (!latestCamera) throw new Error('This camera was removed.')
      const next = baseline.filter(item => selected.has(modelIdOf(siteId, item.instanceId)))
      const additions = [...selected].filter(id => !initialIds.has(id)).map(id => {
        const model = latestDefinitions.find(item => item.id === id)
        if (!model) throw new Error('A selected model is no longer in the catalogue.')
        const fit = cameraCompatibility(latestCamera, model)
        if (!fit.ok) throw new Error(`${model.name}: ${fit.reasons.join(', ')}.`)
        return model
      })
      for (const model of additions) {
        const instance = instances.find(item => item.modelId === model.id)
          ?? await services.models.saveInstance({ ...createInstance(model, siteId), enabled: true })
        const modules = model.moduleIds.length ? model.moduleIds : [undefined]
        for (const moduleId of modules) {
          next.push({ cameraId, instanceId: instance.id, moduleId, enabledClasses: model.classes.filter(item => item.enabled).map(item => item.id), thresholdOverrides: {} })
        }
      }
      await services.cameras.replaceCameraAssignments(siteId, cameraId, baseline, next)
      setBaseline(next)
      setMessage('Assignments saved.')
      onSaved()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save assignments.')
    } finally {
      setBusy(false)
      onBusyChange(false)
    }
  }

  return <section className="atlas-config-step">
    <div className="atlas-cart-heading"><h3>Model selection</h3><span>{selected.size} selected</span></div>
    <label className="atlas-cart-search">Search by model or detection class
      <input value={search} onChange={event => setSearch(event.target.value)} placeholder="e.g. helmet, forklift, plate" />
    </label>
    <div className="atlas-config-models">
      {catalog.map(model => {
        const fit = cameraCompatibility(camera, model)
        const checked = selected.has(model.id)
        return <label key={model.id} className={`atlas-config-model ${checked ? 'selected' : ''}`}>
          <input type="checkbox" checked={checked} disabled={busy || (!checked && !initialIds.has(model.id) && !fit.ok)} onChange={() => toggle(model.id)} />
          <span><b>{model.name}</b><small>{model.classes.map(item => item.label).join(', ') || model.kind}</small>
          {!fit.ok && <small>{fit.reasons.join(', ')}</small>}</span>
        </label>
      })}
      {!catalog.length && <p className="atlas-config-hint">No matching models.</p>}
    </div>
    <div className="atlas-config-cart">
      <b>{camera.name} → {selected.size ? `${selected.size} configured models` : 'No assigned models'}</b>
      <div className="atlas-config-cart-models">
        {[...selected].map(id => <span key={id}>{definitions.find(model => model.id === id)?.name ?? id}<button type="button" disabled={busy} aria-label={`Remove ${definitions.find(model => model.id === id)?.name ?? id}`} onClick={() => toggle(id)}>×</button></span>)}
      </div>
    </div>
    {externalChange && <p role="status" className="atlas-config-hint">Assignments have changed in the store. Reload them before saving.</p>}
    {error && <p role="alert" className="atlas-cart-error">{error}</p>}
    {message && <p role="status" className="atlas-config-notice">{message}</p>}
    <div className="atlas-cart-actions">
      {externalChange && <button type="button" className="atlas-modal-close-btn" disabled={busy} onClick={() => {
        setBaseline(saved)
        setSelected(new Set(saved.map(item => modelIdOf(siteId, item.instanceId))))
        setError('')
      }}>Reload saved assignments</button>}
      <button type="button" className="atlas-modal-route-link" disabled={busy || !dirty || externalChange} onClick={() => void save()}>
        {busy ? 'Saving…' : 'Save assignments'}
      </button>
    </div>
  </section>
}
