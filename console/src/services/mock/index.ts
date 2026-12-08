import { realWorkspace } from '@/auth/workspace'
import { RESOLVED_MODULES } from '@/registry'
import { readJson, writeJson } from '@/lib/storage'
import { listPlants } from '@/data/plantDirectory'
import {
  cameraCompatibility,
  deriveLifecycleState,
  stripStreamUrlCredentials,
  validateCamera,
  type Camera,
  type CameraAssignment,
} from '@/domain/camera'
import { validateDefinition } from '@/domain/validate'
import type { ModelDefinition, ModelInstance } from '@/domain/model'
import type { AccessAudit, ShareGroup, SharePolicy } from '@/domain/sharing'
import type { Services } from '../contracts'
import { CAMERA_DATA_CHANGED, SERVICE_STORAGE_PREFIX, SHARING_DATA_CHANGED } from '../changes'
import { demoAnalytics, demoAssignments, demoCameras, demoModelDefinitions, hash } from './seed'

/**
 * Demo adapter. Reads seed data, keeps edits in browser storage per plant and
 * simulates latency. It is the only module that knows data is fake.
 */
const key = (siteId: string, entity: string) => `${SERVICE_STORAGE_PREFIX}${siteId}:${entity}`
const changed = () => { if (typeof window !== 'undefined') window.dispatchEvent(new Event(CAMERA_DATA_CHANGED)) }
const sharingChanged = () => { if (typeof window !== 'undefined') window.dispatchEvent(new Event(SHARING_DATA_CHANGED)) }
const same = (a: CameraAssignment, b: CameraAssignment) => a.cameraId === b.cameraId && a.instanceId === b.instanceId && (a.moduleId ?? '') === (b.moduleId ?? '')
const normalizeSingleModule = (def: ModelDefinition): ModelDefinition => ({
  ...def,
  moduleIds: def.moduleIds.length > 1 ? [def.moduleIds[0]] : def.moduleIds,
})
const definitionEdits = () => readJson<ModelDefinition[]>(key('fleet', 'definitions'), []).map(normalizeSingleModule)
const loadDefinitions = () => upsertAll(realWorkspace ? [] : demoModelDefinitions(), definitionEdits())

// Once edited, the stored list replaces the seed entirely so removals stay removed.
function loadAssignments(siteId: string): CameraAssignment[] {
  const stored = readJson<CameraAssignment[] | null>(key(siteId, 'assignments'), null)
  return stored ?? (realWorkspace ? [] : demoAssignments(siteId, demoCameras(siteId), demoModelDefinitions()))
}

function sanitizeCamera(camera: Camera): Camera {
  return { ...camera, streamUrl: stripStreamUrlCredentials(camera.streamUrl) }
}

function loadCameras(siteId: string): Camera[] {
  const removed = new Set(readJson<string[]>(key(siteId, 'removed'), []))
  const edits = readJson<Camera[]>(key(siteId, 'cameras'), []).map(sanitizeCamera)
  return upsertAll((realWorkspace ? [] : demoCameras(siteId)).filter(camera => !removed.has(camera.id)), edits).map(sanitizeCamera)
}

function endpoint(value: string) {
  try { return new URL(value.trim()).href } catch { return value.trim() }
}

function persist(storageKey: string, value: unknown) {
  if (!writeJson(storageKey, value)) throw new Error('Browser storage is unavailable. Your changes were not saved.')
}
const delay = <T,>(value: T): Promise<T> => new Promise(resolve => setTimeout(() => resolve(value), 40))
const upsert = <T extends { id: string }>(list: T[], item: T): T[] => list.some(existing => existing.id === item.id) ? list.map(existing => existing.id === item.id ? item : existing) : [...list, item]

function modelIdFromInstance(siteId: string, instanceId: string): string {
  return instanceId.startsWith(`${siteId}:`) ? instanceId.slice(siteId.length + 1) : instanceId
}

function validateAssignmentRecord(
  siteId: string,
  record: CameraAssignment,
  cameras: Camera[],
  definitions: ModelDefinition[],
) {
  const camera = cameras.find(item => item.id === record.cameraId)
  if (!camera) throw new Error(`Camera ${record.cameraId} is no longer in the plant inventory.`)
  const modelId = modelIdFromInstance(siteId, record.instanceId)
  const def = definitions.find(item => item.id === modelId)
  if (!def) throw new Error(`Model "${modelId}" was not found in the registry.`)
  if (!def.moduleIds.length) throw new Error('Choose a category before assigning this model.')
  if (record.moduleId && !def.moduleIds.includes(record.moduleId)) throw new Error('This model does not belong to the selected category.')
  if (record.instanceId !== `${siteId}:${modelId}`) {
    throw new Error(`Model instance ${record.instanceId} does not belong to plant ${siteId}.`)
  }
  const fit = cameraCompatibility(camera, def)
  if (!fit.ok) throw new Error(`${camera.name} (${camera.id}) cannot run ${def.name}: ${fit.reasons.join(', ')}.`)
  const validClasses = new Set(def.classes.map(item => item.id))
  const invalid = record.enabledClasses.find(classId => !validClasses.has(classId))
  if (invalid) throw new Error(`Detection class "${invalid}" does not exist on ${def.name}.`)
}

export function createDemoServices(): Services {
  return {
    source: realWorkspace ? 'local' : 'demo',
    models: {
      listDefinitions: async () => delay(loadDefinitions()),
      saveDefinition: async (def, options) => {
        if (def.moduleIds.length !== 1 || !RESOLVED_MODULES.some(category => category.id === def.moduleIds[0])) throw new Error('Choose one valid category.')
        const cleanDef = normalizeSingleModule(def)
        const errors = validateDefinition(cleanDef)
        if (errors.length) throw new Error(errors.join(' '))
        const allDefs = loadDefinitions()
        const existingDef = allDefs.find(item => item.id === cleanDef.id)
        if (options?.createOnly && existingDef) throw new Error('A model with this name already exists.')
        if (!options?.createOnly && existingDef) {
          if (options?.expectedRevision !== undefined && (existingDef.revision ?? 0) !== options.expectedRevision) {
            throw new Error('Conflict: another operator updated this model. Reload and review the latest details before saving.')
          }
          if (options?.expectedSnapshot && JSON.stringify({ ...existingDef, revision: undefined }) !== JSON.stringify({ ...options.expectedSnapshot, revision: undefined })) {
            throw new Error('Conflict: another operator updated this model. Reload and review the latest details before saving.')
          }
        }
        const savedDef: ModelDefinition = { ...cleanDef, revision: (existingDef?.revision ?? 0) + 1 }
        persist(key('fleet', 'definitions'), upsert(definitionEdits(), savedDef))

        // Reconcile removed detection classes across all plants atomically with the definition change.
        const validClassIds = new Set(savedDef.classes.map(item => item.id))
        for (const plant of listPlants()) {
          const siteAsgs = loadAssignments(plant.id)
          let asgChanged = false
          const nextAsgs = siteAsgs.map(record => {
            if (modelIdFromInstance(plant.id, record.instanceId) !== savedDef.id) return record
            const filteredClasses = record.enabledClasses.filter(id => validClassIds.has(id))
            const nextOverrides: Record<string, number> = {}
            for (const [clsId, val] of Object.entries(record.thresholdOverrides)) {
              if (validClassIds.has(clsId)) nextOverrides[clsId] = val
            }
            if (filteredClasses.length !== record.enabledClasses.length || Object.keys(nextOverrides).length !== Object.keys(record.thresholdOverrides).length) {
              asgChanged = true
              return { ...record, enabledClasses: filteredClasses, thresholdOverrides: nextOverrides }
            }
            return record
          })
          if (asgChanged) persist(key(plant.id, 'assignments'), nextAsgs)

          const siteInstances = readJson<ModelInstance[]>(key(plant.id, 'instances'), [])
          let instChanged = false
          const nextInstances = siteInstances.map(inst => {
            if (inst.modelId !== savedDef.id) return inst
            const nextOverrides: ModelInstance['classOverrides'] = {}
            for (const [clsId, val] of Object.entries(inst.classOverrides)) {
              if (validClassIds.has(clsId)) nextOverrides[clsId] = val
            }
            if (Object.keys(nextOverrides).length !== Object.keys(inst.classOverrides).length) {
              instChanged = true
              return { ...inst, classOverrides: nextOverrides }
            }
            return inst
          })
          if (instChanged) persist(key(plant.id, 'instances'), nextInstances)
        }

        changed()
        return delay(savedDef)
      },
      addClass: async (modelId, check) => {
        const current = loadDefinitions().find(model => model.id === modelId)
        if (!current) throw new Error('This model is no longer in the registry.')
        const model = { ...current, classes: [...current.classes, check], revision: (current.revision ?? 0) + 1 }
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
      save: async (camera, options) => {
        const sanitized = sanitizeCamera(camera)
        const errors = options?.setupOnly
          ? (!sanitized.name.trim() || !sanitized.zone.trim() ? ['Camera name and zone are required.'] : [])
          : validateCamera(sanitized)
        if (errors.length) throw new Error(errors.join(' '))

        const latest = loadCameras(sanitized.siteId)
        const removed = readJson<string[]>(key(sanitized.siteId, 'removed'), [])
        const cleanName = sanitized.name.trim()

        let finalCamera = { ...sanitized, name: cleanName, zone: sanitized.zone.trim() }
        if (options?.create || !finalCamera.id) {
          const allNums = [
            ...latest.map(item => Number(item.id.replace(/\D/g, '')) || 0),
            ...removed.map(id => Number(id.replace(/\D/g, '')) || 0),
          ]
          const nextId = `C-${String(Math.max(0, ...allNums) + 1).padStart(2, '0')}`
          finalCamera = {
            ...finalCamera,
            id: nextId,
            ...(options?.setupOnly ? { setupIncomplete: true, status: 'offline' as const } : {}),
            credentialsRef: finalCamera.credentialsRef || (realWorkspace ? undefined : `secret:${finalCamera.siteId}:${nextId}`),
          }
        } else {
          const existing = latest.find(item => item.id === finalCamera.id)
          if (!existing) throw new Error('Camera record no longer exists.')
          if (options?.setupOnly) {
            finalCamera = {
              ...existing,
              name: cleanName,
              zone: sanitized.zone.trim(),
              assetTag: sanitized.assetTag,
              tags: sanitized.tags,
            }
          }
          if (options?.expected && JSON.stringify(sanitizeCamera(existing)) !== JSON.stringify(sanitizeCamera(options.expected))) {
            throw new Error('Camera record was modified elsewhere. Reopen the editor and retry.')
          }
        }

        if (latest.some(item => item.id !== finalCamera.id && item.name.trim().toLowerCase() === cleanName.toLowerCase())) {
          throw new Error('A camera with this name is already registered.')
        }

        if (!options?.setupOnly && latest.some(item => !item.setupIncomplete && item.id !== finalCamera.id && endpoint(item.streamUrl) === endpoint(finalCamera.streamUrl))) {
          throw new Error('This stream URL is already registered to another camera.')
        }
        persist(key(finalCamera.siteId, 'cameras'), upsert(readJson<Camera[]>(key(finalCamera.siteId, 'cameras'), []), finalCamera))
        changed()
        return delay(finalCamera)
      },
      saveBatch: async (siteId, batch) => {
        const latest = loadCameras(siteId)
        const seenNames = new Map(latest.map(item => [item.name.trim().toLowerCase(), item.id]))
        const seenEndpoints = new Map(latest.map(camera => [endpoint(camera.streamUrl), camera.id]))
        const sanitizedBatch: Camera[] = []
        for (const raw of batch) {
          const camera = { ...sanitizeCamera(raw), name: raw.name.trim(), zone: raw.zone.trim() }
          const errors = validateCamera(camera)
          if (errors.length) throw new Error(`${camera.id || camera.name}: ${errors[0]}`)
          const owner = seenNames.get(camera.name.toLowerCase())
          if (owner && owner !== camera.id) {
            throw new Error(`Duplicate camera name "${camera.name}" (already used by ${owner}).`)
          }
          const address = endpoint(camera.streamUrl)
          const previous = latest.find(item => item.id === camera.id)
          if (!previous || endpoint(previous.streamUrl) !== address) {
            const other = seenEndpoints.get(address)
            if (other && other !== camera.id) throw new Error('This stream URL is already registered to another camera.')
          }
          seenEndpoints.set(address, camera.id)
          seenNames.set(camera.name.toLowerCase(), camera.id)
          sanitizedBatch.push(camera)
        }
        // Chunk commits cleanly (~50 per batch transaction) and notify listeners once.
        let current = readJson<Camera[]>(key(siteId, 'cameras'), [])
        for (let i = 0; i < sanitizedBatch.length; i += 50) {
          const chunk = sanitizedBatch.slice(i, i + 50)
          current = upsertAll(current, chunk)
        }
        persist(key(siteId, 'cameras'), current)
        changed()
        return delay(sanitizedBatch)
      },
      setLifecycle: async (siteId, cameraIds, enabled) => {
        const idSet = new Set(cameraIds)
        const all = loadCameras(siteId)
        const targets = all.filter(item => idSet.has(item.id))
        const updated: Camera[] = targets.map(camera => {
          if (enabled && camera.status !== 'disabled' || !enabled && camera.status === 'disabled') return camera
          return {
            ...camera,
            status: enabled ? camera.previousStatus ?? 'offline' : 'disabled',
            previousStatus: enabled ? undefined : camera.status,
            lifecycleState: enabled ? camera.previousLifecycle ?? 'failed' : 'queued',
            stateUpdatedAt: new Date().toISOString(),
            previousLifecycle: enabled ? undefined : deriveLifecycleState(camera),
            health: enabled ? camera.health : { ...camera.health, fpsActual: 0, bitrateMbps: 0 },
          }
        })
        persist(key(siteId, 'cameras'), upsertAll(readJson<Camera[]>(key(siteId, 'cameras'), []), updated))
        changed()
        return delay(updated)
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
        if (realWorkspace) return { ok: false, message: 'Connect the camera API to verify the stream.' }
        const errors = validateCamera(camera)
        if (errors.length) return delay({ ok: false, message: errors[0] })
        const url = (camera.streamUrl ?? '').toLowerCase()
        if (url.includes('badpass')) return { ok: false, message: 'Wrong password / authentication rejected (simulated check)' }
        if (url.includes('timeout')) return { ok: false, message: 'Connection timeout — host unreachable (simulated check)' }
        if (url.includes('nostream')) return { ok: false, message: 'No video stream returned on sub-stream (simulated check)' }
        if ((camera.width ?? 0) < 640) return { ok: false, message: `Low resolution (${camera.width}px < 640px min)` }
        const latencyMs = 28 + (hash(camera.streamUrl ?? '') % 45)
        return { ok: true, latencyMs, message: `Simulated check passed (~${latencyMs} ms; demo adapter)` }
      },
      listAssignments: async siteId => delay(loadAssignments(siteId)),
      saveAssignment: async (siteId, assignment) => {
        const cameras = loadCameras(siteId)
        const defs = loadDefinitions()
        validateAssignmentRecord(siteId, assignment, cameras, defs)
        persist(key(siteId, 'assignments'), [...loadAssignments(siteId).filter(item => !same(item, assignment)), assignment])
        changed()
        await delay(undefined)
      },
      saveAssignmentsBatch: async (siteId, batch) => {
        const cameras = loadCameras(siteId)
        const defs = loadDefinitions()
        for (const item of batch) validateAssignmentRecord(siteId, item, cameras, defs)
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
        const cameras = loadCameras(siteId)
        const defs = loadDefinitions()
        if (!cameras.some(camera => camera.id === cameraId)) throw new Error('This camera is no longer in the inventory.')
        if (next.some(item => item.cameraId !== cameraId)) throw new Error('Every assignment must target the selected camera.')
        for (const item of next) {
          if (!expected.some(old => JSON.stringify(old) === JSON.stringify(item))) validateAssignmentRecord(siteId, item, cameras, defs)
        }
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
        if (realWorkspace) {
          const cameras = loadCameras(query.siteId)
          return { siteId: query.siteId, rangeDays: query.rangeDays, cameras: { total: cameras.length,
            online: cameras.filter(c => c.status === 'online').length, armed: 0 },
            activeModels: 0, detections: 0, openAlerts: 0, criticalAlerts: 0,
            trend: [], previousTrend: [], byCategory: [], byCamera: [], byModel: [], bySeverity: [] }
        }
        const result = demoAnalytics(query)
        if (!result) throw new Error(`Unknown plant ${query.siteId}`)
        return delay(result)
      },
    },
    sharing: {
      listPolicies: async siteId => delay(readJson<SharePolicy[]>(key(siteId, 'policies'), [])),
      savePolicy: async policy => {
        persist(key(policy.sourceSiteId, 'policies'), upsert(readJson<SharePolicy[]>(key(policy.sourceSiteId, 'policies'), []), policy))
        sharingChanged()
        return delay(policy)
      },
      listGroups: async siteId => delay(readJson<ShareGroup[]>(key(siteId, 'groups'), [])),
      saveGroup: async group => {
        persist(key(group.siteId, 'groups'), upsert(readJson<ShareGroup[]>(key(group.siteId, 'groups'), []), group))
        sharingChanged()
        return delay(group)
      },
      deleteGroup: async (siteId, groupId) => {
        persist(key(siteId, 'groups'), readJson<ShareGroup[]>(key(siteId, 'groups'), []).filter(group => group.id !== groupId))
        sharingChanged()
        await delay(undefined)
      },
      listAudit: async siteId => delay(readJson<AccessAudit[]>(key(siteId, 'audit'), [])),
      recordAudit: async entry => {
        const entries = readJson<AccessAudit[]>(key(entry.siteId, 'audit'), [])
        persist(key(entry.siteId, 'audit'), [{ ...entry, id: `a${entries.length + 1}-${Date.now()}`, at: new Date().toISOString() }, ...entries].slice(0, 500))
        sharingChanged()
        await delay(undefined)
      },
    },
  }
}

function upsertAll<T extends { id: string }>(base: T[], overrides: T[]): T[] {
  return overrides.reduce((list, item) => upsert(list, item), base)
}
