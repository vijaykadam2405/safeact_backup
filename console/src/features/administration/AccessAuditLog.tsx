import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useAudit } from '@/hooks/data'
import { Panel } from '@/components/primitives'
import { userName } from './shareActions'

const csvCell = (value: string) => `"${value.replace(/"/g, '""')}"`

/** Who granted, approved, revoked or viewed shared information, and when. */
export function AccessAuditLog() {
  const { siteId = '' } = useParams()
  const audit = useAudit(siteId)
  const [query, setQuery] = useState('')
  const rows = (audit.data ?? []).filter(entry => !query || `${entry.action} ${entry.reference} ${userName(entry.actorId)}`.toLowerCase().includes(query.toLowerCase()))
  const exportCsv = () => {
    const lines = [['Time', 'Actor', 'Action', 'Reference', 'Scope'], ...rows.map(entry => [entry.at, userName(entry.actorId), entry.action, entry.reference, entry.scope ?? ''])].map(line => line.map(csvCell).join(','))
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }))
    const link = Object.assign(document.createElement('a'), { href: url, download: `access-audit-${siteId}.csv` })
    link.click(); URL.revokeObjectURL(url)
  }
  return <Panel title="Access audit" hint={`${rows.length} entries`}>
    <div className="toolrow"><input type="search" aria-label="Search audit" placeholder="Search actor, action or reference" value={query} onChange={event => setQuery(event.target.value)} /><button type="button" className="btn ghost" disabled={!rows.length} onClick={exportCsv}>Export CSV</button></div>
    {rows.length ? <div className="tblwrap"><table><thead><tr><th>Time</th><th>Who</th><th>Action</th><th>Reference</th></tr></thead><tbody>{rows.map(entry => <tr key={entry.id}><td className="num">{new Date(entry.at).toLocaleString()}</td><td>{userName(entry.actorId)}</td><td>{entry.action}</td><td>{entry.reference}</td></tr>)}</tbody></table></div> : <p className="note">No access events recorded yet. Views of shared analytics appear here.</p>}
  </Panel>
}
