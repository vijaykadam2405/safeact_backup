import { realWorkspace } from '@/auth/workspace'
import { InfoTooltip } from '@/components/InfoTooltip'
import { useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ShieldCheck, RotateCcw, UserCheck, UserX, Clock } from 'lucide-react'
import { useConsole } from '@/state/console'
import { useAudit, useSharePolicies } from '@/hooks/data'
import { useSession } from '@/auth/SessionProvider'
import { AccessDenied } from '@/auth/RequireAccess'
import { PLANT_SCOPES, policyStatus, type AccessAudit, type SharePolicy, type ShareScope } from '@/domain/sharing'
import { Panel, Tag } from '@/components/primitives'
import { describePolicyRbac, resolveOrRegisterUsername, useShareActions, userName } from './shareActions'
import './access.css'

type RbacRuleId = 'overview' | 'overview_anpr'
type AccessTab = 'access' | 'log'
type AccessFilter = 'all' | 'active' | 'inactive'
type LogFilter = 'all' | 'grants' | 'revocations' | 'requests'

const RBAC_RULES: {
  id: RbacRuleId
  label: string
  roleLabel: string
  pageLabel: string
  permissions: string[]
  deniedNote: string
  scopes: ShareScope[]
}[] = [
  {
    id: 'overview',
    label: 'Plant Overview page only (Read-only Viewer)',
    roleLabel: 'Viewer (Read-only)',
    pageLabel: 'Plant Overview',
    permissions: ['plant.view', 'analytics.view'],
    deniedNote: 'Denies Control Room, Evidence, Model Registry, ANPR, and all write actions.',
    scopes: [...PLANT_SCOPES],
  },
  {
    id: 'overview_anpr',
    label: 'Plant Overview + ANPR Analytics & Reports (Read-only Viewer)',
    roleLabel: 'ANPR Viewer (Read-only)',
    pageLabel: 'Plant Overview + ANPR',
    permissions: ['plant.view', 'analytics.view', 'anpr.analytics.view', 'reports.view'],
    deniedNote: 'Denies Control Room, Evidence, Model Registry, and all write actions.',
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

function actionTone(action: string): string {
  const lower = action.toLowerCase()
  if (lower.includes('revoked') || lower.includes('denied')) return 'blocked'
  if (lower.includes('requested')) return 'partial'
  return 'ready'
}

function resolveActorRole(entry: AccessAudit): 'Admin' | 'User' {
  if (entry.actorRole) return entry.actorRole
  return entry.actorId === 'admin' || entry.actorId.startsWith('admin:') ? 'Admin' : 'User'
}

/** RBAC page-sharing control and dedicated audit log tab for plant administrators. */
export function SharedAccess() {
  const { siteId, plant } = useConsole()
  const { can, isAdmin, session } = useSession()
  const policies = useSharePolicies(siteId)
  const audit = useAudit(siteId)
  const actions = useShareActions(siteId)
  const [params, setParams] = useSearchParams()

  const activeTab: AccessTab = params.get('tab') === 'log' ? 'log' : 'access'
  const setTab = (tab: AccessTab) => {
    const next = new URLSearchParams(params)
    if (tab === 'log') next.set('tab', 'log')
    else next.delete('tab')
    setParams(next, { replace: true })
  }

  const [username, setUsername] = useState('')
  const [ruleId, setRuleId] = useState<RbacRuleId>('overview')
  const [expires, setExpires] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)
  const [accessFilter, setAccessFilter] = useState<AccessFilter>('all')
  const [logFilter, setLogFilter] = useState<LogFilter>('all')
  const [busyPolicyId, setBusyPolicyId] = useState<string | null>(null)

  const selectedRule = RBAC_RULES.find(r => r.id === ruleId) ?? RBAC_RULES[0]

  const reloadAll = () => {
    policies.reload()
    audit.reload()
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (realWorkspace) return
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

  const handleRevoke = async (policy: SharePolicy) => {
    setBusyPolicyId(policy.id)
    setError(false)
    try {
      await actions.revoke(policy)
      setMessage(`Revoked access for ${policy.recipientIds.map(userName).join(', ')}. You can grant access again at any time.`)
      reloadAll()
    } finally {
      setBusyPolicyId(null)
    }
  }

  const handleRegrant = async (policy: SharePolicy) => {
    setBusyPolicyId(policy.id)
    try {
      const problem = await actions.regrant(policy)
      const who = policy.recipientIds.map(userName).join(', ')
      const { rbacRole, pageLabel } = describePolicyRbac(policy.scopes)
      setError(Boolean(problem))
      setMessage(
        problem ?? `Restored ${rbacRole} access for ${who} (${pageLabel}).`,
      )
      if (!problem) reloadAll()
    } finally {
      setBusyPolicyId(null)
    }
  }

  const allPolicies = policies.data ?? []
  const pending = allPolicies.filter(policy => policy.status === 'pending')
  const grants = useMemo(
    () =>
      allPolicies
        .filter(policy => policy.status !== 'pending')
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [allPolicies],
  )

  const activeCount = grants.filter(p => policyStatus(p) === 'active').length
  const inactiveCount = grants.length - activeCount
  const filteredGrants = useMemo(() => {
    if (accessFilter === 'all') return grants
    return grants.filter(p => (accessFilter === 'active' ? policyStatus(p) === 'active' : policyStatus(p) !== 'active'))
  }, [grants, accessFilter])

  const logs = audit.data ?? []
  const enrichedLogs = useMemo(() => {
    return logs.map(entry => {
      const actorRole = resolveActorRole(entry)
      const matchingPolicy = grants.find(p => p.recipientIds.map(userName).join(', ') === entry.reference)
      const fallbackRbac = matchingPolicy
        ? describePolicyRbac(matchingPolicy.scopes)
        : { rbacRole: 'Viewer (Read-only)', pageLabel: 'Plant Overview', permissions: ['plant.view', 'analytics.view'] }
      const lower = entry.action.toLowerCase()
      const isNegative = lower.includes('revoked') || lower.includes('denied') || lower.includes('requested')
      const rbacRole = entry.rbacRole ?? fallbackRbac.rbacRole
      const permissions = entry.permissions ?? (isNegative ? [] : fallbackRbac.permissions)
      return {
        ...entry,
        actorRole,
        rbacRole,
        permissions,
      }
    })
  }, [logs, grants])

  const filteredLogs = useMemo(() => {
    if (logFilter === 'all') return enrichedLogs
    return enrichedLogs.filter(entry => {
      const lower = entry.action.toLowerCase()
      if (logFilter === 'grants') return lower.includes('created') || lower.includes('approved') || lower.includes('granted')
      if (logFilter === 'revocations') return lower.includes('revoked') || lower.includes('denied')
      return lower.includes('requested')
    })
  }, [enrichedLogs, logFilter])

  const canViewAuditLog = isAdmin(siteId) && can(siteId, 'access.manage')

  return (
    <div className="sa-page">
      <header className="shead workspace-heading sa-header">
        <div className="ttl">
          <div className="sa-title-row">
            <h1>Shared access</h1>
            <InfoTooltip
              title="Shared access & RBAC"
              description="Manage role-based read-only page access for external users and review all permission changes in the audit log."
            />
          </div>
          <p className="sa-subtitle">
            Control which external users can view {plant?.name ?? siteId}, restore revoked access in one click, and audit applied RBAC roles.
          </p>
        </div>
        <div className="sa-role-pill">
          <ShieldCheck size={14} aria-hidden="true" />
          <span>Signed in as <strong>{session?.role ?? 'Admin'}</strong> · RBAC enforced</span>
        </div>
      </header>

      <div className="kpi-row sa-kpi-row" role="group" aria-label="Shared access summary">
        <div className="kpi good">
          <span className="kpi-k">Active grants</span>
          <span className="kpi-v">{activeCount}</span>
          <span className="kpi-h">Users with live page access</span>
        </div>
        <div className="kpi">
          <span className="kpi-k">Revoked / Inactive</span>
          <span className="kpi-v">{inactiveCount}</span>
          <span className="kpi-h">Eligible to grant again</span>
        </div>
        <div className="kpi warn">
          <span className="kpi-k">Pending requests</span>
          <span className="kpi-v">{pending.length}</span>
          <span className="kpi-h">Awaiting admin approval</span>
        </div>
        <div className="kpi">
          <span className="kpi-k">Access log events</span>
          <span className="kpi-v">{logs.length}</span>
          <span className="kpi-h">Recorded RBAC changes</span>
        </div>
      </div>

      <div className="tabbar sa-tabs" role="tablist" aria-label="Shared access sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'access'}
          className={activeTab === 'access' ? 'on' : ''}
          onClick={() => setTab('access')}
        >
          Access control <span className="sa-tab-count">{grants.length + pending.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'log'}
          className={activeTab === 'log' ? 'on' : ''}
          onClick={() => setTab('log')}
        >
          Access log <span className="sa-tab-count">{logs.length}</span>
        </button>
      </div>

      {activeTab === 'access' && (
        <div className="sa-tab-panel" role="tabpanel" aria-label="Access control">
          <Panel title="Grant page access" hint="Read-only RBAC policies">
            <form className="sa-form" onSubmit={event => void submit(event)}><fieldset disabled={realWorkspace} style={{border: 0, margin: 0, padding: 0}}>{realWorkspace && <p>Grant management requires a connected access service.</p>}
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

                <div className="sa-submit-wrap">
                  <button className="btn" type="submit" disabled={!username.trim()}>
                    Grant access
                  </button>
                </div>
              </div>

              <div className="sa-rbac-strip" aria-live="polite">
                <Tag kind="ready">{selectedRule.roleLabel}</Tag>
                <div className="sa-perm-list">
                  {selectedRule.permissions.map(perm => (
                    <code key={perm} className="sa-perm-chip">{perm}</code>
                  ))}
                </div>
                <span className="sa-rbac-note">{selectedRule.deniedNote}</span>
              </div>

              {message && (
                <p role={error ? 'alert' : 'status'} className={error ? 'field-error sa-feedback' : 'note sa-feedback'}>
                  {message}
                </p>
              )}
            </fieldset></form>
          </Panel>

          {pending.length > 0 && (
            <Panel title="Pending requests" hint={`${pending.length} waiting`}>
              <div className="tblwrap">
                <table>
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Requested page</th>
                      <th>RBAC Role</th>
                      <th>Requested at</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pending.map(policy => (
                      <tr key={policy.id}>
                        <td><strong>{userName(policy.requestedBy)}</strong></td>
                        <td>Plant Overview</td>
                        <td><Tag kind="partial">Viewer (Read-only)</Tag></td>
                        <td className="num">{new Date(policy.createdAt).toLocaleString()}</td>
                        <td className="sa-inline-actions">
                          <button
                            type="button"
                            className="btn sa-btn-sm"
                            onClick={() => void actions.approve(policy, [...PLANT_SCOPES]).then(reloadAll)}
                          >
                            <UserCheck size={13} aria-hidden="true" /> Approve
                          </button>
                          <button
                            type="button"
                            className="btn ghost sa-btn-sm"
                            onClick={() => void actions.deny(policy).then(reloadAll)}
                          >
                            <UserX size={13} aria-hidden="true" /> Deny
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}

          <Panel
            title="Page access list"
            hint={`${filteredGrants.length} of ${grants.length} ${grants.length === 1 ? 'entry' : 'entries'}`}
          >
            <div className="sa-panel-toolbar">
              <div className="seg" role="group" aria-label="Filter access list">
                <button type="button" className={accessFilter === 'all' ? 'on' : ''} onClick={() => setAccessFilter('all')}>
                  All ({grants.length})
                </button>
                <button type="button" className={accessFilter === 'active' ? 'on' : ''} onClick={() => setAccessFilter('active')}>
                  Active ({activeCount})
                </button>
                <button type="button" className={accessFilter === 'inactive' ? 'on' : ''} onClick={() => setAccessFilter('inactive')}>
                  Revoked / Expired ({inactiveCount})
                </button>
              </div>
            </div>

            {filteredGrants.length ? (
              <div className="tblwrap">
                <table>
                  <thead>
                    <tr>
                      <th>Username</th>
                      <th>Page</th>
                      <th>RBAC Role</th>
                      <th>Permissions</th>
                      <th>Expires</th>
                      <th>Status</th>
                      <th className="sa-col-actions">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredGrants.map(policy => {
                      const status = policyStatus(policy)
                      const { rbacRole, pageLabel, permissions } = describePolicyRbac(policy.scopes)
                      const isBusy = busyPolicyId === policy.id
                      return (
                        <tr key={policy.id}>
                          <td><strong>{policy.recipientIds.map(userName).join(', ')}</strong></td>
                          <td>{pageLabel}</td>
                          <td>{rbacRole}</td>
                          <td>
                            <div className="sa-perm-list">
                              {permissions.map(perm => (
                                <code key={perm} className="sa-perm-chip">{perm}</code>
                              ))}
                            </div>
                          </td>
                          <td className="num">
                            {policy.expiresAt ? new Date(policy.expiresAt).toLocaleString() : 'Ongoing'}
                          </td>
                          <td><Tag kind={STATUS_TAG[status]}>{status}</Tag></td>
                          <td className="sa-col-actions">
                            {status === 'active' ? (
                              <button
                                type="button"
                                className="btn ghost sa-btn-sm sa-btn-danger"
                                disabled={isBusy}
                                onClick={() => void handleRevoke(policy)}
                              >
                                <UserX size={13} aria-hidden="true" /> Revoke
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn sa-btn-sm"
                                disabled={isBusy}
                                onClick={() => void handleRegrant(policy)}
                              >
                                <RotateCcw size={13} aria-hidden="true" /> Grant again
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
              <p className="note sa-empty-note">
                {grants.length ? 'No entries match this filter.' : 'No access grants yet. Grant a user access above.'}
              </p>
            )}
          </Panel>
        </div>
      )}

      {activeTab === 'log' && (
        <div className="sa-tab-panel" role="tabpanel" aria-label="Access log">
          {!canViewAuditLog ? (
            <AccessDenied />
          ) : (
            <>
              <Panel title="RBAC role policy reference" hint="Enforced across routes and audit logs">
                <div className="sa-rbac-matrix">
                  <div className="sa-rbac-card">
                    <div className="sa-rbac-card-head">
                      <strong>Admin</strong>
                      <Tag kind="ready">Full plant authority</Tag>
                    </div>
                    <div className="sa-perm-list">
                      {['plant.view', 'analytics.view', 'anpr.analytics.view', 'reports.view', 'operations.manage', 'evidence.view', 'discovery.review', 'registry.view', 'access.manage'].map(perm => (
                        <code key={perm} className="sa-perm-chip">{perm}</code>
                      ))}
                    </div>
                  </div>
                  <div className="sa-rbac-card">
                    <div className="sa-rbac-card-head">
                      <strong>ANPR Viewer (User)</strong>
                      <Tag kind="available">Read-only</Tag>
                    </div>
                    <div className="sa-perm-list">
                      {['plant.view', 'analytics.view', 'anpr.analytics.view', 'reports.view'].map(perm => (
                        <code key={perm} className="sa-perm-chip">{perm}</code>
                      ))}
                    </div>
                  </div>
                  <div className="sa-rbac-card">
                    <div className="sa-rbac-card-head">
                      <strong>Viewer (User)</strong>
                      <Tag kind="neutral">Read-only</Tag>
                    </div>
                    <div className="sa-perm-list">
                      {['plant.view', 'analytics.view'].map(perm => (
                        <code key={perm} className="sa-perm-chip">{perm}</code>
                      ))}
                    </div>
                  </div>
                </div>
              </Panel>

              <Panel
                title="Access audit log"
                hint={`${filteredLogs.length} of ${enrichedLogs.length} ${enrichedLogs.length === 1 ? 'event' : 'events'}`}
              >
                <div className="sa-panel-toolbar">
                  <div className="seg" role="group" aria-label="Filter access log">
                    <button type="button" className={logFilter === 'all' ? 'on' : ''} onClick={() => setLogFilter('all')}>
                      All ({enrichedLogs.length})
                    </button>
                    <button type="button" className={logFilter === 'grants' ? 'on' : ''} onClick={() => setLogFilter('grants')}>
                      Grants &amp; Restores
                    </button>
                    <button type="button" className={logFilter === 'revocations' ? 'on' : ''} onClick={() => setLogFilter('revocations')}>
                      Revocations &amp; Denials
                    </button>
                    <button type="button" className={logFilter === 'requests' ? 'on' : ''} onClick={() => setLogFilter('requests')}>
                      Requests
                    </button>
                  </div>
                </div>

                {filteredLogs.length ? (
                  <div className="tblwrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Time</th>
                          <th>Actor</th>
                          <th>Actor RBAC Role</th>
                          <th>Action</th>
                          <th>User / Reference</th>
                          <th>Applied RBAC Role</th>
                          <th>Effective Permissions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredLogs.map(entry => (
                          <tr key={entry.id}>
                            <td className="num">
                              <span className="sa-time-cell">
                                <Clock size={12} aria-hidden="true" />
                                <span>{new Date(entry.at).toLocaleString()}</span>
                              </span>
                            </td>
                            <td><strong>{userName(entry.actorId)}</strong></td>
                            <td>
                              <Tag kind={entry.actorRole === 'Admin' ? 'ready' : 'neutral'}>
                                {entry.actorRole === 'Admin' ? 'Plant Admin' : 'User'}
                              </Tag>
                            </td>
                            <td>
                              <Tag kind={actionTone(entry.action)}>{entry.action}</Tag>
                            </td>
                            <td><strong>{entry.reference}</strong></td>
                            <td>{entry.rbacRole}</td>
                            <td>
                              {entry.permissions.length > 0 ? (
                                <div className="sa-perm-list">
                                  {entry.permissions.map(perm => (
                                    <code key={perm} className="sa-perm-chip">{perm}</code>
                                  ))}
                                </div>
                              ) : (
                                <span className="sa-muted-text">None (no active access)</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="note sa-empty-note">
                    {enrichedLogs.length ? 'No log events match this filter.' : 'No access activity recorded yet.'}
                  </p>
                )}
              </Panel>
            </>
          )}
        </div>
      )}
    </div>
  )
}
