import { DEMO_ACCOUNTS, useSession } from '@/auth/SessionProvider'
import { services } from '@/services'
import { scopesToPermissions, type ShareGroup, type ShareScope, type SharePolicy } from '@/domain/sharing'

export const userName = (userId: string) => DEMO_ACCOUNTS.find(account => account.userId === userId)?.name ?? userId

export interface PolicyInput {
  audience: SharePolicy['audience']
  scopes: ShareScope[]
  cameraIds?: string[]
  expiresAt?: string
}

/** Everyone a policy audience covers at this moment. Never includes the source plant's own users. */
export function resolveRecipients(siteId: string, audience: SharePolicy['audience'], groups: ShareGroup[]): string[] {
  const outside = DEMO_ACCOUNTS.filter(account => account.role === 'User' && account.homePlantId !== siteId)
  if (audience.type === 'user') return outside.filter(account => account.userId === audience.id).map(account => account.userId)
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
