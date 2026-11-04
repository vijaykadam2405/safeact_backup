import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { APPLIANCES, RESOLVED_MODULES } from '@/registry'
import type { ApplianceDef, CameraDef, EventRecord } from '@/registry'
import { computeLoad, type PlantLoad } from '@/lib/capacity'
import { readJson, writeJson } from '@/lib/storage'
import { getPlant, plantFixtures } from '@/data/plants'
import { useSession } from '@/auth/SessionProvider'
import { services } from '@/services'
import { useAsync } from '@/hooks/useAsync'
import { cameraCompatibility, moduleAssignment, type Camera } from '@/domain/camera'

type Enabled = Record<string, Record<string, boolean>>
type Assignment = Record<string, string[]>
interface Configuration { version: 1; applianceId: string; liveFps: number; enabled: Enabled; assignment: Assignment }
interface ConsoleState {
  siteId: string
  plant: ReturnType<typeof getPlant>
  cameras: CameraDef[]
  events: EventRecord[]
  storageError: string
  appliance: ApplianceDef
  setApplianceId: (id: string) => void
  liveFps: number
  setLiveFps: (fps: number) => void
  enabled: Enabled
  toggleCapability: (moduleId: string, capId: string) => void
  assignment: Assignment
  toggleCamera: (moduleId: string, cameraId: string) => void
  load: PlantLoad
}

function initialConfiguration(siteId: string): Configuration {
  const fixtures = plantFixtures(siteId), plant = getPlant(siteId)
  const enabled: Enabled = {}, assignment: Assignment = {}
  for (const module of RESOLVED_MODULES) {
    enabled[module.id] = Object.fromEntries(module.capabilities.map(capability => [capability.id, Boolean(capability.defaultOn) && capability.availability === 'available']))
    assignment[module.id] = [...(fixtures.assignment[module.id] ?? [])]
  }
  return { version: 1, applianceId: plant?.appliance.includes('Ada') ? 'ada' : 'spark', liveFps: 1, enabled, assignment }
}

function loadConfiguration(siteId: string): Configuration {
  const fallback = initialConfiguration(siteId)
  const saved = readJson<Partial<Configuration>>(`safeact:configuration:v1:${siteId}`, {})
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

export const CAMERAS_CHANGED = 'safeact:cameras-changed'
const toCameraDef = (camera: Camera): CameraDef => ({ id: camera.id, name: camera.name, zone: camera.zone, ingestMbps: camera.health.bitrateMbps || 3.81, mmPerPx: camera.mmPerPx })

const Context = createContext<ConsoleState | null>(null)

export function ConsoleProvider({ siteId, children }: { siteId: string; children: ReactNode }) {
  const { isAdmin } = useSession()
  const [configuration, setConfiguration] = useState(() => loadConfiguration(siteId))
  const [storageError, setStorageError] = useState('')
  const fixtures = useMemo(() => plantFixtures(siteId), [siteId])
  // Cameras and their model assignments are the ones the Control Room manages, for every plant.
  const registered = useAsync(() => services.cameras.list(siteId), [siteId])
  const assigned = useAsync(() => services.cameras.listAssignments(siteId), [siteId])
  const definitions = useAsync(() => services.models.listDefinitions(), [])
  useEffect(() => {
    const refresh = () => { registered.reload(); assigned.reload() }
    window.addEventListener(CAMERAS_CHANGED, refresh)
    return () => window.removeEventListener(CAMERAS_CHANGED, refresh)
  }, [registered, assigned])
  const cameras = useMemo(() => (registered.data ?? []).map(toCameraDef), [registered.data])
  const { enabled, liveFps } = configuration
  // A camera runs a module when a model of that module is assigned to it. Cameras that no longer exist are ignored.
  const assignment = useMemo(() => {
    const known = new Set(cameras.map(camera => camera.id))
    const derived = moduleAssignment(assigned.data ?? [], Object.fromEntries((definitions.data ?? []).map(def => [def.id, def.moduleIds])), siteId)
    return Object.fromEntries(RESOLVED_MODULES.map(module => [module.id, (derived[module.id] ?? []).filter(id => known.has(id))]))
  }, [assigned.data, definitions.data, cameras, siteId])
  const appliance = APPLIANCES.find(item => item.id === configuration.applianceId) ?? APPLIANCES[0]
  const admin = isAdmin(siteId)
  useEffect(() => {
    if (!admin) return
    setStorageError(writeJson(`safeact:configuration:v1:${siteId}`, configuration) ? '' : 'Configuration is available for this session only; browser storage is unavailable.')
  }, [configuration, siteId, admin])
  const load = useMemo(() => computeLoad({ assignment, enabled, appliance, liveFps, cameras }), [assignment, enabled, appliance, liveFps, cameras])
  return <Context.Provider value={{ siteId, plant: getPlant(siteId), events: fixtures.events, cameras, storageError, appliance, liveFps, enabled, assignment, load,
    setApplianceId: id => { if (admin && APPLIANCES.some(item => item.id === id)) setConfiguration(previous => ({ ...previous, applianceId: id })) },
    setLiveFps: fps => { if (admin && [1, 2, 5].includes(fps)) setConfiguration(previous => ({ ...previous, liveFps: fps })) },
    toggleCapability: (moduleId, capId) => {
      const capability = RESOLVED_MODULES.find(item => item.id === moduleId)?.capabilities.find(item => item.id === capId)
      if (!admin || capability?.availability !== 'available') return
      setConfiguration(previous => ({ ...previous, enabled: { ...previous.enabled, [moduleId]: { ...previous.enabled[moduleId], [capId]: !previous.enabled[moduleId]?.[capId] } } }))
    },
    toggleCamera: (moduleId, cameraId) => {
      const camera = registered.data?.find(item => item.id === cameraId)
      if (!admin || !camera || !RESOLVED_MODULES.some(item => item.id === moduleId)) return
      const models = (definitions.data ?? []).filter(def => def.moduleIds.includes(moduleId))
      if (assignment[moduleId]?.includes(cameraId)) {
        // Taking a module off a camera removes that module's models from it.
        void Promise.all(models.map(def => services.cameras.removeAssignment(siteId, cameraId, `${siteId}:${def.id}`, moduleId))).then(() => assigned.reload())
        return
      }
      const usable = models.filter(def => def.status !== 'absent' && def.classes.length && cameraCompatibility(camera, def).ok)
      void Promise.all(usable.map(def => services.cameras.saveAssignment(siteId, { cameraId, instanceId: `${siteId}:${def.id}`, moduleId, enabledClasses: def.classes.filter(item => item.enabled).map(item => item.id), thresholdOverrides: {} }))).then(() => assigned.reload())
    },
  }}>{children}</Context.Provider>
}

export function useConsole(): ConsoleState {
  const context = useContext(Context)
  if (!context) throw new Error('useConsole must be used within ConsoleProvider')
  return context
}
