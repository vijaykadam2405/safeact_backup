import { CAMERAS, DEFAULT_ASSIGNMENT, EVENTS } from '@/registry/plant'
import { EVIDENCE, PLANTS } from '@/registry/fleet'
import type { CameraDef, EventRecord } from '@/registry/types'

export function plantFixtures(siteId: string): { cameras: CameraDef[]; assignment: Record<string, string[]>; events: EventRecord[] } {
  // The original detailed inventory belongs to Chakan only. Other plants retain
  // their existing summaries/evidence; no camera inventory has been supplied.
  if (siteId === 'chakan') return { cameras: CAMERAS, assignment: DEFAULT_ASSIGNMENT, events: EVENTS }
  return { cameras: [], assignment: {}, events: EVIDENCE.filter(item => item.siteId === siteId) }
}

export function getPlant(siteId: string) { return PLANTS.find(plant => plant.id === siteId) }
