import { COMMON_PARAMS, type ModelDefinition, type ParamDef, type ParamValue } from '@/domain/model'
import { validateParam } from '@/domain/validate'

interface Props {
  definition: ModelDefinition
  values: Record<string, ParamValue>
  onChange: (key: string, value: ParamValue) => void
  readOnly?: boolean
  excludeGroups?: string[]
}

function Field({ param, value, onChange, readOnly }: { param: ParamDef; value: ParamValue | undefined; onChange: (value: ParamValue) => void; readOnly?: boolean }) {
  const error = validateParam(param, value)
  const id = `param-${param.key}`
  let input
  if (param.type === 'bool') input = <input id={id} type="checkbox" disabled={readOnly} checked={Boolean(value)} onChange={event => onChange(event.target.checked)} />
  else if (param.type === 'enum') input = <select id={id} disabled={readOnly} value={String(value ?? '')} onChange={event => onChange(event.target.value)}>{param.options?.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
  else if (param.type === 'string') input = <input id={id} type="text" disabled={readOnly} value={String(value ?? '')} onChange={event => onChange(event.target.value)} />
  else input = <input id={id} type={param.type === 'range' ? 'range' : 'number'} disabled={readOnly} min={param.min} max={param.max} step={param.step} value={typeof value === 'number' ? value : ''} onChange={event => onChange(event.target.value === '' ? NaN : Number(event.target.value))} />
  return <label className="schema-field" htmlFor={id}><span>{param.label}{param.unit ? ` (${param.unit})` : ''}{param.type === 'range' && typeof value === 'number' ? ` · ${value}` : ''}</span>{input}{param.help && <small>{param.help}</small>}{error && <small role="alert" className="field-error">{error}</small>}</label>
}

/** Renders any model's parameters from its definition; there is no per-model form. */
export function SchemaForm({ definition, values, onChange, readOnly, excludeGroups = [] }: Props) {
  const excluded = new Set(excludeGroups)
  const params = [...COMMON_PARAMS, ...definition.parameters].filter(param => !excluded.has(param.group))
  const groups = [...new Set(params.map(param => param.group))]
  return <div className="schema-form">{groups.map(group => <fieldset key={group}><legend>{group}</legend>{params.filter(param => param.group === group).map(param => <Field key={param.key} param={param} value={values[param.key]} readOnly={readOnly} onChange={value => onChange(param.key, value)} />)}</fieldset>)}</div>
}
