import type { Permission, Role } from './types'

export const ALL_PERMISSIONS: Permission[] = ['plant.view', 'analytics.view', 'anpr.analytics.view', 'reports.view', 'operations.manage', 'evidence.view', 'discovery.review', 'registry.view', 'access.manage']

/**
 * Role presets over one permission list. Today Admin holds everything and User
 * holds nothing of its own (it only receives shared grants). A future role such
 * as Plant Admin or External Viewer is a new entry here, not new guard code.
 */
export const ROLE_PRESETS: Record<Role, Permission[]> = {
  Admin: ALL_PERMISSIONS,
  User: [],
}

export const roleHas = (role: Role, permission: Permission): boolean => ROLE_PRESETS[role].includes(permission)
