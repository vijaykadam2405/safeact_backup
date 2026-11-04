import { useState } from 'react'
import { useSession } from '@/auth/SessionProvider'
import { services } from '@/services'
import { PLANTS } from '@/registry/fleet'
import { PLANT_SCOPES, SHARE_SCOPES, type ShareScope, type SharePolicy } from '@/domain/sharing'
import { useSharePolicies } from '@/hooks/data'

/** Shown to a signed-in user who has no access to a plant. The plant's admin decides. */
export function RequestAccess({ siteId }: { siteId: string }) {
  const { session } = useSession()
  const policies = useSharePolicies(siteId)
  const [scopes, setScopes] = useState<ShareScope[]>(PLANT_SCOPES)
  const [sent, setSent] = useState(false)
  if (!session || session.role !== 'User' || session.homePlantId === siteId) return null
  const waiting = sent || (policies.data ?? []).some(policy => policy.status === 'pending' && policy.requestedBy === session.userId)
  const send = async () => {
    const policy: SharePolicy = { id: crypto.randomUUID(), sourceSiteId: siteId, audience: { type: 'user', id: session.userId }, recipientIds: [session.userId], grantIds: [], scopes, status: 'pending', requestedBy: session.userId, createdAt: new Date().toISOString() }
    await services.sharing.savePolicy(policy)
    await services.sharing.recordAudit({ siteId, actorId: session.userId, action: 'Access requested', reference: `${scopes.length} scopes` })
    setSent(true); policies.reload()
  }
  return <section className="access-message">
    <h2>Request access to {PLANTS.find(plant => plant.id === siteId)?.city}</h2>
    {waiting ? <p role="status">Your request is waiting for this plant’s admin. You will see the analytics here once it is approved.</p> : <>
      <p>Ask this plant’s admin to share read-only analytics with you.</p>
      <fieldset>{SHARE_SCOPES.map(scope => <label className="check-label" key={scope.id}><input type="checkbox" checked={scopes.includes(scope.id)} onChange={() => setScopes(scopes.includes(scope.id) ? scopes.filter(item => item !== scope.id) : [...scopes, scope.id])} />{scope.label}</label>)}</fieldset>
      <button type="button" className="btn" disabled={!scopes.length} onClick={() => void send()}>Send request</button></>}
  </section>
}
