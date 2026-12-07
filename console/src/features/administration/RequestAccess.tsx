import { useState } from 'react'
import { useSession } from '@/auth/SessionProvider'
import { services } from '@/services'
import { getPlant } from '@/data/plants'
import { PLANT_SCOPES, type SharePolicy } from '@/domain/sharing'
import { useSharePolicies } from '@/hooks/data'
import './access.css'

/** Minimal request panel when a signed-in external user opens an unshared plant. */
export function RequestAccess({ siteId }: { siteId: string }) {
  const { session } = useSession()
  const policies = useSharePolicies(siteId)
  const [sent, setSent] = useState(false)
  if (!session || session.role !== 'User' || session.homePlantId === siteId) return null

  const plantCity = getPlant(siteId)?.city ?? siteId
  const waiting = sent || (policies.data ?? []).some(policy => policy.status === 'pending' && policy.requestedBy === session.userId)
  const send = async () => {
    const policy: SharePolicy = {
      id: crypto.randomUUID(),
      sourceSiteId: siteId,
      audience: { type: 'user', id: session.userId },
      recipientIds: [session.userId],
      grantIds: [],
      scopes: [...PLANT_SCOPES],
      status: 'pending',
      requestedBy: session.userId,
      createdAt: new Date().toISOString(),
    }
    await services.sharing.savePolicy(policy)
    await services.sharing.recordAudit({
      siteId,
      actorId: session.userId,
      actorRole: session.role,
      action: 'Requested Plant Overview access',
      rbacRole: 'Viewer (Read-only)',
      permissions: [],
      reference: session.name,
    })
    setSent(true)
    policies.reload()
  }

  return (
    <section className="sa-request-box">
      <h2>Request access to {plantCity} Plant Overview</h2>
      {waiting ? (
        <p role="status">Request sent. Wait for {plantCity}’s admin to grant access.</p>
      ) : (
        <>
          <p>Ask {plantCity}’s administrator for read-only access to the Plant Overview page.</p>
          <button type="button" className="btn" onClick={() => void send()}>
            Request Plant Overview access
          </button>
        </>
      )}
    </section>
  )
}
