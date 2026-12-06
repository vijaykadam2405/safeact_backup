import { Panel } from '@/components/primitives'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useAnpr } from '../state/AnprProvider'
import { anprPath } from '../navigation'

// Keep records created in the earlier renderer accessible during migration.
export function SavedRecords({ page }: { page: string }) {
  const { legacy, state } = useAnpr()
  const { siteId = '' } = useParams()
  const { state: locationState } = useLocation()
  const key = page === 'dashboard' ? 'transactions' : page.split('/')[0]
  const records = (Array.isArray(legacy[key]) ? legacy[key] : []).filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === 'object')
  const current = key === 'transactions' ? state.collections.transactions ?? [] : []
  const rows = [...current, ...records] as Record<string, unknown>[]
  if (!rows.length) return null
  return <Panel title={key === 'transactions' ? 'Saved gate transactions' : 'Previously saved records'} hint="records retained from your frontend workspace">
    <div className="tblwrap"><table>
      <thead><tr><th>Reference</th><th>Name / Action</th><th>Details</th><th>Status</th></tr></thead>
      <tbody>{rows.map((row, index) => {
        const id = String(row.id ?? '')
        return <tr key={`${id}-${index}`}>
          <td>{index < current.length && id ? <Link state={locationState} to={anprPath(siteId, `/transaction/${encodeURIComponent(id)}`)}>{id}</Link> : id}</td>
          <td>{String(row.name ?? row.action ?? row.plant ?? '')}</td>
          <td>{String(row.detail ?? row.reference ?? (row.analytics || row.reports ? 'Shared preview grant' : ''))}</td>
          <td>{String(row.role ?? row.status ?? '')}</td>
        </tr>
      })}</tbody>
    </table></div>
  </Panel>
}
