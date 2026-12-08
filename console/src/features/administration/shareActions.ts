import { DEMO_ACCOUNTS, useSession } from '@/auth/SessionProvider'
import { externalUserId, loadExternalUsers, normalizeUsername } from '@/auth/externalUsers'
import { services } from '@/services'
import { scopesToPermissions, type ShareGroup, type SharePolicy, type ShareScope } from '@/domain/sharing'

const DEMO_USER_IDS = new Set(DEMO_ACCOUNTS.filter(account => account.role !== 'Admin').map(account => account.userId))
const DEMO_USER_NAMES = new Set(DEMO_ACCOUNTS.filter(account => account.role !== 'Admin').map(account => account.name.toLowerCase()))

export interface DirectoryUser {
  userId: string
  name: string
  email: string
  role: string
  homePlantId: string
  isActive: boolean
  createdAt?: string
  etag?: string
}

export function isDemoUserId(userId: string): boolean {
  return DEMO_USER_IDS.has(userId) || userId.startsWith('user:')
}

export function isDemoUserReference(reference: string): boolean {
  const clean = reference.trim().toLowerCase()
  return !clean || DEMO_USER_IDS.has(clean) || DEMO_USER_NAMES.has(clean) || clean.startsWith('user:')
}

export const userName = (userId: string, extraUsers: DirectoryUser[] = []) => {
  if (userId === 'admin' || userId === 'real-admin' || userId.startsWith('admin:')) return 'Plant Admin'
  const match =
    extraUsers.find(u => u.userId === userId) ??
    loadExternalUsers().find(account => account.userId === userId)
  return match?.name ?? (userId.startsWith('ext:') ? userId.slice(4) : userId)
}

export const userEmail = (userId: string, extraUsers: DirectoryUser[] = []) => {
  const match =
    extraUsers.find(u => u.userId === userId) ??
    loadExternalUsers().find(account => account.userId === userId)
  return match?.email ?? (userId.startsWith('ext:') ? userId.slice(4) : userId)
}

export interface PolicyInput {
  audience: SharePolicy['audience']
  scopes: ShareScope[]
  cameraIds?: string[]
  expiresAt?: string
  reason?: string
}

/**
 * Only active DB/directory users from OTHER plants are eligible for cross-plant
 * shared access. Never resolves demo accounts or creates users on the fly.
 */
export function resolveRecipients(
  siteId: string,
  audience: SharePolicy['audience'],
  groups: ShareGroup[],
  dbUsers?: DirectoryUser[],
): string[] {
  const source: DirectoryUser[] =
    dbUsers ??
    loadExternalUsers().map(u => ({
      userId: u.userId,
      name: u.name,
      email: u.email,
      role: u.role,
      homePlantId: u.homePlantId,
      isActive: u.isActive,
    }))

  const eligible = source.filter(
    account => account.isActive && account.role === 'User' && account.homePlantId !== siteId,
  )

  if (audience.type === 'user') {
    const clean = normalizeUsername(audience.id)
    const direct = eligible.filter(
      account =>
        account.userId.toLowerCase() === clean ||
        account.email.toLowerCase() === clean ||
        account.userId === externalUserId(clean),
    )
    return direct.map(account => account.userId)
  }
  if (audience.type === 'plant') {
    return eligible.filter(account => account.homePlantId === audience.id).map(account => account.userId)
  }
  const members = groups.find(group => group.id === audience.id)?.memberIds ?? []
  return eligible.filter(account => members.includes(account.userId)).map(account => account.userId)
}

export function describePolicyPages(scopes: ShareScope[]): {
  pages: string[]
  pageLabel: string
} {
  const pages: string[] = []
  const hasOverview = scopes.some(s => s !== 'anpr.analytics' && s !== 'reports')
  if (hasOverview) pages.push('Plant Overview')
  if (scopes.includes('anpr.analytics')) pages.push('ANPR Analytics')
  if (scopes.includes('reports')) pages.push('ANPR Reports')
  return {
    pages,
    pageLabel: pages.length ? pages.join(' · ') : 'Plant Overview',
  }
}

export function describePolicyRbac(scopes: ShareScope[]): {
  rbacRole: string
  pageLabel: string
  permissions: string[]
} {
  const hasAnpr = scopes.includes('anpr.analytics') || scopes.includes('reports')
  const { pageLabel } = describePolicyPages(scopes)
  return {
    rbacRole: hasAnpr ? 'ANPR Viewer (Read-only)' : 'Viewer (Read-only)',
    pageLabel,
    permissions: ['plant.view', ...scopesToPermissions(scopes)],
  }
}

export function useShareActions(siteId: string, dbUsers: DirectoryUser[] = []) {
  const { session, grantAccess, revokeAccess } = useSession()
  const actor = session?.userId ?? 'unknown'
  const actorRole = session?.role ?? 'Admin'
  const audit = (action: string, reference: string, rbacRole: string, permissions: string[], scope?: ShareScope) =>
    services.sharing.recordAudit({ siteId, actorId: actor, actorRole, action, rbacRole, permissions, scope, reference })

  const activate = async (policy: SharePolicy, recipientIds: string[], auditAction?: string): Promise<string | null> => {
    if (!recipientIds.length) return 'Select an active user from another plant.'
    const permissions = scopesToPermissions(policy.scopes)
    const { rbacRole, permissions: fullPermissions } = describePolicyRbac(policy.scopes)
    const grantIds: string[] = []
    for (const recipientId of recipientIds) {
      const id = grantAccess(siteId, recipientId, permissions, policy.expiresAt)
      if (!id) {
        grantIds.forEach(revokeAccess)
        return 'Could not grant access. Ensure the user is active, belongs to another plant, and expiry is in the future.'
      }
      grantIds.push(id)
    }
    try {
      await services.sharing.savePolicy({ ...policy, status: 'active', recipientIds, grantIds, decidedBy: actor })
      const label = auditAction ?? (policy.status === 'pending' ? 'Request approved' : 'Access granted')
      await audit(label, recipientIds.map(id => userName(id, dbUsers)).join(', '), rbacRole, fullPermissions)
      return null
    } catch (reason) {
      grantIds.forEach(revokeAccess)
      return reason instanceof Error ? reason.message : 'Could not save the access policy.'
    }
  }

  return {
    async create(input: PolicyInput, groups: ShareGroup[]): Promise<string | null> {
      if (!input.scopes.length) return 'Select at least one page to share.'
      if (input.expiresAt && !(Date.parse(input.expiresAt) > Date.now())) return 'Choose a future expiry date and time.'
      const policy: SharePolicy = {
        id: crypto.randomUUID(),
        sourceSiteId: siteId,
        audience: input.audience,
        recipientIds: [],
        grantIds: [],
        scopes: input.scopes,
        cameraIds: input.cameraIds?.length ? input.cameraIds : undefined,
        expiresAt: input.expiresAt,
        reason: input.reason?.trim() || undefined,
        status: 'active',
        requestedBy: actor,
        createdAt: new Date().toISOString(),
      }
      return activate(policy, resolveRecipients(siteId, input.audience, groups, dbUsers))
    },
    async approve(policy: SharePolicy, scopes: ShareScope[]): Promise<string | null> {
      if (!scopes.length) return 'Keep at least one page, or deny the request.'
      return activate({ ...policy, scopes }, policy.recipientIds)
    },
    async regrant(policy: SharePolicy, scopes: ShareScope[] = policy.scopes): Promise<string | null> {
      if (!scopes.length) return 'Keep at least one page to restore access.'
      const nextExpiresAt =
        policy.expiresAt && Date.parse(policy.expiresAt) > Date.now() ? policy.expiresAt : undefined
      return activate({ ...policy, scopes, expiresAt: nextExpiresAt }, policy.recipientIds, 'Access restored')
    },
    async deny(policy: SharePolicy) {
      const { rbacRole } = describePolicyRbac(policy.scopes)
      await services.sharing.savePolicy({ ...policy, status: 'denied', decidedBy: actor })
      await audit('Request denied', policy.recipientIds.map(id => userName(id, dbUsers)).join(', '), rbacRole, [])
    },
    async revoke(policy: SharePolicy) {
      const { rbacRole } = describePolicyRbac(policy.scopes)
      policy.grantIds.forEach(revokeAccess)
      await services.sharing.savePolicy({ ...policy, status: 'revoked', decidedBy: actor })
      await audit('Access revoked', policy.recipientIds.map(id => userName(id, dbUsers)).join(', '), rbacRole, [])
    },
  }
}
