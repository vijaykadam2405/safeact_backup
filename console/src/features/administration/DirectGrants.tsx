import { useState, type FormEvent } from 'react'
import { DEMO_ACCOUNTS, useSession } from '@/auth/SessionProvider'
import type { SharedPermission } from '@/auth/types'
import { useConsole } from '@/state/console'
import { Panel } from '@/components/primitives'
import { InfoTooltip } from '@/components/InfoTooltip'

const OPTIONS: { permission: SharedPermission; label: string }[] = [
  { permission: 'analytics.view', label: 'Plant dashboard analytics' },
  { permission: 'anpr.analytics.view', label: 'Access & ANPR analytics' },
  { permission: 'reports.view', label: 'Access & ANPR reports' },
]
export function DirectGrants() {
  const { siteId, plant } = useConsole()
  const { grants, activity, grantAccess, revokeAccess } = useSession()
  const recipients = DEMO_ACCOUNTS.filter(account => account.role === 'User' && account.homePlantId !== siteId)
  const [recipient, setRecipient] = useState(recipients[0]?.userId ?? '')
  const [permissions, setPermissions] = useState<SharedPermission[]>(['analytics.view'])
  const [expires, setExpires] = useState(''), [message, setMessage] = useState('')
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const date = expires ? Date.parse(expires) : null
    if (date !== null && (!Number.isFinite(date) || date <= Date.now())) { setMessage('Choose a future expiry date.'); return }
    const success = grantAccess(siteId, recipient, permissions, date === null ? undefined : new Date(date).toISOString())
    setMessage(success ? 'Shared access granted. The recipient can open the selected read-only pages.' : 'Select a recipient and at least one page to share.')
  }
  const records = grants.filter(grant => grant.sourcePlantId === siteId)
  return <><div className="shead"><div className="ttl title-with-info"><h1>Shared plant access</h1><InfoTooltip title="Shared plant access" description={`${plant?.city ?? 'Plant'} · Grant and revoke read-only analytics and reports for another plant’s accounts.`} /></div></div>
    <Panel title="Grant access"><form className="access-form" onSubmit={submit}><label>Recipient account<select value={recipient} onChange={event => setRecipient(event.target.value)}>{recipients.map(account => <option key={account.userId} value={account.userId}>{account.name}</option>)}</select></label><fieldset><legend>Pages to share</legend>{OPTIONS.map(option => <label className="check-label" key={option.permission}><input type="checkbox" checked={permissions.includes(option.permission)} onChange={event => setPermissions(previous => event.target.checked ? [...previous, option.permission] : previous.filter(value => value !== option.permission))} />{option.label}</label>)}</fieldset><label>Expiry (optional, local time)<input type="datetime-local" value={expires} onChange={event => setExpires(event.target.value)} /></label><p className="note">The recipient’s role at their own plant does not give them administrative access here. Shared pages are read-only.</p><button className="btn" disabled={!permissions.length || !recipient}>Grant shared access</button>{message && <p role="status">{message}</p>}</form></Panel>
    <Panel title="Access grants" hint="including revoked and expired grants"><div className="tblwrap"><table><thead><tr><th>Recipient</th><th>Pages</th><th>Expiry</th><th>Status</th><th>Action</th></tr></thead><tbody>{records.map(grant => { const status = grant.revokedAt ? 'Revoked' : grant.expiresAt && Date.parse(grant.expiresAt) <= Date.now() ? 'Expired' : 'Active'; return <tr key={grant.id}><td>{DEMO_ACCOUNTS.find(account => account.userId === grant.recipientId)?.name ?? grant.recipientId}</td><td>{grant.permissions.map(permission => OPTIONS.find(option => option.permission === permission)?.label).join(', ')}</td><td>{grant.expiresAt ? new Date(grant.expiresAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST' : 'Ongoing'}</td><td>{status}</td><td>{status === 'Active' && <button type="button" className="btn ghost" onClick={() => { revokeAccess(grant.id); setMessage('Access revoked.') }}>Revoke</button>}</td></tr> })}</tbody></table>{!records.length && <p className="empty">No access has been shared from this plant.</p>}</div></Panel>
    <Panel title="Access activity"><div className="feed">{activity.filter(item => item.siteId === siteId).map(item => <div className="ev" key={item.id}><div><strong>{item.action}</strong><p>{item.reference} · {item.actorId} · {new Date(item.at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</p></div></div>)}</div></Panel>
  </>
}
