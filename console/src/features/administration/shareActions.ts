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
  if (!clean || clean === 'admin') return null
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

/**
 * Policies are the rich record (scopes, camera filter, groups, requests). The
 * session grants they create are what the route guards enforce, so the two are
 * always created and revoked together.
 */
export function useShareActions(siteId: string) {
  const { session, grantAccess, revokeAccess } = useSession()
  const actor = session?.userId ?? 'unknown'
  const audit = (action: string, reference: string, scope?: ShareScope) => services.sharing.recordAudit({ siteId, actorId: actor, action, reference, scope })

  const activate = async (policy: SharePolicy, recipientIds: string[]): Promise<string | null> => {
    if (!recipientIds.length) return 'No eligible recipients for this audience.'
    const permissions = scopesToPermissions(policy.scopes)
    const grantIds: string[] = []
    for (const recipientId of recipientIds) {
      const id = grantAccess(siteId, recipientId, permissions, policy.expiresAt)
      if (!id) { grantIds.forEach(revokeAccess); return 'Could not grant access. Check the recipients and the expiry date.' }
      grantIds.push(id)
    }
    await services.sharing.savePolicy({ ...policy, status: 'active', recipientIds, grantIds, decidedBy: actor })
    await audit(policy.status === 'pending' ? 'Request approved' : 'Policy created', recipientIds.map(userName).join(', '))
    return null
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
    async deny(policy: SharePolicy) {
      await services.sharing.savePolicy({ ...policy, status: 'denied', decidedBy: actor })
      await audit('Request denied', policy.recipientIds.map(userName).join(', '))
    },
    async revoke(policy: SharePolicy) {
      policy.grantIds.forEach(revokeAccess)
      await services.sharing.savePolicy({ ...policy, status: 'revoked', decidedBy: actor })
      await audit('Policy revoked', policy.recipientIds.map(userName).join(', '))
    },
  }
}
