import { notify, reportFailure } from '@/lib/notifications'
import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { DEMO_ACCOUNTS } from '@/auth/SessionProvider'
import { loadExternalUsers } from '@/auth/externalUsers'
import { services } from '@/services'
import { usePlants, useShareGroups } from '@/hooks/data'
import { Panel } from '@/components/primitives'
import { resolveOrRegisterUsername, userName } from './shareActions'

/** Named sets of external users so Plant Overview can be shared together. */
export function ShareGroups() {
  const { siteId = '' } = useParams()
  const plants = usePlants()
  const groups = useShareGroups(siteId)
  const knownUsers = [...DEMO_ACCOUNTS, ...loadExternalUsers()].filter(account => account.role === 'User' && account.homePlantId !== siteId)
  const plantCities = Object.fromEntries(plants.map(plant => [plant.id, plant.city]))
  const [name, setName] = useState('')
  const [members, setMembers] = useState<string[]>([])
  const [newUsername, setNewUsername] = useState('')
  const [error, setError] = useState('')

  const addCustomMember = () => {
    const resolved = resolveOrRegisterUsername(newUsername, siteId)
    if (!resolved) {
      setError('Enter a valid external username (cannot be admin).')
      return
    }
    setMembers(prev => (prev.includes(resolved.userId) ? prev : [...prev, resolved.userId]))
    setNewUsername('')
    setError('')
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) return setError('Give the group a name.')
    if ((groups.data ?? []).some(group => group.name.toLowerCase() === name.trim().toLowerCase())) {
      return setError('A group with this name already exists.')
    }
    if (!members.length) return setError('Add at least one user to this group.')
    try {
      await services.sharing.saveGroup({ id: crypto.randomUUID(), siteId, name: name.trim(), memberIds: members })
    } catch (reason) {
      reportFailure(reason)
      return
    }
    notify('success', `Group ${name.trim()} created.`)
    setName('')
    setMembers([])
    setError('')
    groups.reload()
  }

  const allSelectable = Array.from(
    new Map([
      ...knownUsers.map(u => [u.userId, u] as const),
      ...members.filter(id => !knownUsers.some(u => u.userId === id)).map(id => [id, { userId: id, name: userName(id), role: 'User' as const, homePlantId: 'external' }] as const),
    ]).values(),
  )

  return (
    <>
      <Panel title="New external user group" hint="Group external usernames for 1-click sharing">
        <form className="sa-form" onSubmit={event => void submit(event)}>
          <label className="sa-field">
            <span className="sa-label">Group name</span>
            <input
              type="text"
              placeholder="e.g. Regional Plant Leads"
              value={name}
              onChange={event => setName(event.target.value)}
            />
          </label>
          <div className="sa-field">
            <span className="sa-label">Add username to group</span>
            <div className="sa-actions-row">
              <input
                type="text"
                placeholder="Type any username (e.g. rahul)"
                value={newUsername}
                onChange={event => setNewUsername(event.target.value)}
              />
              <button type="button" className="btn ghost" onClick={addCustomMember}>
                Add user
              </button>
            </div>
          </div>
          <div className="sa-field">
            <span className="sa-label">Selected &amp; existing members</span>
            <div className="sa-chips">
              {allSelectable.map(account => (
                <label className="sa-chip-toggle" key={account.userId}>
                  <input
                    type="checkbox"
                    checked={members.includes(account.userId)}
                    onChange={() =>
                      setMembers(
                        members.includes(account.userId)
                          ? members.filter(id => id !== account.userId)
                          : [...members, account.userId],
                      )
                    }
                  />
                  {account.name} ({plantCities[account.homePlantId] ?? 'External'})
                </label>
              ))}
            </div>
          </div>
          {error && <p role="alert" className="field-error">{error}</p>}
          <div className="sa-actions-row">
            <button className="btn" type="submit">Create group</button>
          </div>
        </form>
      </Panel>

      <Panel title="Groups" hint={`${groups.data?.length ?? 0} groups`}>
        {(groups.data ?? []).length ? (
          <div className="tblwrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Members</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {groups.data!.map(group => (
                  <tr key={group.id}>
                    <td><strong>{group.name}</strong></td>
                    <td>{group.memberIds.map(userName).join(', ')}</td>
                    <td>
                      <button
                        type="button"
                        className="linkbtn danger"
                        onClick={async () => {
                          if (!window.confirm(`Delete the sharing group "${group.name}"?`)) return
                          try {
                            await services.sharing.deleteGroup(siteId, group.id)
                            groups.reload()
                            notify('success', 'Sharing group deleted.')
                          } catch (reason) { reportFailure(reason) }
                        }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="note">No external user groups created yet.</p>
        )}
      </Panel>
    </>
  )
}
