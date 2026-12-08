import { realWorkspace } from '@/auth/workspace'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AlertCircle, Check, Clock, History, KeyRound, Mail, MapPin, RotateCcw, Shield, UserCheck, Users, UserX } from 'lucide-react'
import { useConsole } from '@/state/console'
import { useAudit, usePlants, useSharePolicies } from '@/hooks/data'
import { useSession } from '@/auth/SessionProvider'
import { AccessDenied } from '@/auth/RequireAccess'
import { loadExternalUsers } from '@/auth/externalUsers'
import { IS_BACKEND_ENABLED } from '@/services/api/config'
import {
  fetchUserManagementOptions,
  listAllApiUsers,
  type ApiUserRecord,
  type UserManagementOptions,
} from '@/services/api/users'
import { PLANT_SCOPES, policyStatus, type AccessAudit, type SharePolicy, type ShareScope } from '@/domain/sharing'
import { Panel, Tag } from '@/components/primitives'
import {
  describePolicyPages,
  describePolicyRbac,
  isDemoUserId,
  isDemoUserReference,
  useShareActions,
  userEmail,
  userName,
  type DirectoryUser,
} from './shareActions'
import { UserDirectory } from './UserDirectory'
import './access.css'

type AccessTab = 'access' | 'users' | 'log'
type AccessFilter = 'all' | 'active' | 'inactive'
type LogFilter = 'all' | 'grants' | 'revocations' | 'requests'
type DurationPreset = '4h' | '8h' | '24h' | '7d' | 'custom' | 'none'

const DURATION_OPTIONS: { id: DurationPreset; label: string; ms?: number }[] = [
  { id: '4h', label: '4 hours', ms: 4 * 60 * 60 * 1000 },
  { id: '8h', label: '8 hours (1 shift)', ms: 8 * 60 * 60 * 1000 },
  { id: '24h', label: '24 hours', ms: 24 * 60 * 60 * 1000 },
  { id: '7d', label: '7 days', ms: 7 * 24 * 60 * 60 * 1000 },
  { id: 'custom', label: 'Custom date & time' },
  { id: 'none', label: 'No expiry' },
]

const SHAREABLE_PAGES: {
  id: 'overview' | 'anpr_analytics' | 'anpr_reports'
  title: string
  description: string
  scopes: ShareScope[]
}[] = [
  {
    id: 'overview',
    title: 'Plant overview',
    description: 'KPI summary, detections, charts, trends, cameras, and alerts.',
    scopes: [...PLANT_SCOPES],
  },
  {
    id: 'anpr_analytics',
    title: 'Access & ANPR — Analytics',
    description: 'Gate throughput, vehicle entries, and ANPR analytics.',
    scopes: ['anpr.analytics'],
  },
  {
    id: 'anpr_reports',
    title: 'Access & ANPR — Reports',
    description: 'Gate transaction reports and ANPR summary exports.',
    scopes: ['reports'],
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

function isDemoPolicy(policy: SharePolicy): boolean {
  const hasRealRecipient = policy.recipientIds.some(id => !isDemoUserId(id))
  if (policy.recipientIds.length > 0 && !hasRealRecipient) return true
  if (policy.recipientIds.length === 0 && isDemoUserId(policy.requestedBy)) return true
  return false
}

function isDemoAudit(entry: AccessAudit): boolean {
  if (isDemoUserId(entry.actorId)) return true
  if (isDemoUserReference(entry.reference)) return true
  return false
}

function mapApiUser(user: ApiUserRecord): DirectoryUser {
  const primaryMembership = user.memberships[0]
  const role = primaryMembership?.role ?? 'User'
  const isAdminRole = role === 'platform_admin' || role === 'org_admin' || role === 'plant_admin' || role === 'Admin'
  return {
    userId: String(user.id),
    name: user.full_name || user.email,
    email: user.email,
    role: isAdminRole ? role : 'User',
    homePlantId: primaryMembership?.site_slug ?? '',
    isActive: user.is_active,
    createdAt: user.created_at,
    etag: user.etag,
  }
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

/** Shared Access (cross-plant DB users) and User Management (DB directory). */
export function SharedAccess() {
  const { siteId, plant } = useConsole()
  const { can, isAdmin } = useSession()
  const plants = usePlants()
  const policies = useSharePolicies(siteId)
  const audit = useAudit(siteId)
  const [params, setParams] = useSearchParams()

  const requestedTab = params.get('tab')
  const activeTab: AccessTab = requestedTab === 'log' || requestedTab === 'users' ? requestedTab : 'access'
  const setTab = (tab: AccessTab) => {
    const next = new URLSearchParams(params)
    if (tab !== 'access') next.set('tab', tab)
    else next.delete('tab')
    setParams(next, { replace: true })
  }

  const [usersTick, setUsersTick] = useState(0)
  const [apiUsers, setApiUsers] = useState<ApiUserRecord[]>([])
  const [backendOptions, setBackendOptions] = useState<UserManagementOptions | null>(null)
  const [backendLoading, setBackendLoading] = useState(IS_BACKEND_ENABLED)
  const [backendError, setBackendError] = useState('')

  useEffect(() => {
    if (!IS_BACKEND_ENABLED) return
    let cancelled = false
    setBackendLoading(true)
    setBackendError('')
    Promise.all([listAllApiUsers(), fetchUserManagementOptions()])
      .then(([usersList, options]) => {
        if (cancelled) return
        setApiUsers(usersList)
        setBackendOptions(options)
      })
      .catch(reason => {
        if (cancelled) return
        setBackendError(reason instanceof Error ? reason.message : 'Unable to load database users.')
      })
      .finally(() => {
        if (!cancelled) setBackendLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [usersTick])

  const dbUsers: DirectoryUser[] = useMemo(() => {
    if (IS_BACKEND_ENABLED) return apiUsers.map(mapApiUser)
    return loadExternalUsers().map(u => ({
      userId: u.userId,
      name: u.name,
      email: u.email,
      role: u.role,
      homePlantId: u.homePlantId,
      isActive: u.isActive,
      createdAt: u.createdAt,
    }))
  }, [apiUsers, usersTick, policies.data])

  const actions = useShareActions(siteId, dbUsers)
  const dbUserIds = useMemo(() => new Set(dbUsers.map(u => u.userId)), [dbUsers])

  // Only active non-admin DB users assigned to OTHER plants are eligible for cross-plant shared access.
  const eligibleOtherPlantUsers = useMemo(
    () => dbUsers.filter(u => u.isActive && u.role === 'User' && u.homePlantId !== siteId),
    [dbUsers, siteId],
  )

  const [selectedUserId, setSelectedUserId] = useState('')
  const [userQuery, setUserQuery] = useState('')
  const [selectedPages, setSelectedPages] = useState<Record<'overview' | 'anpr_analytics' | 'anpr_reports', boolean>>({
    overview: true,
    anpr_analytics: false,
    anpr_reports: false,
  })
  const [duration, setDuration] = useState<DurationPreset>('24h')
  const [customExpires, setCustomExpires] = useState('')
  const [reason, setReason] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)
  const [accessFilter, setAccessFilter] = useState<AccessFilter>('all')
  const [logFilter, setLogFilter] = useState<LogFilter>('all')
  const [busyPolicyId, setBusyPolicyId] = useState<string | null>(null)

  const plantNameOf = useCallback(
    (plantId: string) => {
      if (!plantId) return 'Unassigned'
      const match = plants.find(p => p.id === plantId)
      return match?.city ?? match?.name ?? plantId
    },
    [plants],
  )

  const trimmedQuery = userQuery.trim().toLowerCase()

  const userIneligibility = useCallback(
    (user: DirectoryUser): string | null => {
      if (!user.isActive) return 'Inactive'
      if (user.role !== 'User') return 'Admin'
      if (user.homePlantId === siteId) return 'Same plant'
      return null
    },
    [siteId],
  )

  const exactDbMatch = useMemo(() => {
    if (!trimmedQuery) return null
    const byEmail = dbUsers.find(u => u.email.toLowerCase() === trimmedQuery)
    if (byEmail) return byEmail
    const byName = dbUsers.filter(u => u.name.toLowerCase() === trimmedQuery)
    return byName.length === 1 ? byName[0] : null
  }, [trimmedQuery, dbUsers])

  const selectedUser = useMemo(() => {
    if (selectedUserId) {
      return eligibleOtherPlantUsers.find(u => u.userId === selectedUserId) ?? null
    }
    if (exactDbMatch && userIneligibility(exactDbMatch) === null) {
      return exactDbMatch
    }
    return null
  }, [selectedUserId, eligibleOtherPlantUsers, exactDbMatch, userIneligibility])

  const partialEligibleMatches = useMemo(() => {
    if (!trimmedQuery || selectedUser) return []
    return eligibleOtherPlantUsers
      .filter(
        u =>
          u.email.toLowerCase().includes(trimmedQuery) ||
          u.name.toLowerCase().includes(trimmedQuery),
      )
      .slice(0, 6)
  }, [trimmedQuery, selectedUser, eligibleOtherPlantUsers])

  const lookupIssue = useMemo(() => {
    if (selectedUser || !trimmedQuery) return ''
    if (exactDbMatch) {
      const reasonTag = userIneligibility(exactDbMatch)
      if (reasonTag === 'Inactive') return `${exactDbMatch.name} is inactive. Activate the user in the Users tab first.`
      if (reasonTag === 'Admin') return `${exactDbMatch.name} is an Admin and does not use shared access grants.`
      if (reasonTag === 'Same plant') {
        return `${exactDbMatch.name} is already assigned to ${plant?.city ?? siteId}. Shared access is for other-plant users only.`
      }
    }
    if (partialEligibleMatches.length === 0) {
      const anyInDb = dbUsers.find(
        u => u.email.toLowerCase().includes(trimmedQuery) || u.name.toLowerCase().includes(trimmedQuery),
      )
      if (anyInDb) {
        const reasonTag = userIneligibility(anyInDb)
        if (reasonTag === 'Inactive') return `${anyInDb.name} (${anyInDb.email}) is inactive.`
        if (reasonTag === 'Admin') return `${anyInDb.name} (${anyInDb.email}) is an Admin.`
        if (reasonTag === 'Same plant') {
          return `${anyInDb.name} (${anyInDb.email}) belongs to ${plant?.city ?? siteId}. Only other-plant users can be shared.`
        }
      }
      return `User "${userQuery.trim()}" does not exist in the database.`
    }
    return ''
  }, [selectedUser, trimmedQuery, exactDbMatch, partialEligibleMatches.length, dbUsers, userIneligibility, plant, siteId, userQuery])

  const selectDbUser = (user: DirectoryUser) => {
    if (userIneligibility(user)) return
    setSelectedUserId(user.userId)
    setUserQuery(user.email)
    setMessage('')
    setError(false)
  }

  const clearSelectedUser = () => {
    setSelectedUserId('')
    setUserQuery('')
    setMessage('')
    setError(false)
  }

  const reloadAll = () => {
    policies.reload()
    audit.reload()
  }

  const togglePage = (id: 'overview' | 'anpr_analytics' | 'anpr_reports') => {
    setSelectedPages(prev => ({ ...prev, [id]: !prev[id] }))
    setMessage('')
    setError(false)
  }

  const resolvedScopes = useMemo(() => {
    const scopes = new Set<ShareScope>()
    for (const page of SHAREABLE_PAGES) {
      if (selectedPages[page.id]) {
        for (const s of page.scopes) scopes.add(s)
      }
    }
    return [...scopes]
  }, [selectedPages])

  const selectedPagesCount = SHAREABLE_PAGES.filter(p => selectedPages[p.id]).length

  const computeExpiresAt = (): string | undefined => {
    if (duration === 'none') return undefined
    if (duration === 'custom') return customExpires ? new Date(customExpires).toISOString() : undefined
    const preset = DURATION_OPTIONS.find(d => d.id === duration)
    return preset?.ms ? new Date(Date.now() + preset.ms).toISOString() : undefined
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (realWorkspace) return
    const targetUser =
      selectedUser ??
      (exactDbMatch && userIneligibility(exactDbMatch) === null ? exactDbMatch : null)
    if (!targetUser) {
      setError(true)
      setMessage(
        lookupIssue ||
          (userQuery.trim()
            ? `User "${userQuery.trim()}" does not exist in the database.`
            : 'Enter and select an existing database user from another plant.'),
      )
      return
    }
    if (!resolvedScopes.length) {
      setError(true)
      setMessage('Select at least one page to share.')
      return
    }
    if (duration === 'custom' && !customExpires) {
      setError(true)
      setMessage('Select a custom expiry date and time.')
      return
    }
    const expiresAt = computeExpiresAt()
    const problem = await actions.create(
      {
        audience: { type: 'user', id: targetUser.userId },
        scopes: resolvedScopes,
        expiresAt,
        reason,
      },
      [],
    )
    const { pageLabel } = describePolicyPages(resolvedScopes)
    setError(Boolean(problem))
    setMessage(
      problem ??
        `Granted ${targetUser.name} (${plantNameOf(targetUser.homePlantId)}) read-only access to ${plant?.city ?? siteId}: ${pageLabel}.`,
    )
    if (!problem) {
      setSelectedUserId('')
      setUserQuery('')
      setReason('')
      setCustomExpires('')
      reloadAll()
    }
  }

  const handleRevoke = async (policy: SharePolicy) => {
    setBusyPolicyId(policy.id)
    setError(false)
    try {
      await actions.revoke(policy)
      setMessage(`Revoked access for ${policy.recipientIds.map(id => userName(id, dbUsers)).join(', ')}.`)
      reloadAll()
    } finally {
      setBusyPolicyId(null)
    }
  }

  const handleRegrant = async (policy: SharePolicy) => {
    setBusyPolicyId(policy.id)
    try {
      const problem = await actions.regrant(policy)
      const who = policy.recipientIds.map(id => userName(id, dbUsers)).join(', ')
      const { pageLabel } = describePolicyRbac(policy.scopes)
      setError(Boolean(problem))
      setMessage(problem ?? `Restored access for ${who} (${pageLabel}).`)
      if (!problem) reloadAll()
    } finally {
      setBusyPolicyId(null)
    }
  }

  const allPolicies = useMemo(
    () =>
      (policies.data ?? []).filter(policy => {
        if (isDemoPolicy(policy)) return false
        if (policy.recipientIds.length > 0 && !policy.recipientIds.some(id => dbUserIds.has(id))) {
          return false
        }
        return true
      }),
    [policies.data, dbUserIds],
  )

  const handleRemoveLocalUser = async (userId: string) => {
    const activeForUser = allPolicies.filter(
      policy => policy.recipientIds.includes(userId) && policyStatus(policy) === 'active',
    )
    for (const policy of activeForUser) {
      await actions.revoke(policy)
    }
    if (selectedUserId === userId) setSelectedUserId('')
    reloadAll()
  }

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

  const logs = useMemo(
    () => (audit.data ?? []).filter(entry => !isDemoAudit(entry)),
    [audit.data],
  )

  const filteredLogs = useMemo(() => {
    if (logFilter === 'all') return logs
    return logs.filter(entry => {
      const lower = entry.action.toLowerCase()
      if (logFilter === 'grants') return lower.includes('created') || lower.includes('approved') || lower.includes('granted') || lower.includes('restored')
      if (logFilter === 'revocations') return lower.includes('revoked') || lower.includes('denied')
      return lower.includes('requested')
    })
  }, [logs, logFilter])

  const canViewAuditLog = isAdmin(siteId) && can(siteId, 'access.manage')

  return (
    <div className="sa-page">
      <header className="shead workspace-heading sa-header">
        <div className="ttl">
          <h1>Shared and User Management</h1>
          <p className="sa-subtitle">
            Manage database user accounts and grant temporary cross-plant read-only access for {plant?.name ?? siteId}.
          </p>
        </div>
        <div className="sa-header-stats" aria-label="Access summary">
          <div className="sa-stat">
            <span className="sa-stat-v num">{eligibleOtherPlantUsers.length}</span>
            <span className="sa-stat-k">Other-plant DB users</span>
          </div>
          <div className="sa-stat">
            <span className="sa-stat-v num">{activeCount}</span>
            <span className="sa-stat-k">Active shares</span>
          </div>
          <div className="sa-stat">
            <span className="sa-stat-v num">{dbUsers.length}</span>
            <span className="sa-stat-k">Total DB users</span>
          </div>
        </div>
      </header>

      <div className="tabbar sa-tabs" role="tablist" aria-label="Shared and User Management sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'access'}
          className={activeTab === 'access' ? 'on' : ''}
          onClick={() => setTab('access')}
        >
          <KeyRound size={15} aria-hidden="true" />
          <span>Shared access</span>
          <span className="sa-tab-count">{grants.length + pending.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'users'}
          className={activeTab === 'users' ? 'on' : ''}
          onClick={() => setTab('users')}
        >
          <Users size={15} aria-hidden="true" />
          <span>Users</span>
          <span className="sa-tab-count">{dbUsers.length}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'log'}
          className={activeTab === 'log' ? 'on' : ''}
          onClick={() => setTab('log')}
        >
          <History size={15} aria-hidden="true" />
          <span>Access log</span>
          <span className="sa-tab-count">{logs.length}</span>
        </button>
      </div>

      {activeTab === 'users' && (
        <UserDirectory
          siteId={siteId}
          users={dbUsers}
          apiUsers={apiUsers}
          backendOptions={backendOptions}
          backendLoading={backendLoading}
          backendError={backendError}
          onUsersChange={() => setUsersTick(t => t + 1)}
          onRemoveLocalUser={handleRemoveLocalUser}
        />
      )}

      {activeTab === 'access' && (
        <div className="sa-tab-panel" role="tabpanel" aria-label="Shared access">
          <Panel
            title="Grant cross-plant access"
            hint={<span className="sa-panel-count">Existing DB users from other plants only</span>}
          >
            {eligibleOtherPlantUsers.length === 0 ? (
              <div className="sa-empty-state">
                <div className="sa-empty-ico" aria-hidden="true">
                  <Shield size={20} />
                </div>
                <strong>No eligible database users from other plants</strong>
                <p>
                  Shared access only applies to active users in the database whose assigned plant is not{' '}
                  {plant?.city ?? siteId}. Create or assign users in the <strong>Users</strong> tab first.
                </p>
              </div>
            ) : (
              <form className="sa-form sa-grant-form" onSubmit={event => void submit(event)}>
                <fieldset disabled={realWorkspace} className="sa-fieldset">
                  {realWorkspace && (
                    <p className="sa-muted-text">Grant management requires a connected access service.</p>
                  )}

                  <div className="sa-grant-grid">
                    <label className="sa-field" htmlFor="sa-db-user-input">
                      <span className="sa-label">User email or name (Other plants only)</span>
                      <input
                        id="sa-db-user-input"
                        type="text"
                        autoComplete="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        placeholder="Enter user email or username..."
                        value={userQuery}
                        onChange={event => {
                          setUserQuery(event.target.value)
                          setSelectedUserId('')
                          setMessage('')
                          setError(false)
                        }}
                      />
                    </label>

                    <label className="sa-field" htmlFor="sa-duration-select">
                      <span className="sa-label">Required for (Duration)</span>
                      <select
                        id="sa-duration-select"
                        value={duration}
                        onChange={event => {
                          setDuration(event.target.value as DurationPreset)
                          setMessage('')
                          setError(false)
                        }}
                      >
                        {DURATION_OPTIONS.map(opt => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    {duration === 'custom' ? (
                      <label className="sa-field" htmlFor="sa-custom-expiry">
                        <span className="sa-label">Expires at</span>
                        <input
                          id="sa-custom-expiry"
                          type="datetime-local"
                          value={customExpires}
                          onChange={event => setCustomExpires(event.target.value)}
                        />
                      </label>
                    ) : (
                      <label className="sa-field" htmlFor="sa-reason-input">
                        <span className="sa-label">Reason (optional)</span>
                        <input
                          id="sa-reason-input"
                          type="text"
                          maxLength={120}
                          placeholder="e.g. Audit review, shift handoff"
                          value={reason}
                          onChange={event => setReason(event.target.value)}
                        />
                      </label>
                    )}
                  </div>

                  {duration === 'custom' && (
                    <label className="sa-field" htmlFor="sa-reason-custom">
                      <span className="sa-label">Reason (optional)</span>
                      <input
                        id="sa-reason-custom"
                        type="text"
                        maxLength={120}
                        placeholder="e.g. Audit review, shift handoff"
                        value={reason}
                        onChange={event => setReason(event.target.value)}
                      />
                    </label>
                  )}

                  {lookupIssue && (
                    <div className="sa-lookup-error" role="alert">
                      <AlertCircle size={15} aria-hidden="true" />
                      <span>{lookupIssue}</span>
                    </div>
                  )}

                  {partialEligibleMatches.length > 0 && (
                    <div className="sa-match-strip" role="region" aria-label="Matching database users">
                      <span className="sa-match-label">Select user from database:</span>
                      <div className="sa-match-list">
                        {partialEligibleMatches.map(user => (
                          <button
                            key={user.userId}
                            type="button"
                            className="sa-match-pill"
                            onClick={() => selectDbUser(user)}
                          >
                            <strong>{user.name}</strong>
                            <span className="sa-handle">{user.email}</span>
                            <span className="sa-page-tag">{plantNameOf(user.homePlantId)}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedUser && (() => {
                    const existingActive = grants.find(
                      p => p.recipientIds.includes(selectedUser.userId) && policyStatus(p) === 'active',
                    )
                    const existingPages = existingActive ? describePolicyPages(existingActive.scopes).pageLabel : null
                    return (
                      <div className="sa-selected-user-card" role="status" aria-label="Selected database user details">
                        <div className="sa-selected-user-left">
                          <span className="sa-user-avatar" aria-hidden="true">
                            {initialsOf(selectedUser.name)}
                          </span>
                          <div className="sa-selected-user-body">
                            <div className="sa-selected-user-title">
                              <strong>{selectedUser.name}</strong>
                              <Tag kind="ready">{selectedUser.isActive ? 'Active' : 'Inactive'}</Tag>
                              <Tag kind="neutral">{selectedUser.role}</Tag>
                            </div>
                            <div className="sa-selected-user-meta">
                              <span>
                                <Mail size={12} aria-hidden="true" />
                                {selectedUser.email}
                              </span>
                              <span>
                                <MapPin size={12} aria-hidden="true" />
                                Assigned plant: <strong>{plantNameOf(selectedUser.homePlantId)}</strong>
                              </span>
                              <span>
                                <Shield size={12} aria-hidden="true" />
                                {existingPages
                                  ? `Active at ${plant?.city ?? siteId}: ${existingPages}`
                                  : `No active share at ${plant?.city ?? siteId}`}
                              </span>
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn ghost sa-btn-sm"
                          onClick={clearSelectedUser}
                        >
                          Change user
                        </button>
                      </div>
                    )
                  })()}

                  <div className="sa-pages-section">
                    <div className="sa-pages-head">
                      <span className="sa-label">
                        Pages of {plant?.city ?? siteId} to share (Read-only)
                      </span>
                      <span className="sa-muted-inline">
                        Control Room, Evidence Room, Detection Modules &amp; Model Registry stay admin-only
                      </span>
                    </div>

                    <div className="sa-page-cards" role="group" aria-label="Pages to share">
                      {SHAREABLE_PAGES.map(page => {
                        const checked = selectedPages[page.id]
                        return (
                          <button
                            key={page.id}
                            type="button"
                            role="checkbox"
                            aria-checked={checked}
                            className={`sa-page-card ${checked ? 'is-selected' : ''}`}
                            onClick={() => togglePage(page.id)}
                          >
                            <span className="sa-check-box" aria-hidden="true">
                              {checked && <Check size={12} strokeWidth={2.5} />}
                            </span>
                            <span className="sa-page-card-copy">
                              <strong>{page.title}</strong>
                              <small>{page.description}</small>
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="sa-grant-footer">
                    <span className="sa-muted-text">
                      {selectedPagesCount > 0
                        ? `Granting ${selectedPagesCount} read-only ${selectedPagesCount === 1 ? 'page' : 'pages'} · ${DURATION_OPTIONS.find(d => d.id === duration)?.label ?? ''}`
                        : 'Select at least one page above'}
                    </span>
                    <button
                      className="btn sa-grant-btn"
                      type="submit"
                      disabled={(!selectedUser && !userQuery.trim()) || resolvedScopes.length === 0}
                    >
                      Grant access
                    </button>
                  </div>

                  {message && (
                    <p role={error ? 'alert' : 'status'} className={error ? 'field-error sa-feedback' : 'note sa-feedback'}>
                      {message}
                    </p>
                  )}
                </fieldset>
              </form>
            )}
          </Panel>

          {pending.length > 0 && (
            <Panel title="Pending requests" hint={<span className="sa-panel-count">{pending.length} waiting</span>}>
              <div className="tblwrap">
                <table className="sa-table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Requested access</th>
                      <th>Requested at</th>
                      <th className="sa-col-actions">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pending.map(policy => (
                      <tr key={policy.id}>
                        <td>
                          <div className="sa-user-stack">
                            <strong>{userName(policy.requestedBy, dbUsers)}</strong>
                            <span className="sa-handle">{userEmail(policy.requestedBy, dbUsers)}</span>
                          </div>
                        </td>
                        <td>Plant Overview <span className="sa-muted-inline">· Read-only</span></td>
                        <td className="num">{new Date(policy.createdAt).toLocaleString()}</td>
                        <td className="sa-col-actions">
                          <div className="sa-row-btns">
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
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}

          <Panel
            title="Access list"
            hint={
              <div className="seg sa-filter-seg" role="group" aria-label="Filter access list">
                <button type="button" className={accessFilter === 'all' ? 'on' : ''} onClick={() => setAccessFilter('all')}>
                  All ({grants.length})
                </button>
                <button type="button" className={accessFilter === 'active' ? 'on' : ''} onClick={() => setAccessFilter('active')}>
                  Active ({activeCount})
                </button>
                <button type="button" className={accessFilter === 'inactive' ? 'on' : ''} onClick={() => setAccessFilter('inactive')}>
                  Revoked ({inactiveCount})
                </button>
              </div>
            }
          >
            {filteredGrants.length ? (
              <div className="tblwrap">
                <table className="sa-table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>Home plant</th>
                      <th>Shared pages</th>
                      <th>Expires</th>
                      <th>Status</th>
                      <th className="sa-col-actions">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredGrants.map(policy => {
                      const status = policyStatus(policy)
                      const { pages } = describePolicyPages(policy.scopes)
                      const isBusy = busyPolicyId === policy.id
                      const recipientId = policy.recipientIds[0]
                      const recipient = dbUsers.find(u => u.userId === recipientId)
                      const displayName = policy.recipientIds.map(id => userName(id, dbUsers)).join(', ')
                      const email = policy.recipientIds.map(id => userEmail(id, dbUsers)).join(', ')
                      return (
                        <tr key={policy.id}>
                          <td>
                            <div className="sa-user-stack">
                              <strong>{displayName}</strong>
                              <span className="sa-handle">{email}</span>
                            </div>
                          </td>
                          <td>{recipient ? plantNameOf(recipient.homePlantId) : 'Other plant'}</td>
                          <td>
                            <div className="sa-page-tags">
                              {pages.map(page => (
                                <span key={page} className="sa-page-tag">
                                  {page}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td>
                            <div className="sa-user-stack">
                              <span className="num">
                                {policy.expiresAt ? new Date(policy.expiresAt).toLocaleString() : 'Ongoing'}
                              </span>
                              {policy.reason && <span className="sa-muted-inline">{policy.reason}</span>}
                            </div>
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
                                className="btn ghost sa-btn-sm"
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
              <div className="sa-empty-state sa-empty-compact">
                <strong>{grants.length ? 'No entries match this filter' : 'No shared access grants yet'}</strong>
                <p>
                  {grants.length
                    ? 'Try switching the status filter above.'
                    : 'Granted cross-plant permissions will appear here with expiry and revoke controls.'}
                </p>
              </div>
            )}
          </Panel>
        </div>
      )}

      {activeTab === 'log' && (
        <div className="sa-tab-panel" role="tabpanel" aria-label="Access log">
          {!canViewAuditLog ? (
            <AccessDenied />
          ) : (
            <Panel
              title="Access log"
              hint={
                <div className="seg sa-filter-seg" role="group" aria-label="Filter access log">
                  <button type="button" className={logFilter === 'all' ? 'on' : ''} onClick={() => setLogFilter('all')}>
                    All ({logs.length})
                  </button>
                  <button type="button" className={logFilter === 'grants' ? 'on' : ''} onClick={() => setLogFilter('grants')}>
                    Grants
                  </button>
                  <button type="button" className={logFilter === 'revocations' ? 'on' : ''} onClick={() => setLogFilter('revocations')}>
                    Revocations
                  </button>
                  <button type="button" className={logFilter === 'requests' ? 'on' : ''} onClick={() => setLogFilter('requests')}>
                    Requests
                  </button>
                </div>
              }
            >
              {filteredLogs.length ? (
                <div className="tblwrap">
                  <table className="sa-table">
                    <thead>
                      <tr>
                        <th>Time</th>
                        <th>User</th>
                        <th>Action</th>
                        <th>By</th>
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
                          <td><strong>{entry.reference}</strong></td>
                          <td>
                            <Tag kind={actionTone(entry.action)}>{entry.action}</Tag>
                          </td>
                          <td>{userName(entry.actorId, dbUsers)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="sa-empty-state sa-empty-compact">
                  <strong>{logs.length ? 'No log events match this filter' : 'No access activity recorded yet'}</strong>
                  <p>Grant, approval, and revocation events for this plant are recorded here.</p>
                </div>
              )}
            </Panel>
          )}
        </div>
      )}
    </div>
  )
}
