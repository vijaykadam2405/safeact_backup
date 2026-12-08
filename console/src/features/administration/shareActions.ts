import { reservedAdminName } from '@/auth/workspace'
import { DEMO_ACCOUNTS, useSession } from '@/auth/SessionProvider'
import { externalUserId, loadExternalUsers, normalizeUsername, upsertExternalUser } from '@/auth/externalUsers'
import { services } from '@/services'
import { scopesToPermissions, type ShareGroup, type ShareScope, type SharePolicy } from '@/domain/sharing'

export const userName = (userId: string) =>
  [...DEMO_ACCOUNTS, ...loadExternalUsers()].find(account => account.userId === userId)?.name
  ?? (userId.startsWith('ext:') ? userId.slice(4) : userId)

/** Resolves a demo account or registers an arbitrary external username for Plant Overview access. */
export function resolveOrRegisterUsername(rawInput: string, siteId: string): { userId: string; displayName: string; signInHint: string } | null {
  const clean = normalizeUsername(rawInput)
  if (!clean || reservedAdminName(clean)) return null
  if (clean === 'user' || clean === 'user:wada' || clean === 'wada user') {
    if (siteId === 'wada') return null
    return { userId: 'user:wada', displayName: 'Wada User', signInHint: 'user' }
  }
  const demo = DEMO_ACCOUNTS.find(
    account =>
      account.role === 'User' &&
      account.homePlantId !== siteId &&
      (account.userId.toLowerCase() === clean || account.name.toLowerCase() === clean),
  )
  if (demo) return { userId: demo.userId, displayName: demo.name, signInHint: demo.userId === 'user:wada' ? 'user' : demo.name }
  const created = upsertExternalUser(rawInput, 'external')
  if (!created) return null
  return { userId: created.userId, displayName: created.name, signInHint: created.username }
}

export interface PolicyInput {
  audience: SharePolicy['audience']
  scopes: ShareScope[]
  cameraIds?: string[]
  expiresAt?: string
}

/** Everyone a policy audience covers at this moment. Never includes the source plant's own users. */
export function resolveRecipients(siteId: string, audience: SharePolicy['audience'], groups: ShareGroup[]): string[] {
  const outside = [...DEMO_ACCOUNTS, ...loadExternalUsers()].filter(account => account.role === 'User' && account.homePlantId !== siteId)
  if (audience.type === 'user') {
    const clean = normalizeUsername(audience.id)
    const direct = outside.filter(account => account.userId.toLowerCase() === clean || account.userId === externalUserId(clean))
    return direct.map(account => account.userId)
  }
  if (audience.type === 'plant') return outside.filter(account => account.homePlantId === audience.id).map(account => account.userId)
  const members = groups.find(group => group.id === audience.id)?.memberIds ?? []
  return outside.filter(account => members.includes(account.userId)).map(account => account.userId)
}

export function describePolicyRbac(scopes: ShareScope[]): { rbacRole: string; pageLabel: string; permissions: string[] } {
  const hasAnpr = scopes.includes('anpr.analytics') || scopes.includes('reports')
  return {
    rbacRole: hasAnpr ? 'ANPR Viewer (Read-only)' : 'Viewer (Read-only)',
    pageLabel: hasAnpr ? 'Plant Overview + ANPR' : 'Plant Overview',
    permissions: ['plant.view', ...scopesToPermissions(scopes)],
  }
}

/**
 * Policies are the rich record (scopes, camera filter, groups, requests). The
 * session grants they create are what the route guards enforce, so the two are
 * always created and revoked together.
 */
export function useShareActions(siteId: string) {
  const { session, grantAccess, revokeAccess } = useSession()
  const actor = session?.userId ?? 'unknown'
  const actorRole = session?.role ?? 'Admin'
  const audit = (action: string, reference: string, rbacRole: string, permissions: string[], scope?: ShareScope) =>
    services.sharing.recordAudit({ siteId, actorId: actor, actorRole, action, rbacRole, permissions, scope, reference })

  const activate = async (policy: SharePolicy, recipientIds: string[], auditAction?: string): Promise<string | null> => {
    if (!recipientIds.length) return 'No eligible recipients for this audience.'
    const permissions = scopesToPermissions(policy.scopes)
    const { rbacRole, permissions: fullPermissions } = describePolicyRbac(policy.scopes)
    const grantIds: string[] = []
    for (const recipientId of recipientIds) {
      if (recipientId.startsWith('ext:')) {
        upsertExternalUser(recipientId.slice(4), 'external')
      }
      const id = grantAccess(siteId, recipientId, permissions, policy.expiresAt)
      if (!id) { grantIds.forEach(revokeAccess); return 'Could not grant access. Check the recipients and the expiry date.' }
      grantIds.push(id)
    }
    try {
      await services.sharing.savePolicy({ ...policy, status: 'active', recipientIds, grantIds, decidedBy: actor })
      const label = auditAction ?? (policy.status === 'pending' ? 'Request approved' : 'Policy created')
      await audit(label, recipientIds.map(userName).join(', '), rbacRole, fullPermissions)
      return null
    } catch (reason) {
      grantIds.forEach(revokeAccess)
      return reason instanceof Error ? reason.message : 'Could not save the access policy. Grants were rolled back.'
    }
  }

  return {
    async create(input: PolicyInput, groups: ShareGroup[]): Promise<string | null> {
      if (!input.scopes.length) return 'Choose at least one thing to share.'
      if (input.expiresAt && !(Date.parse(input.expiresAt) > Date.now())) return 'Choose a future expiry date.'
      const policy: SharePolicy = { id: crypto.randomUUID(), sourceSiteId: siteId, audience: input.audience, recipientIds: [], grantIds: [], scopes: input.scopes, cameraIds: input.cameraIds?.length ? input.cameraIds : undefined, expiresAt: input.expiresAt, status: 'active', requestedBy: actor, createdAt: new Date().toISOString() }
      return activate(policy, resolveRecipients(siteId, input.audience, groups))
    },
    async approve(policy: SharePolicy, scopes: ShareScope[]): Promise<string | null> {
      if (!scopes.length) return 'Keep at least one scope, or deny the request.'
      return activate({ ...policy, scopes }, policy.recipientIds)
    },
    async regrant(policy: SharePolicy, scopes: ShareScope[] = policy.scopes): Promise<string | null> {
      if (!scopes.length) return 'Keep at least one scope to restore access.'
      const nextExpiresAt =
        policy.expiresAt && Date.parse(policy.expiresAt) > Date.now() ? policy.expiresAt : undefined
      return activate({ ...policy, scopes, expiresAt: nextExpiresAt }, policy.recipientIds, 'Access re-granted')
    },
    async deny(policy: SharePolicy) {
      const { rbacRole } = describePolicyRbac(policy.scopes)
      await services.sharing.savePolicy({ ...policy, status: 'denied', decidedBy: actor })
      await audit('Request denied', policy.recipientIds.map(userName).join(', '), rbacRole, [])
    },
    async revoke(policy: SharePolicy) {
      const { rbacRole } = describePolicyRbac(policy.scopes)
      policy.grantIds.forEach(revokeAccess)
      await services.sharing.savePolicy({ ...policy, status: 'revoked', decidedBy: actor })
      await audit('Policy revoked', policy.recipientIds.map(userName).join(', '), rbacRole, [])
    },
  }
}
