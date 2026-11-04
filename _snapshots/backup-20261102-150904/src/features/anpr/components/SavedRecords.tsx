import { Panel } from '@/components/primitives'
import { useAnpr } from '../state/AnprProvider'

// Keep records created in the earlier renderer accessible during migration.
export function SavedRecords({ page }: { page: string }) {
  const { legacy, state } = useAnpr()
  const key = page === 'dashboard' ? 'transactions' : page.split('/')[0]
  const records = (Array.isArray(legacy[key]) ? legacy[key] : []).filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === 'object')
  const current = key === 'transactions' ? state.collections.transactions ?? [] : []
  const rows = [...current, ...records] as Record<string, unknown>[]
  if (!rows.length) return null
  return <Panel title={key === 'transactions' ? 'Saved gate transactions' : 'Previously saved records'} hint="records retained from your frontend workspace"><div className="tblwrap"><table><thead><tr><th>Reference</th><th>Name / Action</th><th>Details</th><th>Status</th></tr></thead><tbody>{rows.map((row, index) => <tr key={String(row.id ?? index)}><td>{String(row.id ?? '')}</td><td>{String(row.name ?? row.action ?? row.plant ?? '')}</td><td>{String(row.detail ?? row.reference ?? (row.analytics || row.reports ? 'Shared preview grant' : ''))}</td><td>{String(row.role ?? row.status ?? '')}</td></tr>)}</tbody></table></div></Panel>
}
