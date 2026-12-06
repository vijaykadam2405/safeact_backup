import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Building2, Camera, ChevronRight, Layers } from 'lucide-react'
import { addPlant } from '@/data/plantDirectory'
import type { ModelDefinition } from '@/domain/model'
import { ModelRegistration } from '@/features/model-registry/AddModel'
import { APPLIANCES } from '@/registry'
import type { PlantSummary } from '@/registry/fleet'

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
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  const choose = (next: AddKind) => {
    if (next === 'camera' || next === 'assignment') onCart(next)
    else setKind(next)
  }

  const savePlant = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    try {
      onPlant(addPlant({ name: String(form.get('name')), city: String(form.get('city')), state: String(form.get('state')), lat: Number(form.get('lat')), lon: Number(form.get('lon')) }, String(form.get('appliance'))))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save this plant.')
    }
  }

  return <dialog ref={dialog} className={`atlas-modal-shell atlas-config-shell atlas-cart-dialog ${kind === 'model' ? 'atlas-registration-dialog' : 'atlas-add-dialog'}`} aria-label={kind === 'model' ? 'Register new model' : undefined} aria-labelledby={kind === 'model' ? undefined : 'atlas-add-title'}
    onCancel={event => { event.preventDefault(); if (!busy) onClose() }}>
    {kind !== 'model' && <header className="atlas-modal-topbar">
      <div><h2 id="atlas-add-title" className="atlas-modal-title">{kind ? actions[kind].label : 'Add to workflow'}</h2><p className="atlas-config-hint">{target.label}</p></div>
      <button type="button" className="atlas-modal-esc" onClick={onClose} disabled={busy}>Close</button>
    </header>}
    <div className="atlas-modal-body atlas-config-body">
      {!kind && <div className="atlas-add-options">{target.actions.map(action => {
        const { icon: Icon, label, description } = actions[action]
        return <button key={action} type="button" onClick={() => choose(action)}><Icon size={19} /><span><strong>{label}</strong><small>{description}</small></span><ChevronRight size={15} /></button>
      })}</div>}
      {kind === 'plant' && <form className="atlas-add-form" onSubmit={savePlant}>
        <label>Plant name<input name="name" required maxLength={90} /></label>
        <div className="atlas-config-fields"><label>City<input name="city" required maxLength={50} /></label><label>State<input name="state" required maxLength={50} /></label></div>
        <div className="atlas-config-fields"><label>Latitude<input name="lat" type="number" step="any" min="-90" max="90" required /></label><label>Longitude<input name="lon" type="number" step="any" min="-180" max="180" required /></label></div>
        <label>Edge appliance<select name="appliance">{APPLIANCES.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
        {error && <p role="alert" className="atlas-cart-error">{error}</p>}
        <button type="submit" className="atlas-modal-route-link">Save plant</button>
      </form>}
      {kind === 'model' && <ModelRegistration onBusyChange={setBusy} onCancel={onClose} onSaved={saved => target.cameraId ? onCart('registered', saved) : onModel(saved)} />}
    </div>
  </dialog>
}
