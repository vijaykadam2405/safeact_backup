import type { AccessGrant, Permission, Session } from './types'

export function isPlantAdmin(session: Session | null, siteId: string): boolean {
  if (!session) return false
  if (session.authSource === 'api') {
    const perms = session.sitePermissions?.[siteId] ?? []
    return perms.some(p => p === 'camera:manage' || p === 'operations:manage' || p === 'admin' || p === '*')
  }
  // Demo mode: Admin is application-wide.
  return session.role === 'Admin'
}

export function activeGrants(session: Session | null, grants: AccessGrant[], siteId: string, now = Date.now()): AccessGrant[] {
  if (!session) return []
  return grants.filter(grant => grant.sourcePlantId === siteId
    && grant.recipientId === session.userId
    && grant.recipientPlantId === session.homePlantId
    && !grant.revokedAt
    && (!grant.expiresAt || Number.isFinite(Date.parse(grant.expiresAt)) && Date.parse(grant.expiresAt) > now))
}

export function canAccess(session: Session | null, grants: AccessGrant[], siteId: string, permission: Permission, now = Date.now()): boolean {
  if (!session) return false
  if (session.authSource === 'api') {
    const perms = session.sitePermissions?.[siteId]
    if (!perms?.length) return false
    if (isPlantAdmin(session, siteId)) return true
    if (permission === 'plant.view' || permission === 'analytics.view') return true
    if (permission === 'operations.manage') return perms.some(p => p === 'camera:manage' || p === 'operations:manage')
    return perms.includes(permission)
  }
  if (isPlantAdmin(session, siteId)) return true
  const shared = activeGrants(session, grants, siteId, now)
  if (permission === 'plant.view') return shared.some(grant => grant.permissions.length > 0)
  return shared.some(grant => grant.permissions.some(value => value === permission))
}
