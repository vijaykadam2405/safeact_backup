import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { INFERENCE_KINDS, RESOLVED_MODULES, type InferenceKindId } from '@/registry'
import { services } from '@/services'
import type { ClassDef, ModelDefinition, ParamDef } from '@/domain/model'
import { validateDefinition } from '@/domain/validate'
import { Panel } from '@/components/primitives'

const STEPS = ['Basics', 'Classes', 'Parameters', 'Review']
const slug = (text: string) => text.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** Adds a model by describing it. No code is written for the new model. */
export function AddModel() {
  const { siteId = '' } = useParams()
  const navigate = useNavigate()
  const [step, setStep] = useState(0), [error, setError] = useState(''), [busy, setBusy] = useState(false)
  const [name, setName] = useState(''), [version, setVersion] = useState('1.0.0'), [kind, setKind] = useState<InferenceKindId>('detector')
  const [moduleIds, setModuleIds] = useState<string[]>([])
  const [classes, setClasses] = useState<ClassDef[]>([{ id: '', label: '', severity: 'warning', defaultThreshold: 0.5, enabled: true }])
  const [params, setParams] = useState<ParamDef[]>([])

  const definition: Partial<ModelDefinition> = {
    id: slug(name), name: name.trim(), version, kind, moduleIds,
    classes: classes.filter(item => item.id || item.label).map(item => ({ ...item, id: item.id || slug(item.label) })),
    parameters: params, outputs: [], requires: {}, licence: 'unknown', status: 'trained',
  }
  const errors = validateDefinition(definition)
  const patchClass = (index: number, patch: Partial<ClassDef>) => setClasses(classes.map((item, at) => at === index ? { ...item, ...patch } : item))
  const patchParam = (index: number, patch: Partial<ParamDef>) => setParams(params.map((item, at) => at === index ? { ...item, ...patch } : item))

  const submit = async () => {
    setBusy(true); setError('')
    try {
      const existing = await services.models.listDefinitions()
      if (existing.some(item => item.id === definition.id)) throw new Error('A model with this name already exists.')
      const saved = await services.models.saveDefinition(definition as ModelDefinition)
      navigate(`/site/${siteId}/command/models/${saved.id}`)
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not save the model.'); setBusy(false) }
  }

  return <>
    <div className="shead"><div className="ttl"><h1>Add model</h1><p>Describe the model once. Its views, thresholds and plant configuration are generated from this definition.</p></div></div>
    <ol className="wizard-steps" aria-label="Progress">{STEPS.map((label, index) => <li key={label} aria-current={index === step ? 'step' : undefined} className={index < step ? 'done' : ''}>{label}</li>)}</ol>
    {step === 0 && <Panel title="Basics"><div className="access-form">
      <label>Model name<input value={name} onChange={event => setName(event.target.value)} /></label>
      <label>Version<input value={version} onChange={event => setVersion(event.target.value)} /></label>
      <label>Inference kind<select value={kind} onChange={event => setKind(event.target.value as InferenceKindId)}>{Object.values(INFERENCE_KINDS).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <fieldset><legend>Used by modules</legend>{RESOLVED_MODULES.map(module => <label className="check-label" key={module.id}><input type="checkbox" checked={moduleIds.includes(module.id)} onChange={event => setModuleIds(event.target.checked ? [...moduleIds, module.id] : moduleIds.filter(id => id !== module.id))} />{module.name}</label>)}</fieldset>
    </div></Panel>}
    {step === 1 && <Panel title="Detection classes" hint="what this model can detect"><div className="rows">
      {classes.map((item, index) => <div className="row-edit" key={index}>
        <input aria-label="Class label" placeholder="Label (e.g. No helmet)" value={item.label} onChange={event => patchClass(index, { label: event.target.value, id: slug(event.target.value) })} />
        <select aria-label="Severity" value={item.severity} onChange={event => patchClass(index, { severity: event.target.value as ClassDef['severity'] })}><option>critical</option><option>warning</option><option>info</option></select>
        <input aria-label="Default threshold" type="number" min={0.01} max={0.99} step={0.01} value={item.defaultThreshold} onChange={event => patchClass(index, { defaultThreshold: Number(event.target.value) })} />
        <button type="button" className="btn ghost" onClick={() => setClasses(classes.filter((_, at) => at !== index))}>Remove</button>
      </div>)}
      <button type="button" className="btn ghost" onClick={() => setClasses([...classes, { id: '', label: '', severity: 'warning', defaultThreshold: 0.5, enabled: true }])}>Add class</button>
    </div></Panel>}
    {step === 2 && <Panel title="Extra parameters" hint="confidence, overlap and minimum duration are always included"><div className="rows">
      {params.map((item, index) => <div className="row-edit" key={index}>
        <input aria-label="Parameter label" placeholder="Label" value={item.label} onChange={event => patchParam(index, { label: event.target.value, key: slug(event.target.value).replace(/-/g, '_') })} />
        <select aria-label="Type" value={item.type} onChange={event => patchParam(index, { type: event.target.value as ParamDef['type'], default: event.target.value === 'bool' ? false : event.target.value === 'string' ? '' : 0 })}><option value="number">number</option><option value="range">range</option><option value="bool">on/off</option><option value="string">text</option></select>
        {(item.type === 'number' || item.type === 'range') && <><input aria-label="Minimum" type="number" placeholder="min" value={item.min ?? ''} onChange={event => patchParam(index, { min: event.target.value === '' ? undefined : Number(event.target.value) })} /><input aria-label="Maximum" type="number" placeholder="max" value={item.max ?? ''} onChange={event => patchParam(index, { max: event.target.value === '' ? undefined : Number(event.target.value) })} /></>}
        <button type="button" className="btn ghost" onClick={() => setParams(params.filter((_, at) => at !== index))}>Remove</button>
      </div>)}
      <button type="button" className="btn ghost" onClick={() => setParams([...params, { key: '', label: '', type: 'number', group: 'Model', default: 0 }])}>Add parameter</button>
    </div></Panel>}
    {step === 3 && <Panel title="Review"><dl className="review-list"><dt>Name</dt><dd>{definition.name || '—'}</dd><dt>Kind</dt><dd>{INFERENCE_KINDS[kind].name}</dd><dt>Classes</dt><dd>{definition.classes?.map(item => item.label).join(', ') || '—'}</dd><dt>Extra parameters</dt><dd>{params.map(item => item.label).join(', ') || 'none'}</dd></dl>
      {errors.length > 0 && <ul role="alert" className="field-error">{errors.map(message => <li key={message}>{message}</li>)}</ul>}</Panel>}
    {error && <p role="alert" className="note warn">{error}</p>}
    <div className="form-actions">
      <Link className="btn ghost" to={`/site/${siteId}/command`}>Cancel</Link>
      {step > 0 && <button type="button" className="btn ghost" onClick={() => setStep(step - 1)}>Back</button>}
      {step < STEPS.length - 1 ? <button type="button" className="btn" onClick={() => setStep(step + 1)}>Next</button> : <button type="button" className="btn" disabled={busy || errors.length > 0} onClick={() => void submit()}>Add model</button>}
    </div>
  </>
}
