import { readJson, writeJson } from '@/lib/storage'
import { validateCamera, type Camera, type CameraAssignment } from '@/domain/camera'
import { validateDefinition } from '@/domain/validate'
import type { ModelDefinition, ModelInstance } from '@/domain/model'
import type { AccessAudit, ShareGroup, SharePolicy } from '@/domain/sharing'
import type { Services } from '../contracts'
import { demoAnalytics, demoAssignments, demoCameras, demoModelDefinitions, hash } from './seed'

/**
 * Demo adapter. Reads seed data, keeps edits in browser storage per plant and
 * simulates latency. It is the only module that knows data is fake.
 */
const key = (siteId: string, entity: string) => `safeact:svc:v1:${siteId}:${entity}`
const changed = () => { if (typeof window !== 'undefined') window.dispatchEvent(new Event('safeact:cameras-changed')) }
const same = (a: CameraAssignment, b: CameraAssignment) => a.cameraId === b.cameraId && a.instanceId === b.instanceId && (a.moduleId ?? '') === (b.moduleId ?? '')
// Once edited, the stored list replaces the seed entirely so removals stay removed.
function loadAssignments(siteId: string): CameraAssignment[] {
  const stored = readJson<CameraAssignment[] | null>(key(siteId, 'assignments'), null)
  return stored ?? demoAssignments(siteId, demoCameras(siteId), demoModelDefinitions())
}
const delay = <T,>(value: T): Promise<T> => new Promise(resolve => setTimeout(() => resolve(value), 40))
const upsert = <T extends { id: string }>(list: T[], item: T): T[] => list.some(existing => existing.id === item.id) ? list.map(existing => existing.id === item.id ? item : existing) : [...list, item]

export function createDemoServices(): Services {
  return {
    source: 'demo',
    models: {
      listDefinitions: async () => delay(upsertAll(demoModelDefinitions(), readJson<ModelDefinition[]>(key('fleet', 'definitions'), []))),
      saveDefinition: async def => {
        const errors = validateDefinition(def)
        if (errors.length) throw new Error(errors.join(' '))
        writeJson(key('fleet', 'definitions'), upsert(readJson<ModelDefinition[]>(key('fleet', 'definitions'), []), def))
        return delay(def)
      },
      listInstances: async siteId => delay(readJson<ModelInstance[]>(key(siteId, 'instances'), [])),
      saveInstance: async instance => {
        writeJson(key(instance.siteId, 'instances'), upsert(readJson<ModelInstance[]>(key(instance.siteId, 'instances'), []), instance))
        return delay(instance)
      },
    },
    cameras: {
      list: async siteId => delay(upsertAll(demoCameras(siteId), readJson<Camera[]>(key(siteId, 'cameras'), [])).filter(camera => !readJson<string[]>(key(siteId, 'removed'), []).includes(camera.id))),
      save: async camera => {
        const errors = validateCamera(camera)
        if (errors.length) throw new Error(errors.join(' '))
        writeJson(key(camera.siteId, 'cameras'), upsert(readJson<Camera[]>(key(camera.siteId, 'cameras'), []), camera))
        changed()
        return delay(camera)
      },
      remove: async (siteId, cameraId) => {
        writeJson(key(siteId, 'cameras'), readJson<Camera[]>(key(siteId, 'cameras'), []).filter(camera => camera.id !== cameraId))
        writeJson(key(siteId, 'assignments'), loadAssignments(siteId).filter(item => item.cameraId !== cameraId))
        writeJson(key(siteId, 'removed'), [...new Set([...readJson<string[]>(key(siteId, 'removed'), []), cameraId])])
        changed()
        await delay(undefined)
      },
      // Deterministic so the wizard can show both outcomes without a network.
      testConnection: async camera => {
        const errors = validateCamera(camera)
        if (errors.length) return delay({ ok: false, message: errors[0] })
        const bucket = hash(camera.streamUrl ?? '') % 10
        return delay(bucket < 8 ? { ok: true, latencyMs: 40 + bucket * 9, message: 'Stream reachable (demo result).' } : { ok: false, message: 'Connection timed out (demo result).' })
      },
      listAssignments: async siteId => delay(loadAssignments(siteId)),
      saveAssignment: async (siteId, assignment) => {
        writeJson(key(siteId, 'assignments'), [...loadAssignments(siteId).filter(item => !same(item, assignment)), assignment])
        changed()
        await delay(undefined)
      },
      removeAssignment: async (siteId, cameraId, instanceId, moduleId) => {
        writeJson(key(siteId, 'assignments'), loadAssignments(siteId).filter(item => !(item.cameraId === cameraId && item.instanceId === instanceId && (moduleId === undefined || item.moduleId === moduleId))))
        changed()
        await delay(undefined)
      },
    },
    analytics: {
      plant: async query => {
        const result = demoAnalytics(query)
        if (!result) throw new Error(`Unknown plant ${query.siteId}`)
        return delay(result)
      },
    },
    sharing: {
      listPolicies: async siteId => delay(readJson<SharePolicy[]>(key(siteId, 'policies'), [])),
      savePolicy: async policy => {
        writeJson(key(policy.sourceSiteId, 'policies'), upsert(readJson<SharePolicy[]>(key(policy.sourceSiteId, 'policies'), []), policy))
        return delay(policy)
      },
      listGroups: async siteId => delay(readJson<ShareGroup[]>(key(siteId, 'groups'), [])),
      saveGroup: async group => {
        writeJson(key(group.siteId, 'groups'), upsert(readJson<ShareGroup[]>(key(group.siteId, 'groups'), []), group))
        return delay(group)
      },
      deleteGroup: async (siteId, groupId) => {
        writeJson(key(siteId, 'groups'), readJson<ShareGroup[]>(key(siteId, 'groups'), []).filter(group => group.id !== groupId))
        await delay(undefined)
      },
      listAudit: async siteId => delay(readJson<AccessAudit[]>(key(siteId, 'audit'), [])),
      recordAudit: async entry => {
        const entries = readJson<AccessAudit[]>(key(entry.siteId, 'audit'), [])
        writeJson(key(entry.siteId, 'audit'), [{ ...entry, id: `a${entries.length + 1}-${Date.now()}`, at: new Date().toISOString() }, ...entries].slice(0, 500))
        await delay(undefined)
      },
    },
  }
}

function upsertAll<T extends { id: string }>(base: T[], overrides: T[]): T[] {
  return overrides.reduce((list, item) => upsert(list, item), base)
}
