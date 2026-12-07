import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { APPLIANCES, RESOLVED_MODULES } from '@/registry'
import type { ApplianceDef, CameraDef, EventRecord } from '@/registry'
import { computeLoad, type PlantLoad } from '@/lib/capacity'
import { readJson, writeJson } from '@/lib/storage'
import { loadConfiguration, PLANT_CONFIGURATION_CHANGED, PLANT_CONFIGURATION_PREFIX, type Assignment, type Configuration, type Enabled } from './plantConfiguration'
import { getPlant, plantFixtures } from '@/data/plants'
import { useSession } from '@/auth/SessionProvider'
import { useAssignments, useCameras, useModelDefinitions } from '@/hooks/data'
import { moduleAssignment, type Camera } from '@/domain/camera'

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
  load: PlantLoad
}

const toCameraDef = (camera: Camera): CameraDef => ({ id: camera.id, name: camera.name, zone: camera.zone, ingestMbps: camera.health.bitrateMbps || 3.81, mmPerPx: camera.mmPerPx })

const Context = createContext<ConsoleState | null>(null)

export function ConsoleProvider({ siteId, children }: { siteId: string; children: ReactNode }) {
  const { isAdmin } = useSession()
  const [configuration, setConfiguration] = useState(() => loadConfiguration(siteId))
  const [storageError, setStorageError] = useState('')
  const fixtures = useMemo(() => plantFixtures(siteId), [siteId])
  // Cameras and their model assignments are the ones the Control Room manages, for every plant.
  const registered = useCameras(siteId)
  const assigned = useAssignments(siteId)
  const definitions = useModelDefinitions()
  const cameras = useMemo(() => (registered.data ?? []).map(toCameraDef), [registered.data])
  const { enabled, liveFps } = configuration
  // A camera runs a module when online/degraded (not disabled/offline) and has at least one active detection class (or classless rule model).
  const assignment = useMemo(() => {
    const activeCameras = new Set((registered.data ?? []).filter(c => c.status !== 'disabled' && c.status !== 'offline').map(c => c.id))
    const defsById = new Map((definitions.data ?? []).map(def => [def.id, def]))
    const activeAsgs = (assigned.data ?? []).filter(record => {
      const mId = record.instanceId.startsWith(`${siteId}:`) ? record.instanceId.slice(siteId.length + 1) : record.instanceId
      const def = defsById.get(mId)
      return !def?.classes.length || record.enabledClasses.length > 0
    })
    const derived = moduleAssignment(activeAsgs, Object.fromEntries((definitions.data ?? []).map(def => [def.id, def.moduleIds])), siteId)
    return Object.fromEntries(RESOLVED_MODULES.map(module => [module.id, (derived[module.id] ?? []).filter(id => activeCameras.has(id))]))
  }, [assigned.data, definitions.data, registered.data, siteId])
  const appliance = APPLIANCES.find(item => item.id === configuration.applianceId) ?? APPLIANCES[0]
  const admin = isAdmin(siteId)
  useEffect(() => {
    const key = `${PLANT_CONFIGURATION_PREFIX}${siteId}`
    const syncExternal = () => {
      const fresh = loadConfiguration(siteId)
      setConfiguration(prev => (JSON.stringify(prev) === JSON.stringify(fresh) ? prev : fresh))
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === key) syncExternal()
    }
    window.addEventListener(PLANT_CONFIGURATION_CHANGED, syncExternal)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(PLANT_CONFIGURATION_CHANGED, syncExternal)
      window.removeEventListener('storage', onStorage)
    }
  }, [siteId])
  useEffect(() => {
    if (!admin) return
    const key = `${PLANT_CONFIGURATION_PREFIX}${siteId}`
    const saved = JSON.stringify(readJson<Configuration | null>(key, null))
    if (saved === JSON.stringify(configuration)) return
    const ok = writeJson(key, configuration)
    setStorageError(ok ? '' : 'Configuration is available for this session only; browser storage is unavailable.')
    if (ok) window.dispatchEvent(new Event(PLANT_CONFIGURATION_CHANGED))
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
  }}>{children}</Context.Provider>
}

export function useConsole(): ConsoleState {
  const context = useContext(Context)
  if (!context) throw new Error('useConsole must be used within ConsoleProvider')
  return context
}
