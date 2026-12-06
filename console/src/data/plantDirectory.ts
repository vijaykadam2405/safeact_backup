import { readJson, writeJson } from '@/lib/storage'
import { APPLIANCES } from '@/registry'
import { PLANTS, type PlantSummary } from '@/registry/fleet'
import { SERVICE_STORAGE_PREFIX } from '@/services/changes'

export const PLANT_DIRECTORY_KEY = `${SERVICE_STORAGE_PREFIX}fleet:plants`
export const PLANT_DIRECTORY_CHANGED = 'safeact:plants-changed'

export function listPlants(): PlantSummary[] {
  return [...PLANTS, ...readJson<PlantSummary[]>(PLANT_DIRECTORY_KEY, [])]
}

export function addPlant(input: Pick<PlantSummary, 'name' | 'city' | 'state' | 'lat' | 'lon'>, applianceId: string): PlantSummary {
  const name = input.name.trim(), city = input.city.trim(), state = input.state.trim()
  if (!name || !city || !state) throw new Error('Enter a plant name, city and state.')
  if (!Number.isFinite(input.lat) || input.lat < -90 || input.lat > 90 || !Number.isFinite(input.lon) || input.lon < -180 || input.lon > 180) {
    throw new Error('Enter valid decimal coordinates.')
  }
  const appliance = APPLIANCES.find(item => item.id === applianceId)
  if (!appliance) throw new Error('Choose an edge appliance.')
  const plants = listPlants()
  if (plants.some(plant => plant.city.toLowerCase() === city.toLowerCase() && plant.name.toLowerCase() === name.toLowerCase())) {
    throw new Error('A plant with this name already exists in this city.')
  }
  const plant: PlantSummary = {
    ...input, id: `site-${crypto.randomUUID()}`, name, city, state, appliance: appliance.name,
    cameras: 0, camerasArmed: 0, gpuPct: 0, openAlarms: 0, criticalAlarms: 0, status: 'offline', shift: '—',
  }
  const custom = readJson<PlantSummary[]>(PLANT_DIRECTORY_KEY, [])
  if (!writeJson(PLANT_DIRECTORY_KEY, [...custom, plant])) throw new Error('Browser storage is unavailable. The plant was not saved.')
  window.dispatchEvent(new Event(PLANT_DIRECTORY_CHANGED))
  return plant
}
