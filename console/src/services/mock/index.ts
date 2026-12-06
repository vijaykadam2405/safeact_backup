import { readJson, writeJson } from '@/lib/storage'
import { validateCamera, type Camera, type CameraAssignment } from '@/domain/camera'
import { validateDefinition } from '@/domain/validate'
import type { ModelDefinition, ModelInstance } from '@/domain/model'
import type { AccessAudit, ShareGroup, SharePolicy } from '@/domain/sharing'
import type { Services } from '../contracts'
import { CAMERA_DATA_CHANGED, SERVICE_STORAGE_PREFIX } from '../changes'
import { demoAnalytics, demoAssignments, demoCameras, demoModelDefinitions, hash } from './seed'

/**
 * Demo adapter. Reads seed data, keeps edits in browser storage per plant and
 * simulates latency. It is the only module that knows data is fake.
 */
const key = (siteId: string, entity: string) => `${SERVICE_STORAGE_PREFIX}${siteId}:${entity}`
const changed = () => { if (typeof window !== 'undefined') window.dispatchEvent(new Event(CAMERA_DATA_CHANGED)) }
const same = (a: CameraAssignment, b: CameraAssignment) => a.cameraId === b.cameraId && a.instanceId === b.instanceId && (a.moduleId ?? '') === (b.moduleId ?? '')
const normalizeSingleModule = (def: ModelDefinition): ModelDefinition => ({
  ...def,
  moduleIds: def.moduleIds.length > 1 ? [def.moduleIds[0]] : def.moduleIds,
})
const definitionEdits = () => readJson<ModelDefinition[]>(key('fleet', 'definitions'), []).map(normalizeSingleModule)
const loadDefinitions = () => upsertAll(demoModelDefinitions(), definitionEdits())
// Once edited, the stored list replaces the seed entirely so removals stay removed.
function loadAssignments(siteId: string): CameraAssignment[] {
  const stored = readJson<CameraAssignment[] | null>(key(siteId, 'assignments'), null)
  return stored ?? demoAssignments(siteId, demoCameras(siteId), demoModelDefinitions())
}

function loadCameras(siteId: string): Camera[] {
  const removed = new Set(readJson<string[]>(key(siteId, 'removed'), []))
  const edits = readJson<Camera[]>(key(siteId, 'cameras'), [])
  return upsertAll(demoCameras(siteId).filter(camera => !removed.has(camera.id)), edits)
}

function persist(storageKey: string, value: unknown) {
  if (!writeJson(storageKey, value)) throw new Error('Browser storage is unavailable. Your changes were not saved.')
}
const delay = <T,>(value: T): Promise<T> => new Promise(resolve => setTimeout(() => resolve(value), 40))
const upsert = <T extends { id: string }>(list: T[], item: T): T[] => list.some(existing => existing.id === item.id) ? list.map(existing => existing.id === item.id ? item : existing) : [...list, item]

export function createDemoServices(): Services {
  return {
    source: 'demo',
    models: {
      listDefinitions: async () => delay(loadDefinitions()),
      saveDefinition: async (def, options) => {
        const cleanDef = normalizeSingleModule(def)
        const errors = validateDefinition(cleanDef)
        if (errors.length) throw new Error(errors.join(' '))
        if (options?.createOnly && loadDefinitions().some(item => item.id === cleanDef.id)) throw new Error('A model with this name already exists.')
        persist(key('fleet', 'definitions'), upsert(definitionEdits(), cleanDef))
        changed()
        return delay(cleanDef)
      },
      addClass: async (modelId, check) => {
        const current = loadDefinitions().find(model => model.id === modelId)
        if (!current) throw new Error('This model is no longer in the registry.')
        const model = { ...current, classes: [...current.classes, check] }
        const errors = validateDefinition(model)
        if (errors.length) throw new Error(errors.join(' '))
        persist(key('fleet', 'definitions'), upsert(definitionEdits(), model))
        changed()
        return delay(model)
      },
      listInstances: async siteId => delay(readJson<ModelInstance[]>(key(siteId, 'instances'), [])),
      saveInstance: async instance => {
        persist(key(instance.siteId, 'instances'), upsert(readJson<ModelInstance[]>(key(instance.siteId, 'instances'), []), instance))
        changed()
        return delay(instance)
      },
    },
    cameras: {
      list: async siteId => delay(loadCameras(siteId)),
      save: async camera => {
        const errors = validateCamera(camera)
        if (errors.length) throw new Error(errors.join(' '))
        persist(key(camera.siteId, 'cameras'), upsert(readJson<Camera[]>(key(camera.siteId, 'cameras'), []), camera))
        changed()
        return delay(camera)
      },
      saveBatch: async (siteId, batch) => {
        for (const camera of batch) {
          const errors = validateCamera(camera)
          if (errors.length) throw new Error(`${camera.id}: ${errors[0]}`)
        }
        // Chunk commits cleanly (~50 per batch transaction) and notify listeners once.
        let current = readJson<Camera[]>(key(siteId, 'cameras'), [])
        for (let i = 0; i < batch.length; i += 50) {
          const chunk = batch.slice(i, i + 50)
          current = upsertAll(current, chunk)
        }
        persist(key(siteId, 'cameras'), current)
        changed()
        return delay(batch)
      },
      remove: async (siteId, cameraId) => {
        const cameraKey = key(siteId, 'cameras')
        const assignmentKey = key(siteId, 'assignments')
        const removalKey = key(siteId, 'removed')
        const edits = readJson<Camera[]>(cameraKey, [])
        const assignments = loadAssignments(siteId)
        const removed = readJson<string[]>(removalKey, [])
        persist(cameraKey, edits.filter(camera => camera.id !== cameraId))
        try {
          persist(assignmentKey, assignments.filter(item => item.cameraId !== cameraId))
          try {
            persist(removalKey, [...new Set([...removed, cameraId])])
          } catch (error) {
            persist(assignmentKey, assignments)
            throw error
          }
        } catch (error) {
          persist(cameraKey, edits)
          throw error
        }
        changed()
        await delay(undefined)
      },
      testConnection: async camera => {
        const errors = validateCamera(camera)
        if (errors.length) return delay({ ok: false, message: errors[0] })
        const url = (camera.streamUrl ?? '').toLowerCase()
        if (url.includes('badpass')) return { ok: false, message: 'Wrong password / authentication rejected' }
        if (url.includes('timeout')) return { ok: false, message: 'Connection timeout — host unreachable' }
        if (url.includes('nostream')) return { ok: false, message: 'No video stream returned on sub-stream' }
        if ((camera.width ?? 0) < 640) return { ok: false, message: `Low resolution (${camera.width}px < 640px min)` }
        const latencyMs = 28 + (hash(camera.streamUrl ?? '') % 45)
        return { ok: true, latencyMs, message: `Stream reachable (${latencyMs} ms)` }
      },
      listAssignments: async siteId => delay(loadAssignments(siteId)),
      saveAssignment: async (siteId, assignment) => {
        persist(key(siteId, 'assignments'), [...loadAssignments(siteId).filter(item => !same(item, assignment)), assignment])
        changed()
        await delay(undefined)
      },
      saveAssignmentsBatch: async (siteId, batch) => {
        let current = loadAssignments(siteId)
        for (let i = 0; i < batch.length; i += 50) {
          const chunk = batch.slice(i, i + 50)
          const chunkKeys = new Set(chunk.map(c => `${c.cameraId}|${c.instanceId}|${c.moduleId ?? ''}`))
          current = [...current.filter(item => !chunkKeys.has(`${item.cameraId}|${item.instanceId}|${item.moduleId ?? ''}`)), ...chunk]
        }
        persist(key(siteId, 'assignments'), current)
        changed()
        await delay(undefined)
      },
      replaceCameraAssignments: async (siteId, cameraId, expected, next) => {
        if (!loadCameras(siteId).some(camera => camera.id === cameraId)) throw new Error('This camera is no longer in the inventory.')
        if (next.some(item => item.cameraId !== cameraId)) throw new Error('Every assignment must target the selected camera.')
        const all = loadAssignments(siteId)
        const current = all.filter(item => item.cameraId === cameraId)
        if (JSON.stringify(current) !== JSON.stringify(expected)) {
          throw new Error('The saved assignments changed while this cart was open. Reload the saved assignments and try again.')
        }
        persist(key(siteId, 'assignments'), [...all.filter(item => item.cameraId !== cameraId), ...next])
        changed()
        await delay(undefined)
      },
      removeAssignment: async (siteId, cameraId, instanceId, moduleId) => {
        persist(key(siteId, 'assignments'), loadAssignments(siteId).filter(item => !(item.cameraId === cameraId && item.instanceId === instanceId && (moduleId === undefined || item.moduleId === moduleId))))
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
        persist(key(group.siteId, 'groups'), upsert(readJson<ShareGroup[]>(key(group.siteId, 'groups'), []), group))
        return delay(group)
      },
      deleteGroup: async (siteId, groupId) => {
        persist(key(siteId, 'groups'), readJson<ShareGroup[]>(key(siteId, 'groups'), []).filter(group => group.id !== groupId))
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
