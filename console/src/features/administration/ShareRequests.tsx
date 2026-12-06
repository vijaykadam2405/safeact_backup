import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { DEMO_ACCOUNTS } from '@/auth/SessionProvider'
import { PLANT_SCOPES, SHARE_SCOPES, type ShareScope } from '@/domain/sharing'
import { usePlants, useSharePolicies } from '@/hooks/data'
import { Panel } from '@/components/primitives'
import { useShareActions, userName } from './shareActions'

/** Requests from users at other plants asking to see this plant's Overview. */
export function ShareRequests({ onChanged }: { onChanged?: () => void } = {}) {
  const { siteId = '' } = useParams()
  const plants = usePlants()
  const policies = useSharePolicies(siteId)
  const actions = useShareActions(siteId)
  const [trim, setTrim] = useState<Record<string, ShareScope[]>>({})
  const [message, setMessage] = useState('')
  const pending = (policies.data ?? []).filter(policy => policy.status === 'pending')
  const home = (userId: string) =>
    plants.find(plant => plant.id === DEMO_ACCOUNTS.find(account => account.userId === userId)?.homePlantId)?.city ?? ''

  return (
    <Panel title="Plant Overview requests" hint={`${pending.length} waiting`}>
      {message && <p role="alert" className="field-error">{message}</p>}
      {!pending.length && (
        <p className="note">No pending requests. Users at other plants can request read-only access when opening this plant’s Overview page.</p>
      )}
      {pending.map(policy => {
        const overviewRequested = policy.scopes.filter(scope => PLANT_SCOPES.includes(scope))
        const defaultScopes = overviewRequested.length ? overviewRequested : [...PLANT_SCOPES]
        const scopes = trim[policy.id] ?? defaultScopes
        return (
          <article className="request-card" key={policy.id}>
            <h4>{userName(policy.requestedBy)} · {home(policy.requestedBy)}</h4>
            <p className="note">
              Requesting read-only Plant Overview access · {new Date(policy.createdAt).toLocaleString()}
            </p>
            <details className="sa-scope-custom">
              <summary>Customize approved Plant Overview sections ({scopes.length} selected)</summary>
              <div className="sa-scope-grid">
                {defaultScopes.map(scope => (
                  <label className="check-label" key={scope}>
                    <input
                      type="checkbox"
                      checked={scopes.includes(scope)}
                      onChange={() =>
                        setTrim({
                          ...trim,
                          [policy.id]: scopes.includes(scope)
                            ? scopes.filter(item => item !== scope)
                            : [...scopes, scope],
                        })
                      }
                    />
                    {SHARE_SCOPES.find(item => item.id === scope)?.label ?? scope}
                  </label>
                ))}
              </div>
            </details>
            <div className="form-actions">
              <button
                type="button"
                className="btn"
                onClick={() => void actions.approve(policy, scopes).then(problem => { setMessage(problem ?? ''); policies.reload(); onChanged?.() })}
              >
                Approve Plant Overview
              </button>
              <button
                type="button"
                className="btn ghost"
                onClick={() => void actions.deny(policy).then(() => { policies.reload(); onChanged?.() })}
              >
                Deny
              </button>
            </div>
          </article>
        )
      })}
    </Panel>
  )
}
