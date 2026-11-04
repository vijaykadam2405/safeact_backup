import { services } from '@/services'
import type { AnalyticsQuery } from '@/domain/detection'
import { useAsync } from './useAsync'

export const useModelDefinitions = () => useAsync(() => services.models.listDefinitions(), [])
export const useModelInstances = (siteId: string) => useAsync(() => services.models.listInstances(siteId), [siteId])
export const useCameras = (siteId: string) => useAsync(() => services.cameras.list(siteId), [siteId])
export const useAssignments = (siteId: string) => useAsync(() => services.cameras.listAssignments(siteId), [siteId])
export const usePlantAnalytics = (query: AnalyticsQuery) => useAsync(() => services.analytics.plant(query), [query.siteId, query.rangeDays, query.moduleId])
export const useSharePolicies = (siteId: string) => useAsync(() => services.sharing.listPolicies(siteId), [siteId])
export const useAudit = (siteId: string) => useAsync(() => services.sharing.listAudit(siteId), [siteId])
export const useShareGroups = (siteId: string) => useAsync(() => services.sharing.listGroups(siteId), [siteId])
