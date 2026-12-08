import { useMemo, useState, type FormEvent } from 'react'
import { Eye, EyeOff, Power, Search, Trash2, UserPlus, Users, X } from 'lucide-react'
import {
  createLocalUser,
  removeExternalUser,
  setExternalUserActive,
} from '@/auth/externalUsers'
import type { Role } from '@/auth/types'
import { IS_BACKEND_ENABLED } from '@/services/api/config'
import {
  createApiUser,
  patchApiUser,
  type ApiUserRecord,
  type UserManagementOptions,
} from '@/services/api/users'
import { usePlants } from '@/hooks/data'
import { Panel, Tag } from '@/components/primitives'
import type { DirectoryUser } from './shareActions'

export function UserDirectory({
  siteId,
  users,
  apiUsers,
  backendOptions,
  backendLoading,
  backendError,
  onUsersChange,
  onRemoveLocalUser,
}: {
  siteId: string
  users: DirectoryUser[]
  apiUsers?: ApiUserRecord[]
  backendOptions?: UserManagementOptions | null
  backendLoading?: boolean
  backendError?: string
  onUsersChange: () => void
  onRemoveLocalUser?: (userId: string) => Promise<void> | void
}) {
  const plants = usePlants()
  const defaultOtherPlant = plants.find(p => p.id !== siteId)?.id ?? plants[0]?.id ?? ''

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [role, setRole] = useState<string>(() => (IS_BACKEND_ENABLED ? 'operator' : 'User'))
  const [homePlantId, setHomePlantId] = useState<string>(defaultOtherPlant)
  const [selectedOrgId, setSelectedOrgId] = useState<string>('')
  const [query, setQuery] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [busyUserId, setBusyUserId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const orgOptions = backendOptions?.organisations ?? []
  const activeOrg =
    orgOptions.find(o => String(o.id) === selectedOrgId) ?? orgOptions[0] ?? null
  const apiSites = activeOrg?.sites ?? []
  const apiRoles = backendOptions?.roles ?? []

  const plantNameOf = (plantId: string) => {
    if (!plantId) return 'All plants (Org-wide)'
    const match = plants.find(p => p.id === plantId)
    return match?.city ?? match?.name ?? plantId
  }

  const effectiveRole = IS_BACKEND_ENABLED
    ? apiRoles.includes(role)
      ? role
      : (apiRoles[0] ?? 'operator')
    : (role === 'Admin' ? 'Admin' : 'User')

  const isGlobalBackendRole =
    effectiveRole === 'platform_admin' || effectiveRole === 'org_admin'

  async function handleCreateUser(event: FormEvent) {
    event.preventDefault()
    setError('')
    setNotice('')

    if (IS_BACKEND_ENABLED) {
      if (!activeOrg) {
        setError('No authorised organisation available for user creation.')
        return
      }
      const cleanEmail = email.trim().toLowerCase()
      const cleanName = fullName.trim()
      if (!cleanName || !cleanEmail) {
        setError('Enter full name and email.')
        return
      }
      if (password.length < 12 || password.length > 128) {
        setError('Password must be between 12 and 128 characters.')
        return
      }
      const targetSite = apiSites.find(s => s.slug === homePlantId) ?? apiSites[0]
      if (!isGlobalBackendRole && !targetSite) {
        setError('Select a plant for this role.')
        return
      }
      setSubmitting(true)
      try {
        const created = await createApiUser({
          email: cleanEmail,
          full_name: cleanName,
          password,
          is_active: true,
          memberships: [
            {
              organisation_id: activeOrg.id,
              site_id: isGlobalBackendRole ? null : targetSite.id,
              role: effectiveRole,
            },
          ],
        })
        setNotice(`Created user ${created.full_name} (${created.email}).`)
        setFullName('')
        setEmail('')
        setPassword('')
        setShowPassword(false)
        onUsersChange()
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : 'Unable to create user.')
      } finally {
        setSubmitting(false)
      }
      return
    }

    const result = createLocalUser({
      fullName,
      email,
      password,
      role: effectiveRole as Role,
      homePlantId: homePlantId || defaultOtherPlant,
      isActive: true,
    })
    if (!result.user) {
      setError(result.error ?? 'Could not create user.')
      return
    }
    setNotice(`Added ${result.user.name} (${result.user.email}) to the user database.`)
    setFullName('')
    setEmail('')
    setPassword('')
    setShowPassword(false)
    onUsersChange()
  }

  async function handleToggleActive(user: DirectoryUser) {
    setError('')
    setNotice('')
    setBusyUserId(user.userId)
    try {
      if (IS_BACKEND_ENABLED) {
        const apiUser = apiUsers?.find(u => String(u.id) === user.userId)
        if (!apiUser) return
        const etag = apiUser.etag ?? `"${apiUser.revision}"`
        await patchApiUser(apiUser.id, { is_active: !user.isActive }, etag)
        setNotice(`${user.name} marked ${user.isActive ? 'inactive' : 'active'}.`)
        onUsersChange()
        return
      }
      setExternalUserActive(user.userId, !user.isActive)
      onUsersChange()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to update user status.')
    } finally {
      setBusyUserId(null)
    }
  }

  async function handleRemove(user: DirectoryUser) {
    if (IS_BACKEND_ENABLED) return
    setError('')
    setNotice('')
    setBusyUserId(user.userId)
    try {
      await onRemoveLocalUser?.(user.userId)
      removeExternalUser(user.userId)
      onUsersChange()
    } finally {
      setBusyUserId(null)
    }
  }

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return users
    return users.filter(
      user =>
        user.name.toLowerCase().includes(q) ||
        user.email.toLowerCase().includes(q) ||
        plantNameOf(user.homePlantId).toLowerCase().includes(q) ||
        user.role.toLowerCase().includes(q),
    )
  }, [users, query, plants])

  return (
    <section className="sa-tab-panel" role="tabpanel" aria-label="Users">
      <div className="sa-users-grid">
        <Panel
          title="Add user"
          hint={<span className="sa-panel-count">{IS_BACKEND_ENABLED ? 'PostgreSQL directory' : 'User directory'}</span>}
        >
          <form className="sa-form sa-user-form" onSubmit={event => void handleCreateUser(event)}>
            {IS_BACKEND_ENABLED && backendError && (
              <p className="field-error sa-feedback" role="alert">
                {backendError}
              </p>
            )}

            <label className="sa-field">
              <span className="sa-label">Full name</span>
              <input
                type="text"
                required
                maxLength={120}
                placeholder="Enter full name"
                disabled={submitting}
                value={fullName}
                onChange={event => {
                  setFullName(event.target.value)
                  setError('')
                }}
              />
            </label>

            <label className="sa-field">
              <span className="sa-label">Email (Username)</span>
              <input
                type="email"
                required
                maxLength={120}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="name@gmail.com"
                disabled={submitting}
                value={email}
                onChange={event => {
                  setEmail(event.target.value)
                  setError('')
                }}
              />
            </label>

            <label className="sa-field">
              <span className="sa-label">Password</span>
              <div className="sa-password-wrap">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={IS_BACKEND_ENABLED ? 12 : 6}
                  maxLength={128}
                  autoComplete="new-password"
                  placeholder={IS_BACKEND_ENABLED ? 'Minimum 12 characters' : 'Minimum 6 characters'}
                  disabled={submitting}
                  value={password}
                  onChange={event => {
                    setPassword(event.target.value)
                    setError('')
                  }}
                />
                <button
                  type="button"
                  className="sa-password-toggle"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(prev => !prev)}
                >
                  {showPassword ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                </button>
              </div>
            </label>

            {IS_BACKEND_ENABLED && orgOptions.length > 1 && (
              <label className="sa-field">
                <span className="sa-label">Organisation</span>
                <select
                  value={String(activeOrg?.id ?? '')}
                  disabled={submitting}
                  onChange={event => setSelectedOrgId(event.target.value)}
                >
                  {orgOptions.map(org => (
                    <option key={org.id} value={String(org.id)}>
                      {org.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="sa-two-col">
              <label className="sa-field">
                <span className="sa-label">Role</span>
                <select
                  value={effectiveRole}
                  disabled={submitting}
                  onChange={event => {
                    setRole(event.target.value)
                    setError('')
                  }}
                >
                  {IS_BACKEND_ENABLED ? (
                    apiRoles.map(r => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))
                  ) : (
                    <>
                      <option value="User">User</option>
                      <option value="Admin">Admin</option>
                    </>
                  )}
                </select>
              </label>

              <label className="sa-field">
                <span className="sa-label">Assigned plant</span>
                <select
                  value={isGlobalBackendRole ? '' : homePlantId}
                  disabled={submitting || isGlobalBackendRole}
                  onChange={event => {
                    setHomePlantId(event.target.value)
                    setError('')
                  }}
                >
                  {isGlobalBackendRole ? (
                    <option value="">Organisation-wide</option>
                  ) : IS_BACKEND_ENABLED ? (
                    apiSites.map(site => (
                      <option key={site.id} value={site.slug}>
                        {site.city ?? site.name}
                      </option>
                    ))
                  ) : (
                    plants.map(plant => (
                      <option key={plant.id} value={plant.id}>
                        {plant.city}
                      </option>
                    ))
                  )}
                </select>
              </label>
            </div>

            <div className="sa-form-actions">
              <button
                className="btn sa-add-user-btn"
                type="submit"
                disabled={submitting || !fullName.trim() || !email.trim() || !password}
              >
                <UserPlus size={15} aria-hidden="true" />
                <span>{submitting ? 'Creating user…' : 'Create user'}</span>
              </button>
            </div>

            {error && (
              <p className="field-error sa-feedback" role="alert">
                {error}
              </p>
            )}
            {notice && (
              <div className="sa-success-banner" role="status">
                <span>{notice}</span>
              </div>
            )}
          </form>
        </Panel>

        <Panel
          title="Database users"
          hint={
            <div className="sa-panel-tools">
              <span className="sa-panel-count">
                {users.length} {users.length === 1 ? 'user' : 'users'}
              </span>
              {users.length > 0 && (
                <label className="sa-search-box">
                  <Search size={14} aria-hidden="true" />
                  <input
                    type="search"
                    aria-label="Search database users"
                    placeholder="Search name, email, plant..."
                    value={query}
                    onChange={event => setQuery(event.target.value)}
                  />
                  {query && (
                    <button
                      type="button"
                      className="sa-search-clear"
                      aria-label="Clear search"
                      onClick={() => setQuery('')}
                    >
                      <X size={12} aria-hidden="true" />
                    </button>
                  )}
                </label>
              )}
            </div>
          }
        >
          {backendLoading ? (
            <div className="sa-empty-state">
              <p>Loading users from database…</p>
            </div>
          ) : filteredUsers.length ? (
            <div className="tblwrap">
              <table className="sa-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Role</th>
                    <th>Plant</th>
                    <th>Status</th>
                    <th className="sa-col-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map(user => {
                    const isBusy = busyUserId === user.userId
                    return (
                      <tr key={user.userId}>
                        <td>
                          <div className="sa-user-stack">
                            <strong>{user.name}</strong>
                            <span className="sa-handle">{user.email}</span>
                          </div>
                        </td>
                        <td>
                          <Tag kind={user.role === 'Admin' || user.role.includes('admin') ? 'available' : 'neutral'}>
                            {user.role}
                          </Tag>
                        </td>
                        <td>{plantNameOf(user.homePlantId)}</td>
                        <td>
                          <Tag kind={user.isActive ? 'ready' : 'unbuilt'}>
                            {user.isActive ? 'Active' : 'Inactive'}
                          </Tag>
                        </td>
                        <td className="sa-col-actions">
                          <div className="sa-row-btns">
                            <button
                              type="button"
                              className="btn ghost sa-btn-sm"
                              disabled={isBusy}
                              onClick={() => void handleToggleActive(user)}
                            >
                              <Power size={13} aria-hidden="true" />
                              <span>{user.isActive ? 'Deactivate' : 'Activate'}</span>
                            </button>
                            {!IS_BACKEND_ENABLED && (
                              <button
                                type="button"
                                className="sa-icon-btn"
                                aria-label={`Remove ${user.name}`}
                                title={`Remove ${user.name}`}
                                disabled={isBusy}
                                onClick={() => void handleRemove(user)}
                              >
                                <Trash2 size={14} aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="sa-empty-state">
              <div className="sa-empty-ico" aria-hidden="true">
                <Users size={20} />
              </div>
              <strong>{users.length ? 'No matching users' : 'No users in database yet'}</strong>
              <p>
                {users.length
                  ? 'Try searching by a different name, email, role, or plant.'
                  : 'Create a user account with full name, email, password, role, and assigned plant.'}
              </p>
            </div>
          )}
        </Panel>
      </div>
    </section>
  )
}
