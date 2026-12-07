import type { InferenceKindId, Licence, ModelStatus } from '@/registry/types'

/**
 * Generic model framework. A model is described entirely by data; the Command
 * Deck renders its classes, parameters and thresholds from this shape, so a new
 * model is a new definition and not a new component.
 */
export type ParamType = 'number' | 'range' | 'enum' | 'bool' | 'string'
export type ParamValue = number | string | boolean

export interface ParamDef {
  key: string
  label: string
  type: ParamType
  group: string
  default: ParamValue
  min?: number
  max?: number
  step?: number
  unit?: string
  options?: { value: string; label: string }[]
  help?: string
  required?: boolean
}

export interface ClassDef {
  id: string
  label: string
  severity: 'critical' | 'warning' | 'info'
  defaultThreshold: number
  enabled: boolean
}

export interface ModelDefinition {
  id: string
  name: string
  version: string
  kind: InferenceKindId
  arch?: string
  note?: string
  artefacts?: { weights?: string; onnx?: string; engine?: string; host?: string }
  costOverride?: number
  moduleIds: string[]
  classes: ClassDef[]
  parameters: ParamDef[]
  /** Event types the model can raise. */
  outputs: string[]
  /** Requirements a camera must meet; drives the compatibility check. */
  requires: { minWidth?: number; minFps?: number; needsScale?: boolean }
  licence: Licence
  status: ModelStatus
  revision?: number
}

/** A model as configured for one plant. */
export interface ModelInstance {
  id: string
  siteId: string
  modelId: string
  enabled: boolean
  values: Record<string, ParamValue>
  classOverrides: Record<string, { enabled?: boolean; threshold?: number }>
}

/** Parameters every model gets; definitions add their own on top. */
export const COMMON_PARAMS: ParamDef[] = [
  { key: 'confidence', label: 'Confidence threshold', type: 'range', group: 'Thresholds', default: 0.5, min: 0.05, max: 0.99, step: 0.01, required: true },
  { key: 'iou', label: 'Overlap (IoU) threshold', type: 'range', group: 'Thresholds', default: 0.45, min: 0.1, max: 0.95, step: 0.01 },
  { key: 'minDurationSec', label: 'Minimum duration', type: 'number', group: 'Events', default: 2, min: 0, max: 600, step: 1, unit: 's', help: 'A detection must persist this long before it raises an event.' },
]

export function defaultValues(def: ModelDefinition): Record<string, ParamValue> {
  return Object.fromEntries([...COMMON_PARAMS, ...def.parameters].map(param => [param.key, param.default]))
}

export function createInstance(def: ModelDefinition, siteId: string): ModelInstance {
  return { id: `${siteId}:${def.id}`, siteId, modelId: def.id, enabled: false, values: defaultValues(def), classOverrides: {} }
}

export function effectiveThreshold(def: ModelDefinition, instance: ModelInstance, classId: string): number {
  const own = instance.classOverrides[classId]?.threshold
  if (typeof own === 'number') return own
  return def.classes.find(item => item.id === classId)?.defaultThreshold ?? Number(instance.values.confidence ?? 0.5)
}
