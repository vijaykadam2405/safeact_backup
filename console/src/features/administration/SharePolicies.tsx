import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { CheckCircle2, Lock } from 'lucide-react'
import { DEMO_ACCOUNTS } from '@/auth/SessionProvider'
import { loadExternalUsers } from '@/auth/externalUsers'
import { PLANT_SCOPES, SHARE_SCOPES, policyStatus, type SharePolicy, type ShareScope } from '@/domain/sharing'
import { usePlants, useShareGroups, useSharePolicies } from '@/hooks/data'
import { useConsole } from '@/state/console'
import { Panel, Tag } from '@/components/primitives'
import { resolveOrRegisterUsername, useShareActions, userName, type PolicyInput } from './shareActions'

const STATUS_TAG: Record<SharePolicy['status'], string> = {
  active: 'ready',
  pending: 'partial',
  revoked: 'unbuilt',
  expired: 'planned',
  denied: 'unbuilt',
}

const OVERVIEW_SCOPES = SHARE_SCOPES.filter(scope => PLANT_SCOPES.includes(scope.id))

type ExpiryPreset = 'ongoing' | '24h' | '7d' | '30d' | 'custom'
const PRESETS: { id: ExpiryPreset; label: string; ms?: number }[] = [
  { id: 'ongoing', label: 'Ongoing' },
  { id: '24h', label: '24 hours', ms: 24 * 60 * 60 * 1000 },
  { id: '7d', label: '7 days', ms: 7 * 24 * 60 * 60 * 1000 },
  { id: '30d', label: '30 days', ms: 30 * 24 * 60 * 60 * 1000 },
  { id: 'custom', label: 'Custom date' },
]

export function audienceLabel(policy: SharePolicy, groupNames: Record<string, string>, plantCities: Record<string, string>): string {
  if (policy.audience.type === 'plant') return `All users at ${plantCities[policy.audience.id] ?? policy.audience.id}`
  if (policy.audience.type === 'group') return `Group: ${groupNames[policy.audience.id] ?? 'removed group'}`
  return userName(policy.audience.id)
}

/** Share only this plant's read-only Plant Overview page with any user by username, group, or plant. */
export function SharePolicies({ onChanged }: { onChanged?: () => void } = {}) {
  const { siteId = '' } = useParams()
  const { plant } = useConsole()
  const allPlants = usePlants()
  const policies = useSharePolicies(siteId)
  const groups = useShareGroups(siteId)
  const actions = useShareActions(siteId)

  const demoUsers = DEMO_ACCOUNTS.filter(account => account.role === 'User' && account.homePlantId !== siteId)
  const externalUsers = loadExternalUsers()
  const otherPlants = allPlants.filter(item => item.id !== siteId)
  const plantCities = Object.fromEntries(allPlants.map(item => [item.id, item.city]))
  const groupNames = Object.fromEntries((groups.data ?? []).map(group => [group.id, group.name]))

  const [type, setType] = useState<PolicyInput['audience']['type']>('user')
  const [usernameInput, setUsernameInput] = useState('')
  const [audienceId, setAudienceId] = useState('')
  const [scopes, setScopes] = useState<ShareScope[]>([...PLANT_SCOPES])
  const [preset, setPreset] = useState<ExpiryPreset>('ongoing')
  const [customExpires, setCustomExpires] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState(false)

  const options = type === 'plant'
    ? otherPlants.map(item => ({ id: item.id, label: item.city }))
    : type === 'group'
      ? (groups.data ?? []).map(item => ({ id: item.id, label: `${item.name} (${item.memberIds.length} members)` }))
      : []

  const chosen = options.some(item => item.id === audienceId) ? audienceId : options[0]?.id ?? ''

  const resolveExpiry = (): string | undefined => {
    const selected = PRESETS.find(item => item.id === preset)
    if (selected?.ms) return new Date(Date.now() + selected.ms).toISOString()
    if (preset === 'custom' && customExpires) return new Date(customExpires).toISOString()
    return undefined
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (preset === 'custom' && !customExpires) {
      setError(true)
      setMessage('Pick an expiry date or choose a duration preset.')
      return
    }

    let targetAudienceId = chosen
    let successNotice = `${plant?.city ?? 'Plant'} Overview shared cleanly (read-only).`

    if (type === 'user') {
      const resolved = resolveOrRegisterUsername(usernameInput, siteId)
      if (!resolved) {
        setError(true)
        setMessage('Enter the username of the person you want to share access with (cannot be admin).')
        return
      }
      targetAudienceId = resolved.userId
      successNotice = `${plant?.city ?? 'Plant'} Overview shared with ${resolved.displayName}. They can sign in with username "${resolved.signInHint}" and password "user123".`
    } else if (!chosen) {
      setError(true)
      setMessage(type === 'group' ? 'Create a group in the Groups tab first.' : 'Select another plant first.')
      return
    }

    const problem = await actions.create(
      { audience: { type, id: targetAudienceId }, scopes, expiresAt: resolveExpiry() },
      groups.data ?? [],
    )
    setError(Boolean(problem))
    setMessage(problem ?? successNotice)
    if (!problem) {
      if (type === 'user') setUsernameInput('')
      policies.reload()
      onChanged?.()
    }
  }

  const toggleScope = (scope: ShareScope) => {
    setScopes(prev => (prev.includes(scope) ? prev.filter(item => item !== scope) : [...prev, scope]))
  }

  const rows = (policies.data ?? [])
    .filter(policy => policy.status !== 'pending')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  const allOverviewOn = PLANT_SCOPES.every(scope => scopes.includes(scope))
  const canSubmit = (type === 'user' ? Boolean(usernameInput.trim()) : Boolean(chosen)) && scopes.length > 0

  const suggestedUsernames = Array.from(
    new Map([
      ...externalUsers.map(u => [u.username, u.username] as const),
      ...demoUsers.map(u => [u.userId === 'user:wada' ? 'user' : u.name, u.userId === 'user:wada' ? 'user (Wada User)' : u.name] as const),
    ]).entries(),
  )

  return (
    <>
      <div className="sa-grid">
        <Panel
          title={`Share ${plant?.city ?? 'plant'} overview`}
          hint="Enter any username to grant read-only Plant Overview access"
        >
          <form className="sa-form" onSubmit={event => void submit(event)}>
            <div className="sa-field">
              <span className="sa-label">Share with</span>
              <div className="sa-seg" role="group" aria-label="Recipient type">
                <button
                  type="button"
                  aria-pressed={type === 'user'}
                  onClick={() => { setType('user'); setAudienceId(''); setMessage(''); setError(false) }}
                >
                  One user
                </button>
                <button
                  type="button"
                  aria-pressed={type === 'plant'}
                  onClick={() => { setType('plant'); setAudienceId(''); setMessage(''); setError(false) }}
                >
                  Everyone at a plant
                </button>
                <button
                  type="button"
                  aria-pressed={type === 'group'}
                  onClick={() => { setType('group'); setAudienceId(''); setMessage(''); setError(false) }}
                >
                  User group
                </button>
              </div>
            </div>

            {type === 'user' ? (
              <div className="sa-field">
                <label className="sa-label" htmlFor="sa-username-input">Enter username</label>
                <input
                  id="sa-username-input"
                  type="text"
                  list="sa-username-suggestions"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="Type any username (e.g. rahul, priya, user)"
                  value={usernameInput}
                  onChange={event => { setUsernameInput(event.target.value); setMessage(''); setError(false) }}
                />
                <datalist id="sa-username-suggestions">
                  {suggestedUsernames.map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </datalist>
              </div>
            ) : (
              <label className="sa-field">
                <span className="sa-label">{type === 'plant' ? 'Target plant' : 'User group'}</span>
                <select value={chosen} onChange={event => setAudienceId(event.target.value)}>
                  {options.length
                    ? options.map(item => <option key={item.id} value={item.id}>{item.label}</option>)
                    : <option value="">{type === 'group' ? 'Create a group in the Groups tab first' : 'No external plants available'}</option>}
                </select>
              </label>
            )}

            <div className="sa-scope-card">
              <div className="sa-scope-head">
                <span className="sa-scope-title">
                  <CheckCircle2 size={16} aria-hidden="true" />
                  {plant?.city ?? 'Plant'} Overview page only
                </span>
                <span className="sa-badge">
                  {allOverviewOn ? 'Full overview' : `${scopes.length} of ${PLANT_SCOPES.length} sections`}
                </span>
              </div>
              <p className="sa-scope-desc">
                The user signs in with their username and sees <strong>{plant?.city ?? 'this plant'} Plant Overview</strong> in read-only mode to view plant status, trends, and activity.
              </p>
              <details className="sa-scope-custom">
                <summary>Customize visible Plant Overview sections</summary>
                <div className="sa-scope-grid">
                  {OVERVIEW_SCOPES.map(scope => (
                    <label className="check-label" key={scope.id}>
                      <input
                        type="checkbox"
                        checked={scopes.includes(scope.id)}
                        onChange={() => toggleScope(scope.id)}
                      />
                      {scope.label}
                    </label>
                  ))}
                </div>
              </details>
            </div>

            <div className="sa-field">
              <span className="sa-label">Access duration</span>
              <div className="sa-seg" role="group" aria-label="Access duration">
                {PRESETS.map(item => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={preset === item.id}
                    onClick={() => setPreset(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              {preset === 'custom' && (
                <input
                  aria-label="Custom expiry date and time"
                  type="datetime-local"
                  value={customExpires}
                  onChange={event => setCustomExpires(event.target.value)}
                />
              )}
            </div>

            <div className="sa-actions-row">
              <button className="btn" type="submit" disabled={!canSubmit}>
                Share Plant Overview
              </button>
              {message && (
                <p role={error ? 'alert' : 'status'} className={error ? 'field-error' : 'note'}>
                  {message}
                </p>
              )}
            </div>
          </form>
        </Panel>

        <Panel title="Access boundary" hint="Read-only enforcement">
          <div className="sa-boundary">
            <div className="sa-boundary-block">
              <h4>Visible to recipient</h4>
              <ul className="sa-boundary-list allowed">
                <li>
                  <CheckCircle2 size={15} aria-hidden="true" />
                  <span><strong>{plant?.city ?? 'Plant'} Overview page</strong> in read-only mode</span>
                </li>
                <li>
                  <CheckCircle2 size={15} aria-hidden="true" />
                  <span>Plant status, KPIs, trends &amp; category charts</span>
                </li>
                <li>
                  <CheckCircle2 size={15} aria-hidden="true" />
                  <span>Read-only recent plant activity summaries</span>
                </li>
              </ul>
            </div>

            <div className="sa-boundary-block">
              <h4>Always hidden &amp; blocked</h4>
              <ul className="sa-boundary-list blocked">
                <li>
                  <Lock size={15} aria-hidden="true" />
                  <span>Control Room, live video feeds &amp; RTSP URLs</span>
                </li>
                <li>
                  <Lock size={15} aria-hidden="true" />
                  <span>Evidence Room clips &amp; detection annotations</span>
                </li>
                <li>
                  <Lock size={15} aria-hidden="true" />
                  <span>Model Registry, assignments &amp; plant settings</span>
                </li>
              </ul>
            </div>
          </div>
        </Panel>
      </div>

      <Panel title="Active and past shares" hint={`${rows.length} ${rows.length === 1 ? 'policy' : 'policies'}`}>
        {rows.length ? (
          <div className="tblwrap">
            <table>
              <thead>
                <tr>
                  <th>Shared with</th>
                  <th>Access granted</th>
                  <th>Expires</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map(policy => {
                  const status = policyStatus(policy)
                  const overviewCount = policy.scopes.filter(s => PLANT_SCOPES.includes(s)).length
                  const accessSummary = overviewCount === PLANT_SCOPES.length && policy.scopes.length === PLANT_SCOPES.length
                    ? 'Full Plant Overview'
                    : `${policy.scopes.length} section${policy.scopes.length === 1 ? '' : 's'}`
                  return (
                    <tr key={policy.id}>
                      <td>
                        <strong>{audienceLabel(policy, groupNames, plantCities)}</strong>
                        <br />
                        <small>{policy.recipientIds.map(userName).join(', ')}</small>
                      </td>
                      <td>
                        <span className="sa-badge">Plant Overview · {accessSummary}</span>
                      </td>
                      <td>{policy.expiresAt ? new Date(policy.expiresAt).toLocaleString() : 'Ongoing'}</td>
                      <td><Tag kind={STATUS_TAG[status]}>{status}</Tag></td>
                      <td>
                        {status === 'active' && (
                          <button
                            type="button"
                            className="linkbtn danger"
                            onClick={() => void actions.revoke(policy).then(() => { policies.reload(); onChanged?.() })}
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
          <p className="note">Nothing has been shared from {plant?.city ?? 'this plant'} yet. Enter a username above to share Plant Overview.</p>
        )}
      </Panel>
    </>
  )
}
