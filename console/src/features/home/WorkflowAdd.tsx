import { InfoTooltip } from '@/components/InfoTooltip'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Building2, Camera, ChevronRight, Layers } from 'lucide-react'
import type { ModelDefinition } from '@/domain/model'
import { ModelRegistration } from '@/features/model-registry/AddModel'
import type { PlantSummary } from '@/registry/fleet'
import './atlas.css'

const PlantRegistration = lazy(() => import('./PlantRegistration').then(m => ({ default: m.PlantRegistration })))

export type AddKind = 'plant' | 'camera' | 'model' | 'assignment'
export interface AddTarget {
  label: string
  siteId?: string
  cameraId?: string
  actions: AddKind[]
}

const actions = {
  plant: { label: 'Add plant', description: 'Create a site with an empty camera inventory.', icon: Building2 },
  camera: { label: 'Add camera', description: 'Save a camera in the selected plant’s Control Room.', icon: Camera },
  model: { label: 'Register model', description: 'Define a model and its detection classes in the registry.', icon: Layers },
  assignment: { label: 'Assign existing models', description: 'Choose which models this camera should use.', icon: Layers },
}

export function WorkflowAdd({ target, onClose, onCart, onPlant, onModel }: {
  target: AddTarget
  onClose: () => void
  onCart: (kind: 'camera' | 'assignment' | 'registered', model?: ModelDefinition) => void
  onPlant: (plant: PlantSummary) => void
  onModel: (model: ModelDefinition) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [kind, setKind] = useState<AddKind | undefined>(() => {
    const [only] = target.actions
    return target.actions.length === 1 && (only === 'plant' || only === 'model') ? only : undefined
  })
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  const choose = (next: AddKind) => {
    if (next === 'camera' || next === 'assignment') onCart(next)
    else setKind(next)
  }

  const close = () => {
    if (busy) return
    if (dirty) {
      const prompt =
        kind === 'plant'
          ? 'Discard unsaved plant configuration?'
          : 'Leave model registration? Your draft will be kept.'
      if (!window.confirm(prompt)) return
    }
    onClose()
  }

  return <dialog ref={dialog} className={`atlas-modal-shell atlas-config-shell atlas-cart-dialog ${kind === 'model' ? 'atlas-registration-dialog' : 'atlas-add-dialog'}`} aria-label={kind === 'model' ? 'Register new model' : undefined} aria-labelledby={kind === 'model' ? undefined : 'atlas-add-title'}
    onCancel={event => { event.preventDefault(); close() }}>
    {kind !== 'model' && <header className="atlas-modal-topbar">
      <div><h2 id="atlas-add-title" className="atlas-modal-title">{kind ? actions[kind].label : 'Add to workflow'}</h2><p className="atlas-config-hint">{target.label}</p></div>
      <button type="button" className="atlas-modal-esc" onClick={close} disabled={busy}>Close</button>
    </header>}
    <div className="atlas-modal-body atlas-config-body">
      {!kind && <div className="atlas-add-options">{target.actions.map(action => {
        const { icon: Icon, label, description } = actions[action]
        return <div key={action}><button type="button" onClick={() => choose(action)}><Icon size={19} /><span><strong>{label}</strong></span><ChevronRight size={15} /></button><InfoTooltip title={label} description={description} /></div>
      })}</div>}
      {kind === 'plant' && <Suspense fallback={<p role="status">Loading plant form…</p>}>
        <PlantRegistration onDirtyChange={setDirty} onSaved={onPlant} onBusy={setBusy} />
      </Suspense>}
      {kind === 'model' && <ModelRegistration onDirtyChange={setDirty} plantId={target.siteId} onBusyChange={setBusy} onCancel={onClose} onSaved={onModel} />}
    </div>
  </dialog>
}
