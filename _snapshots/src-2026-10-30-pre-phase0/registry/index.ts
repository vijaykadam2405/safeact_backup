import { INFERENCE_KINDS } from './inferenceKinds'
import { MODELS } from './models'
import { MODULES } from './modules'
import { SHIPPABLE } from './types'
import type {
  Availability,
  CapabilityDef,
  ModelDef,
  ResolvedCapability,
  ResolvedModule,
} from './types'

export * from './types'
export { INFERENCE_KINDS } from './inferenceKinds'
export { MODELS } from './models'
export { APPLIANCES, CAMERAS, SITE, DEFAULT_ASSIGNMENT, EVENTS } from './plant'

const MODEL_BY_ID = new Map(MODELS.map((m) => [m.id, m]))

export const getModel = (id: string): ModelDef | undefined => MODEL_BY_ID.get(id)

/** Cost of one model per camera-frame: its own override, else its kind's base. */
export function modelCost(model: ModelDef): number {
  return model.costOverride ?? INFERENCE_KINDS[model.kind].baseCost
}

/**
 * Availability is derived, never declared.
 *
 *  unbuilt     — at least one required model is missing or has status 'absent'
 *  unlicensed  — every model exists, but one cannot be shipped on its licence
 *  degraded    — everything resolves, but one model fails on this domain
 *  available   — good to switch on
 */
function deriveAvailability(models: ModelDef[], missing: string[]): Availability {
  if (missing.length || models.some((m) => m.status === 'absent')) return 'unbuilt'
  if (models.some((m) => !SHIPPABLE[m.licence])) return 'unlicensed'
  if (models.some((m) => m.status === 'degraded')) return 'degraded'
  return 'available'
}

/**
 * Cost of a capability per camera-frame.
 *
 * A capability that shares a pass with another in the same module adds only its
 * own overhead — reading helmets off a detector that is already running for
 * person presence costs nothing extra.
 */
function capabilityCost(cap: CapabilityDef, models: ModelDef[]): number {
  const overhead = cap.overhead ?? 0
  if (cap.sharesPassWith) return overhead
  return models.reduce((sum, m) => sum + modelCost(m), 0) + overhead
}

export function resolveCapability(moduleId: string, cap: CapabilityDef): ResolvedCapability {
  const models: ModelDef[] = []
  const missing: string[] = []
  for (const id of cap.requires) {
    const m = MODEL_BY_ID.get(id)
    if (m) models.push(m)
    else missing.push(id)
  }
  return {
    ...cap,
    moduleId,
    models,
    missing,
    availability: deriveAvailability(models, missing),
    cost: capabilityCost(cap, models),
  }
}

export function resolveModule(id: string): ResolvedModule | undefined {
  const def = MODULES.find((m) => m.id === id)
  if (!def) return undefined
  const capabilities = def.capabilities.map((c) => resolveCapability(def.id, c))

  const total = capabilities.length
  const available = capabilities.filter((c) => c.availability === 'available').length
  const blocked = capabilities.filter((c) => c.availability !== 'available').length

  const readiness: ResolvedModule['readiness'] =
    available === 0 ? 'planned' : blocked === 0 ? 'ready' : available >= blocked ? 'ready' : 'partial'

  // Every distinct model this module touches, in registry order.
  const seen = new Set<string>()
  const models: ModelDef[] = []
  for (const cap of capabilities) {
    for (const m of cap.models) {
      if (!seen.has(m.id)) { seen.add(m.id); models.push(m) }
    }
    for (const id of cap.missing) {
      if (!seen.has(id)) {
        seen.add(id)
        models.push({
          id,
          name: id,
          kind: 'detector',
          arch: 'not in registry',
          classes: [],
          metric: { value: null, display: '—', label: 'unregistered' },
          licence: 'unknown',
          status: 'absent',
        })
      }
    }
  }

  return { ...def, capabilities, models, readiness, counts: { total, available, blocked } }
}

export const RESOLVED_MODULES: ResolvedModule[] = MODULES.map((m) => resolveModule(m.id)!)

export const moduleById = (id: string) => RESOLVED_MODULES.find((m) => m.id === id)
