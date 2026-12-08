import { realWorkspace, workspaceKey } from '@/auth/workspace'
import { APPLIANCES, RESOLVED_MODULES } from '@/registry'
import { getPlant, plantFixtures } from '@/data/plants'
import { readJson } from '@/lib/storage'

export type Enabled = Record<string, Record<string, boolean>>
export type Assignment = Record<string, string[]>
export interface Configuration { version: 1; applianceId: string; liveFps: number; enabled: Enabled; assignment: Assignment }

function initialConfiguration(siteId: string): Configuration {
  const fixtures = plantFixtures(siteId), plant = getPlant(siteId)
  const enabled: Enabled = {}, assignment: Assignment = {}
  for (const module of RESOLVED_MODULES) {
    enabled[module.id] = Object.fromEntries(module.capabilities.map(capability => [capability.id, !realWorkspace && Boolean(capability.defaultOn) && capability.availability === 'available']))
    assignment[module.id] = [...(fixtures.assignment[module.id] ?? [])]
  }
  return { version: 1, applianceId: plant?.appliance.includes('Ada') ? 'ada' : 'spark', liveFps: 1, enabled, assignment }
}

export const PLANT_CONFIGURATION_PREFIX = workspaceKey('safeact:configuration:v1:')
export const PLANT_CONFIGURATION_CHANGED = 'safeact:plant-configuration-changed'

export function loadConfiguration(siteId: string): Configuration {
  const fallback = initialConfiguration(siteId)
  const saved = readJson<Partial<Configuration>>(`${PLANT_CONFIGURATION_PREFIX}${siteId}`, {})
  if (saved.version !== 1) return fallback
  for (const module of RESOLVED_MODULES) {
    for (const capability of module.capabilities) {
      const value = saved.enabled?.[module.id]?.[capability.id]
      if (typeof value === 'boolean') fallback.enabled[module.id][capability.id] = value && capability.availability === 'available'
    }
    const assigned = saved.assignment?.[module.id]
    if (Array.isArray(assigned)) fallback.assignment[module.id] = [...new Set(assigned.filter((id): id is string => typeof id === 'string'))]
  }
  if (APPLIANCES.some(appliance => appliance.id === saved.applianceId)) fallback.applianceId = saved.applianceId!
  if ([1, 2, 5].includes(saved.liveFps ?? 0)) fallback.liveFps = saved.liveFps!
  return fallback
}
