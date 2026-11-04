import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { DEMO_ACCOUNTS } from '@/auth/SessionProvider'
import { PLANTS } from '@/registry/fleet'
import { policyStatus, SHARE_SCOPES, type ShareScope, type SharePolicy } from '@/domain/sharing'
import { useCameras, useSharePolicies, useShareGroups } from '@/hooks/data'
import { Panel, Tag } from '@/components/primitives'
import { useShareActions, userName, type PolicyInput } from './shareActions'

const STATUS_TAG: Record<SharePolicy['status'], string> = { active: 'ready', pending: 'partial', revoked: 'unbuilt', expired: 'planned', denied: 'unbuilt' }

export function audienceLabel(policy: SharePolicy, groupNames: Record<string, string>): string {
  if (policy.audience.type === 'plant') return `All users at ${PLANTS.find(plant => plant.id === policy.audience.id)?.city ?? policy.audience.id}`
  if (policy.audience.type === 'group') return `Group: ${groupNames[policy.audience.id] ?? 'removed group'}`
  return userName(policy.audience.id)
}

/** Share plant analytics with a user, a group or a whole plant. Read-only, aggregates only. */
export function SharePolicies() {
  const { siteId = '' } = useParams()
  const policies = useSharePolicies(siteId), groups = useShareGroups(siteId), cameras = useCameras(siteId)
  const actions = useShareActions(siteId)
  const users = DEMO_ACCOUNTS.filter(account => account.role === 'User' && account.homePlantId !== siteId)
  const plants = PLANTS.filter(plant => plant.id !== siteId)
  const [type, setType] = useState<PolicyInput['audience']['type']>('user'), [audienceId, setAudienceId] = useState('')
  const [scopes, setScopes] = useState<ShareScope[]>(['plant.summary', 'detections.stats', 'charts', 'trends'])
  const [cameraIds, setCameraIds] = useState<string[]>([]), [expires, setExpires] = useState(''), [message, setMessage] = useState(''), [error, setError] = useState(false)
  const groupNames = Object.fromEntries((groups.data ?? []).map(group => [group.id, group.name]))
  const options = type === 'user' ? users.map(item => ({ id: item.userId, label: `${item.name} (${PLANTS.find(plant => plant.id === item.homePlantId)?.city})` })) : type === 'plant' ? plants.map(item => ({ id: item.id, label: item.city })) : (groups.data ?? []).map(item => ({ id: item.id, label: `${item.name} (${item.memberIds.length})` }))
  const chosen = options.some(item => item.id === audienceId) ? audienceId : options[0]?.id ?? ''

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!chosen) { setError(true); setMessage('Choose who to share with. Groups must be created first.'); return }
    const problem = await actions.create({ audience: { type, id: chosen }, scopes, cameraIds, expiresAt: expires ? new Date(expires).toISOString() : undefined }, groups.data ?? [])
    setError(Boolean(problem)); setMessage(problem ?? 'Shared. The recipients can open the selected read-only analytics.')
    if (!problem) policies.reload()
  }
  const toggle = <T,>(list: T[], value: T) => list.includes(value) ? list.filter(item => item !== value) : [...list, value]
  const rows = (policies.data ?? []).filter(policy => policy.status !== 'pending').sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  return <>
    <Panel title="Share analytics" hint="recipients never see cameras, streams, credentials or settings">
      <form className="access-form" onSubmit={event => void submit(event)}>
        <label>Share with<select value={type} onChange={event => { setType(event.target.value as typeof type); setAudienceId('') }}><option value="user">One user</option><option value="group">A group</option><option value="plant">Everyone at a plant</option></select></label>
        <label>Recipient<select value={chosen} onChange={event => setAudienceId(event.target.value)}>{options.length ? options.map(item => <option key={item.id} value={item.id}>{item.label}</option>) : <option value="">None available</option>}</select></label>
        <fieldset><legend>What they can see</legend>{SHARE_SCOPES.map(scope => <label className="check-label" key={scope.id}><input type="checkbox" checked={scopes.includes(scope.id)} onChange={() => setScopes(toggle(scopes, scope.id))} />{scope.label}</label>)}</fieldset>
        {scopes.includes('camera.summary') && <fieldset><legend>Cameras included in camera-wise summaries (none selected means all)</legend>{(cameras.data ?? []).map(camera => <label className="check-label inline" key={camera.id}><input type="checkbox" checked={cameraIds.includes(camera.id)} onChange={() => setCameraIds(toggle(cameraIds, camera.id))} />{camera.id} {camera.name}</label>)}</fieldset>}
        <label>Expires (optional)<input type="datetime-local" value={expires} onChange={event => setExpires(event.target.value)} /></label>
        <button className="btn" type="submit">Share</button>
        {message && <p role={error ? 'alert' : 'status'} className={error ? 'field-error' : 'note'}>{message}</p>}
      </form>
    </Panel>
    <Panel title="Active and past shares" hint={`${rows.length} policies`}>
      {rows.length ? <div className="tblwrap"><table><thead><tr><th>Shared with</th><th>Scopes</th><th>Cameras</th><th>Expires</th><th>Status</th><th /></tr></thead><tbody>{rows.map(policy => {
        const status = policyStatus(policy)
        return <tr key={policy.id}><td>{audienceLabel(policy, groupNames)}<br /><small>{policy.recipientIds.map(userName).join(', ')}</small></td><td>{policy.scopes.length} scope{policy.scopes.length === 1 ? '' : 's'}<br /><small>{policy.scopes.join(', ')}</small></td><td>{policy.cameraIds ? policy.cameraIds.join(', ') : 'all'}</td><td>{policy.expiresAt ? new Date(policy.expiresAt).toLocaleString() : 'never'}</td><td><Tag kind={STATUS_TAG[status]}>{status}</Tag></td>
          <td>{status === 'active' && <button type="button" className="linkbtn danger" onClick={() => void actions.revoke(policy).then(policies.reload)}>Revoke</button>}</td></tr>
      })}</tbody></table></div> : <p className="note">Nothing has been shared from this plant yet.</p>}
    </Panel>
  </>
}
