import { useEffect, useState } from 'react'
import { listPlants, PLANT_DIRECTORY_CHANGED, PLANT_DIRECTORY_KEY } from '@/data/plantDirectory'
import { services } from '@/services'
import { CAMERA_DATA_CHANGED, SERVICE_STORAGE_PREFIX, SHARING_DATA_CHANGED } from '@/services/changes'
import type { AnalyticsQuery } from '@/domain/detection'
import { useAsync, type AsyncState } from './useAsync'

export function usePlants() {
  const [plants, setPlants] = useState(listPlants)
  useEffect(() => {
    const load = () => setPlants(listPlants())
    const sync = (event: StorageEvent) => {
      if (event.key === null || event.key === PLANT_DIRECTORY_KEY) load()
    }
    window.addEventListener(PLANT_DIRECTORY_CHANGED, load)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(PLANT_DIRECTORY_CHANGED, load)
      window.removeEventListener('storage', sync)
    }
  }, [])
  return plants
}

export function useCameraDataChanges(reload: () => void) {
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === null || (event.key.startsWith(SERVICE_STORAGE_PREFIX) && /:(cameras|removed|assignments|definitions|instances)$/.test(event.key))) reload()
    }
    window.addEventListener(CAMERA_DATA_CHANGED, reload)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(CAMERA_DATA_CHANGED, reload)
      window.removeEventListener('storage', sync)
    }
  }, [reload])
}

function useSyncedData<T>(load: () => Promise<T>, deps: unknown[]): AsyncState<T> {
  const state = useAsync(load, deps)
  useCameraDataChanges(state.reload)
  return state
}

export const useModelDefinitions = () => useSyncedData(() => services.models.listDefinitions(), [])
export const useModelInstances = (siteId: string) => useSyncedData(() => services.models.listInstances(siteId), [siteId])
export const useCameras = (siteId: string) => useSyncedData(() => siteId ? services.cameras.list(siteId) : Promise.resolve([]), [siteId])
export const useAssignments = (siteId: string) => useSyncedData(() => services.cameras.listAssignments(siteId), [siteId])
export function useFleetCameraCounts(siteIds: string[]) {
  const siteKey = JSON.stringify(siteIds)
  return useSyncedData(async () => Object.fromEntries(await Promise.all(siteIds.map(async siteId => {
    const [cameras, assignments] = await Promise.all([services.cameras.list(siteId), services.cameras.listAssignments(siteId)])
    const armed = new Set(assignments.filter(item => item.enabledClasses.length > 0).map(item => item.cameraId))
    return [siteId, { cameras: cameras.length, camerasArmed: cameras.filter(item => item.status !== 'disabled' && armed.has(item.id)).length }] as const
  }))), [siteKey])
}
export function useSharingDataChanges(reload: () => void) {
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === null || (event.key.startsWith(SERVICE_STORAGE_PREFIX) && /:(policies|groups|audit)$/.test(event.key))) reload()
    }
    window.addEventListener(SHARING_DATA_CHANGED, reload)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(SHARING_DATA_CHANGED, reload)
      window.removeEventListener('storage', sync)
    }
  }, [reload])
}

function useSyncedSharing<T>(load: () => Promise<T>, deps: unknown[]): AsyncState<T> {
  const state = useAsync(load, deps)
  useSharingDataChanges(state.reload)
  return state
}

export const usePlantAnalytics = (query: AnalyticsQuery) => useAsync(() => services.analytics.plant(query), [query.siteId, query.rangeDays, query.moduleId])
export const useSharePolicies = (siteId: string) => useSyncedSharing(() => services.sharing.listPolicies(siteId), [siteId])
export const useAudit = (siteId: string) => useSyncedSharing(() => services.sharing.listAudit(siteId), [siteId])
export const useShareGroups = (siteId: string) => useSyncedSharing(() => services.sharing.listGroups(siteId), [siteId])
