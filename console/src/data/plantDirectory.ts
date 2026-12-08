import { realWorkspace } from '@/auth/workspace'
import { readJson, writeJson } from '@/lib/storage'
import { APPLIANCES, RESOLVED_MODULES } from '@/registry'
import { PLANTS, type PlantSummary } from '@/registry/fleet'
import { SERVICE_STORAGE_PREFIX } from '@/services/changes'
import { PLANT_CONFIGURATION_CHANGED, PLANT_CONFIGURATION_PREFIX, type Configuration } from '@/state/plantConfiguration'

export const PLANT_DIRECTORY_KEY = `${SERVICE_STORAGE_PREFIX}fleet:plants`
export const PLANT_DIRECTORY_CHANGED = 'safeact:plants-changed'
export const PLANT_SHIFTS = ['A', 'B', 'C', '24×7'] as const
export const PLANT_LIVE_FPS_OPTIONS = [1, 2, 5] as const

let backendSites: PlantSummary[] | null = null

export function setBackendSites(sites: PlantSummary[] | null) {
  backendSites = sites
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(PLANT_DIRECTORY_CHANGED))
  }
}

export function listPlants(): PlantSummary[] {
  if (backendSites !== null) return backendSites
  return [...(realWorkspace ? [] : PLANTS), ...readJson<PlantSummary[]>(PLANT_DIRECTORY_KEY, [])]
}

const nameKey = (name: string) => name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase()

export function plantNameTaken(name: string, plants = listPlants()) {
  const key = nameKey(name)
  return Boolean(key) && plants.some(plant => nameKey(plant.name) === key)
}

export type PlantInput = Pick<PlantSummary, 'name' | 'city' | 'state' | 'lat' | 'lon'> & {
  address?: string
  shift?: string
}

export interface PlantInitialConfig {
  applianceId?: string
  liveFps?: number
}

/**
 * Validate and persist a plant record and its initial edge configuration.
 */
export async function addPlant(input: PlantInput, config?: PlantInitialConfig): Promise<PlantSummary> {
  const save = () => savePlant(input, config)
  return navigator.locks ? navigator.locks.request(PLANT_DIRECTORY_KEY, save) : save()
}

function buildDefaultEnabled(): Configuration['enabled'] {
  const enabled: Configuration['enabled'] = {}
  for (const mod of RESOLVED_MODULES) {
    enabled[mod.id] = Object.fromEntries(
      mod.capabilities.map(cap => [cap.id, !realWorkspace && Boolean(cap.defaultOn) && cap.availability === 'available']),
    )
  }
  return enabled
}

function buildEmptyAssignment(): Configuration['assignment'] {
  return Object.fromEntries(RESOLVED_MODULES.map(mod => [mod.id, []]))
}

function savePlant(input: PlantInput, config?: PlantInitialConfig): PlantSummary {
  if (backendSites !== null) throw new Error('Plants are managed by the connected site directory. Register this plant on the server.')
  const name = input.name.trim()
  const city = input.city.trim()
  const state = input.state.trim()
  const address = input.address?.trim()
  const shift = input.shift?.trim() || '—'

  if (!name || !city || !state) {
    throw new Error('Enter a plant name, city, and state before saving.')
  }
  if (!Number.isFinite(input.lat) || input.lat < -90 || input.lat > 90 || !Number.isFinite(input.lon) || input.lon < -180 || input.lon > 180) {
    throw new Error('Select an exact plant location on the map or enter valid decimal coordinates.')
  }
  const requestedAppliance = config?.applianceId
    ? APPLIANCES.find(item => item.id === config.applianceId)
    : undefined
  if (config?.applianceId && !requestedAppliance) {
    throw new Error('Select a valid edge appliance before saving.')
  }
  if (
    config?.liveFps !== undefined &&
    !PLANT_LIVE_FPS_OPTIONS.includes(config.liveFps as (typeof PLANT_LIVE_FPS_OPTIONS)[number])
  ) {
    throw new Error('Select a valid live inference frame rate before saving.')
  }
  if (plantNameTaken(name)) {
    throw new Error('A plant with this name already exists. Choose a unique plant name.')
  }

  const plant: PlantSummary = {
    id: `site-${crypto.randomUUID()}`,
    name,
    city,
    state,
    ...(address ? { address } : {}),
    lat: +input.lat.toFixed(6),
    lon: +input.lon.toFixed(6),
    appliance: requestedAppliance ? requestedAppliance.name : 'not commissioned',
    cameras: 0,
    camerasArmed: 0,
    gpuPct: 0,
    openAlarms: 0,
    criticalAlarms: 0,
    status: 'offline',
    shift,
  }

  const custom = readJson<PlantSummary[]>(PLANT_DIRECTORY_KEY, [])
  if (!writeJson(PLANT_DIRECTORY_KEY, [...custom, plant])) {
    throw new Error('Browser storage is unavailable. The plant was not saved.')
  }

  const initialConfig: Configuration = {
    version: 1,
    applianceId: requestedAppliance?.id ?? APPLIANCES[0].id,
    liveFps: config?.liveFps ?? PLANT_LIVE_FPS_OPTIONS[0],
    enabled: buildDefaultEnabled(),
    assignment: buildEmptyAssignment(),
  }
  writeJson(`${PLANT_CONFIGURATION_PREFIX}${plant.id}`, initialConfig)
  window.dispatchEvent(new Event(PLANT_DIRECTORY_CHANGED))
  window.dispatchEvent(new Event(PLANT_CONFIGURATION_CHANGED))
  return plant
}
