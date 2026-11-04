import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { PLANTS } from '@/registry/fleet'
import { DEMO_ACCOUNTS } from '@/auth/SessionProvider'
import { SHARE_SCOPES, type ShareScope } from '@/domain/sharing'
import { useSharePolicies } from '@/hooks/data'
import { Panel } from '@/components/primitives'
import { useShareActions, userName } from './shareActions'

/** Requests from users at other plants. Approving can trim what is shared. */
export function ShareRequests() {
  const { siteId = '' } = useParams()
  const policies = useSharePolicies(siteId)
  const actions = useShareActions(siteId)
  const [trim, setTrim] = useState<Record<string, ShareScope[]>>({}), [message, setMessage] = useState('')
  const pending = (policies.data ?? []).filter(policy => policy.status === 'pending')
  const home = (userId: string) => PLANTS.find(plant => plant.id === DEMO_ACCOUNTS.find(account => account.userId === userId)?.homePlantId)?.city ?? ''

  return <Panel title="Access requests" hint={`${pending.length} waiting`}>
    {message && <p role="alert" className="field-error">{message}</p>}
    {!pending.length && <p className="note">No requests are waiting. People at other plants can ask for access from this plant’s page.</p>}
    {pending.map(policy => {
      const scopes = trim[policy.id] ?? policy.scopes
      return <article className="request-card" key={policy.id}>
        <h4>{userName(policy.requestedBy)} · {home(policy.requestedBy)}</h4>
        <p className="note">Requested {new Date(policy.createdAt).toLocaleString()}</p>
        <fieldset><legend>Approve these scopes</legend>{policy.scopes.map(scope => <label className="check-label inline" key={scope}><input type="checkbox" checked={scopes.includes(scope)} onChange={() => setTrim({ ...trim, [policy.id]: scopes.includes(scope) ? scopes.filter(item => item !== scope) : [...scopes, scope] })} />{SHARE_SCOPES.find(item => item.id === scope)?.label}</label>)}</fieldset>
        <div className="form-actions"><button type="button" className="btn" onClick={() => void actions.approve(policy, scopes).then(problem => { setMessage(problem ?? ''); policies.reload() })}>Approve</button><button type="button" className="btn ghost" onClick={() => void actions.deny(policy).then(policies.reload)}>Deny</button></div>
      </article>
    })}
  </Panel>
}
