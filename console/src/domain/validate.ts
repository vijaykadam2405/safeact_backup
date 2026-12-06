import { COMMON_PARAMS, type ModelDefinition, type ParamDef, type ParamValue } from './model'

export function validateParam(param: ParamDef, value: ParamValue | undefined): string | null {
  if (value === undefined || value === '') return param.required ? `${param.label} is required.` : null
  if (param.type === 'number' || param.type === 'range') {
    if (typeof value !== 'number' || !Number.isFinite(value)) return `${param.label} must be a number.`
    if (param.min !== undefined && value < param.min) return `${param.label} must be at least ${param.min}.`
    if (param.max !== undefined && value > param.max) return `${param.label} must be at most ${param.max}.`
  }
  if (param.type === 'bool' && typeof value !== 'boolean') return `${param.label} must be on or off.`
  if (param.type === 'enum' && !param.options?.some(option => option.value === value)) return `${param.label} has an unknown option.`
  return null
}

export function validateValues(def: ModelDefinition, values: Record<string, ParamValue>): string[] {
  return [...COMMON_PARAMS, ...def.parameters].map(param => validateParam(param, values[param.key])).filter((message): message is string => message !== null)
}

export function validateDefinition(def: Partial<ModelDefinition>): string[] {
  const errors: string[] = []
  if (!def.name?.trim()) errors.push('Model name is required.')
  if (!def.kind) errors.push('Inference kind is required.')
  if (!def.classes?.length && def.status !== 'absent' && def.kind !== 'geometric-rule' && def.kind !== 'tracker-rule') {
    errors.push('Add at least one detection class.')
  }
  const ids = new Set<string>()
  for (const item of def.classes ?? []) {
    if (!item.id.trim() || !item.label.trim()) errors.push('Every class needs an id and a label.')
    if (ids.has(item.id)) errors.push(`Duplicate class id "${item.id}".`)
    ids.add(item.id)
    if (!(item.defaultThreshold > 0 && item.defaultThreshold < 1)) errors.push(`Class "${item.label}" threshold must be between 0 and 1.`)
  }
  const keys = new Set<string>(COMMON_PARAMS.map(param => param.key))
  for (const param of def.parameters ?? []) {
    if (keys.has(param.key)) errors.push(`Duplicate parameter "${param.key}".`)
    keys.add(param.key)
    if (param.min !== undefined && param.max !== undefined && param.min > param.max) errors.push(`Parameter "${param.label}" has min above max.`)
    const bad = validateParam(param, param.default)
    if (bad) errors.push(`Default for ${bad}`)
  }
  return errors
}
