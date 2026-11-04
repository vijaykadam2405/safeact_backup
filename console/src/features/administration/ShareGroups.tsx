import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { DEMO_ACCOUNTS } from '@/auth/SessionProvider'
import { PLANTS } from '@/registry/fleet'
import { services } from '@/services'
import { useShareGroups } from '@/hooks/data'
import { Panel } from '@/components/primitives'
import { userName } from './shareActions'

/** Named sets of users from other plants, so a share can target them together. */
export function ShareGroups() {
  const { siteId = '' } = useParams()
  const groups = useShareGroups(siteId)
  const users = DEMO_ACCOUNTS.filter(account => account.role === 'User' && account.homePlantId !== siteId)
  const [name, setName] = useState(''), [members, setMembers] = useState<string[]>([]), [error, setError] = useState('')
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) return setError('Give the group a name.')
    if ((groups.data ?? []).some(group => group.name.toLowerCase() === name.trim().toLowerCase())) return setError('A group with this name already exists.')
    if (!members.length) return setError('Choose at least one member.')
    await services.sharing.saveGroup({ id: crypto.randomUUID(), siteId, name: name.trim(), memberIds: members })
    setName(''); setMembers([]); setError(''); groups.reload()
  }
  return <>
    <Panel title="New group"><form className="access-form" onSubmit={event => void submit(event)}>
      <label>Group name<input value={name} onChange={event => setName(event.target.value)} /></label>
      <fieldset><legend>Members</legend>{users.map(account => <label className="check-label" key={account.userId}><input type="checkbox" checked={members.includes(account.userId)} onChange={() => setMembers(members.includes(account.userId) ? members.filter(id => id !== account.userId) : [...members, account.userId])} />{account.name} ({PLANTS.find(plant => plant.id === account.homePlantId)?.city})</label>)}</fieldset>
      {error && <p role="alert" className="field-error">{error}</p>}
      <button className="btn" type="submit">Create group</button>
    </form></Panel>
    <Panel title="Groups" hint={`${groups.data?.length ?? 0} groups`}>
      {(groups.data ?? []).length ? <div className="tblwrap"><table><thead><tr><th>Name</th><th>Members</th><th /></tr></thead><tbody>{groups.data!.map(group => <tr key={group.id}><td>{group.name}</td><td>{group.memberIds.map(userName).join(', ')}</td><td><button type="button" className="linkbtn danger" onClick={() => void services.sharing.deleteGroup(siteId, group.id).then(groups.reload)}>Delete</button></td></tr>)}</tbody></table></div> : <p className="note">No groups yet. Existing shares keep working if a group is deleted.</p>}
    </Panel>
  </>
}
