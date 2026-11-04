import type { AccessGrant, Permission, Session } from './types'

export function isPlantAdmin(session: Session | null, _siteId: string): boolean {
  // Admin is application-wide. The plant parameter preserves existing callers;
  // it scopes records and settings, not the administrator's authority.
  return session?.role === 'Admin'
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
  if (isPlantAdmin(session, siteId)) return true
  const shared = activeGrants(session, grants, siteId, now)
  if (permission === 'plant.view') return shared.some(grant => grant.permissions.length > 0)
  return shared.some(grant => grant.permissions.some(value => value === permission))
}
