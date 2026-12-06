import { useState, type FormEvent } from 'react'
import { useConsole } from '@/state/console'
import { useAudit, useSharePolicies } from '@/hooks/data'
import { PLANT_SCOPES, policyStatus, type SharePolicy, type ShareScope } from '@/domain/sharing'
import { Panel, Tag } from '@/components/primitives'
import { resolveOrRegisterUsername, useShareActions, userName } from './shareActions'
import './access.css'

type RbacRuleId = 'overview' | 'overview_anpr'

const RBAC_RULES: {
  id: RbacRuleId
  label: string
  roleLabel: string
  pageLabel: string
  ruleNote: string
  scopes: ShareScope[]
}[] = [
  {
    id: 'overview',
    label: 'Plant Overview page only (Read-only Viewer)',
    roleLabel: 'Read-only Viewer',
    pageLabel: 'Plant Overview',
    ruleNote: 'RBAC: grants plant.view + analytics.view. Denies Control Room, Evidence, Model Registry, and all write actions.',
    scopes: [...PLANT_SCOPES],
  },
  {
    id: 'overview_anpr',
    label: 'Plant Overview + ANPR Analytics & Reports (Read-only Viewer)',
    roleLabel: 'ANPR Viewer',
    pageLabel: 'Plant Overview + ANPR',
    ruleNote: 'RBAC: grants plant.view, analytics.view, anpr.analytics.view, and reports.view. Denies all mutations.',
    scopes: [...PLANT_SCOPES, 'anpr.analytics', 'reports'],
  },
]

const STATUS_TAG: Record<SharePolicy['status'], string> = {
  active: 'ready',
  pending: 'partial',
  revoked: 'unbuilt',
  expired: 'planned',
  denied: 'unbuilt',
}

/** Simple RBAC page-sharing control and access log for external users. */
export function SharedAccess() {
  const { siteId, plant } = useConsole()
  const policies = useSharePolicies(siteId)
  const audit = useAudit(siteId)
  const actions = useShareActions(siteId)

  const [username, setUsername] = useState('')
  const [ruleId, setRuleId] = useState<RbacRuleId>('overview')
  const [expires, setExpires] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)

  const selectedRule = RBAC_RULES.find(r => r.id === ruleId) ?? RBAC_RULES[0]

  const reloadAll = () => {
    policies.reload()
    audit.reload()
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const resolved = resolveOrRegisterUsername(username, siteId)
    if (!resolved) {
      setError(true)
      setMessage('Enter a valid username (cannot be admin).')
      return
    }
    const problem = await actions.create(
      {
        audience: { type: 'user', id: resolved.userId },
        scopes: selectedRule.scopes,
        expiresAt: expires ? new Date(expires).toISOString() : undefined,
      },
      [],
    )
    setError(Boolean(problem))
    setMessage(
      problem ??
        `Granted "${resolved.displayName}" ${selectedRule.roleLabel} access to ${plant?.city ?? siteId} (${selectedRule.pageLabel}). Sign in with username "${resolved.signInHint}" and password "user123".`,
    )
    if (!problem) {
      setUsername('')
      setExpires('')
      reloadAll()
    }
  }

  const allPolicies = policies.data ?? []
  const pending = allPolicies.filter(policy => policy.status === 'pending')
  const grants = allPolicies
    .filter(policy => policy.status !== 'pending')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const logs = audit.data ?? []

  return (
    <div className="sa-page">
      <header className="shead workspace-heading">
        <div className="ttl">
          <h1>Shared access</h1>
          <p className="sa-subtitle">
            Give external users read-only access to a page at {plant?.city ?? siteId} using RBAC rules.
          </p>
        </div>
      </header>

      <Panel title="Grant page access">
        <form className="sa-form" onSubmit={event => void submit(event)}>
          <div className="sa-row-fields">
            <label className="sa-field" htmlFor="sa-username-input">
              <span className="sa-label">Username</span>
              <input
                id="sa-username-input"
                type="text"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="Enter username (e.g. rahul, priya, user)"
                value={username}
                onChange={event => {
                  setUsername(event.target.value)
                  setMessage('')
                  setError(false)
                }}
              />
            </label>

            <label className="sa-field">
              <span className="sa-label">Page &amp; RBAC rule</span>
              <select value={ruleId} onChange={event => setRuleId(event.target.value as RbacRuleId)}>
                {RBAC_RULES.map(rule => (
                  <option key={rule.id} value={rule.id}>
                    {rule.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="sa-field">
              <span className="sa-label">Expires (optional)</span>
              <input
                type="datetime-local"
                value={expires}
                onChange={event => setExpires(event.target.value)}
              />
            </label>
          </div>

          <p className="sa-rbac-note">{selectedRule.ruleNote}</p>

          <div className="sa-actions-row">
            <button className="btn" type="submit" disabled={!username.trim()}>
              Grant access
            </button>
            {message && (
              <p role={error ? 'alert' : 'status'} className={error ? 'field-error' : 'note'}>
                {message}
              </p>
            )}
          </div>
        </form>
      </Panel>

      {pending.length > 0 && (
        <Panel title="Pending requests" hint={`${pending.length} waiting`}>
          <div className="tblwrap">
            <table>
              <thead>
                <tr>
                  <th>User</th>
                  <th>Requested page</th>
                  <th>Requested at</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {pending.map(policy => (
                  <tr key={policy.id}>
                    <td><strong>{userName(policy.requestedBy)}</strong></td>
                    <td>Plant Overview (Read-only Viewer)</td>
                    <td className="num">{new Date(policy.createdAt).toLocaleString()}</td>
                    <td className="sa-inline-actions">
                      <button
                        type="button"
                        className="btn"
                        onClick={() => void actions.approve(policy, [...PLANT_SCOPES]).then(reloadAll)}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="btn ghost"
                        onClick={() => void actions.deny(policy).then(reloadAll)}
                      >
                        Deny
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      <Panel title="Page access list" hint={`${grants.length} ${grants.length === 1 ? 'entry' : 'entries'}`}>
        {grants.length ? (
          <div className="tblwrap">
            <table>
              <thead>
                <tr>
                  <th>Username</th>
                  <th>Page</th>
                  <th>RBAC Role</th>
                  <th>Expires</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {grants.map(policy => {
                  const status = policyStatus(policy)
                  const hasAnpr = policy.scopes.includes('anpr.analytics') || policy.scopes.includes('reports')
                  return (
                    <tr key={policy.id}>
                      <td><strong>{policy.recipientIds.map(userName).join(', ')}</strong></td>
                      <td>{hasAnpr ? 'Plant Overview + ANPR' : 'Plant Overview'}</td>
                      <td>{hasAnpr ? 'ANPR Viewer (Read-only)' : 'Viewer (Read-only)'}</td>
                      <td>{policy.expiresAt ? new Date(policy.expiresAt).toLocaleString() : 'Ongoing'}</td>
                      <td><Tag kind={STATUS_TAG[status]}>{status}</Tag></td>
                      <td>
                        {status === 'active' && (
                          <button
                            type="button"
                            className="linkbtn danger"
                            onClick={() => void actions.revoke(policy).then(reloadAll)}
                          >
                            Revoke
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="note">No access granted yet. Enter a username above to share a page.</p>
        )}
      </Panel>

      <Panel title="Simple log" hint={`${logs.length} ${logs.length === 1 ? 'event' : 'events'}`}>
        {logs.length ? (
          <div className="tblwrap">
            <table>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>User / Reference</th>
                </tr>
              </thead>
              <tbody>
                {logs.map(entry => (
                  <tr key={entry.id}>
                    <td className="num">{new Date(entry.at).toLocaleString()}</td>
                    <td>{userName(entry.actorId)}</td>
                    <td>{entry.action}</td>
                    <td>{entry.reference}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="note">No activity logged yet. Grants, revocations, and page views will appear here.</p>
        )}
      </Panel>
    </div>
  )
}
