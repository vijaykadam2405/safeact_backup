import { CAMERAS, RESOLVED_MODULES, modelCost } from '@/registry'
import type { ApplianceDef, CameraDef, ResolvedModule } from '@/registry'

export interface CameraLoad {
  cameraId: string
  units: number
  moduleIds: string[]
  pct: number
  ingestMbps: number
}

export interface PlantLoad {
  byCamera: Map<string, CameraLoad>
  armedCameras: string[]
  totalUnits: number
  gpuPct: number
  ingestMbps: number
  ingestPctOfLink: number
  /** Cameras that could still be armed at the current average per-camera cost. */
  headroomCameras: number
  overBudget: boolean
  needsSharding: boolean
}

export interface LoadInput {
  /** moduleId -> cameraId[] */
  assignment: Record<string, string[]>
  /** moduleId -> capabilityId -> enabled */
  enabled: Record<string, Record<string, boolean>>
  appliance: ApplianceDef
  liveFps: number
  cameras?: CameraDef[]
}

function activeUnits(module: ResolvedModule, flags: Record<string, boolean>): number {
  const active = module.capabilities.filter(capability => flags[capability.id] && capability.availability === 'available')
  const models = new Map(active.flatMap(capability => capability.models.map(model => [model.id, model] as const)))
  return [...models.values()].reduce((sum, model) => sum + modelCost(model), 0)
    + active.reduce((sum, capability) => sum + (capability.overhead ?? 0), 0)
}

/**
 * Inference load for the whole plant.
 *
 * Per camera we sum the cost of every enabled capability across every module
 * assigned to it, multiply by the live frame rate, and scale by the measured
 * cost of one unit-fps on the chosen appliance. Pass 2 is deliberately absent:
 * it is event-driven, so it does not belong in a continuous budget.
 */
export function computeLoad({ assignment, enabled, appliance, liveFps, cameras = CAMERAS }: LoadInput): PlantLoad {
  const byCamera = new Map<string, CameraLoad>()
  const cameraById = new Map(cameras.map(camera => [camera.id, camera]))

  for (const mod of RESOLVED_MODULES) {
    const flags = enabled[mod.id] ?? {}
    const units = activeUnits(mod, flags)
    if (units <= 0) continue
    for (const camId of assignment[mod.id] ?? []) {
      const cam = cameraById.get(camId)
      if (!cam) continue
      const entry =
        byCamera.get(camId) ??
        { cameraId: camId, units: 0, moduleIds: [], pct: 0, ingestMbps: cam.ingestMbps }
      entry.units += units
      if (units > 0 && !entry.moduleIds.includes(mod.id)) entry.moduleIds.push(mod.id)
      byCamera.set(camId, entry)
    }
  }

  let totalUnits = 0
  for (const entry of byCamera.values()) {
    entry.pct = entry.units * liveFps * appliance.pctPerUnitFps
    totalUnits += entry.units
  }

  const armedCameras = [...byCamera.keys()]
  const gpuPct = totalUnits * liveFps * appliance.pctPerUnitFps
  const ingestMbps = [...byCamera.values()].reduce((s, c) => s + c.ingestMbps, 0)

  const avgPerCamera = armedCameras.length ? gpuPct / armedCameras.length : 0
  const headroomCameras =
    avgPerCamera > 0.001 ? Math.max(0, Math.floor((100 - gpuPct) / avgPerCamera)) : 0

  return {
    byCamera,
    armedCameras,
    totalUnits,
    gpuPct,
    ingestMbps,
    // 70% of the link is the sane working ceiling, not 100%.
    ingestPctOfLink: (ingestMbps / (appliance.linkMbps * 0.7)) * 100,
    headroomCameras,
    overBudget: gpuPct > 92,
    needsSharding: armedCameras.length > appliance.shardAbove,
  }
}

/** Cost of one camera running one module, used by the inspector. */
export function moduleCostPerCamera(
  moduleId: string,
  enabled: Record<string, Record<string, boolean>>,
  appliance: ApplianceDef,
  liveFps: number,
): number {
  const mod = RESOLVED_MODULES.find((m) => m.id === moduleId)
  if (!mod) return 0
  const flags = enabled[moduleId] ?? {}
  const units = activeUnits(mod, flags)
  return units * liveFps * appliance.pctPerUnitFps
}
