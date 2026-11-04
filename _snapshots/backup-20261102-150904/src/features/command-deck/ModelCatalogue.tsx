import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { INFERENCE_KINDS, RESOLVED_MODULES } from '@/registry'
import { useSession } from '@/auth/SessionProvider'
import { useModelDefinitions, useModelInstances } from '@/hooks/data'
import { Panel, Tag } from '@/components/primitives'
import { EmptyState } from '@/components/KpiTile'

const STATUSES = ['deployed', 'exported', 'trained', 'degraded', 'absent']

/** Every model in the platform, rendered from its definition. */
export function ModelCatalogue() {
  const { siteId = '' } = useParams()
  const { isAdmin } = useSession()
  const definitions = useModelDefinitions()
  const instances = useModelInstances(siteId)
  const [query, setQuery] = useState(''), [moduleId, setModuleId] = useState(''), [status, setStatus] = useState('')
  const enabled = useMemo(() => new Set((instances.data ?? []).filter(item => item.enabled).map(item => item.modelId)), [instances.data])
  const rows = useMemo(() => (definitions.data ?? []).filter(def =>
    (!query || `${def.name} ${def.id} ${def.classes.map(item => item.label).join(' ')}`.toLowerCase().includes(query.toLowerCase()))
    && (!moduleId || def.moduleIds.includes(moduleId)) && (!status || def.status === status)), [definitions.data, query, moduleId, status])

  return <Panel title="Model catalogue" hint={`${rows.length} of ${definitions.data?.length ?? 0} models`}>
    <div className="toolrow">
      <input type="search" aria-label="Search models" placeholder="Search name, id or class" value={query} onChange={event => setQuery(event.target.value)} />
      <select aria-label="Filter by module" value={moduleId} onChange={event => setModuleId(event.target.value)}><option value="">All modules</option>{RESOLVED_MODULES.map(module => <option key={module.id} value={module.id}>{module.name}</option>)}</select>
      <select aria-label="Filter by status" value={status} onChange={event => setStatus(event.target.value)}><option value="">Any status</option>{STATUSES.map(item => <option key={item}>{item}</option>)}</select>
      {isAdmin(siteId) && <Link className="btn" to={`/site/${siteId}/command/new`}>Add model</Link>}
    </div>
    {definitions.loading && <p className="note" role="status">Loading models…</p>}
    {definitions.error && <p className="note warn" role="alert">{definitions.error}</p>}
    {!definitions.loading && !rows.length && <EmptyState title="No models match">Adjust the filters, or add a model.</EmptyState>}
    <div className="modcards">
      {rows.map(def => <Link key={def.id} to={`/site/${siteId}/command/models/${def.id}`} className="modcard">
        <div className="top"><span className="id">{INFERENCE_KINDS[def.kind]?.name ?? def.kind}</span><Tag kind={def.status === 'absent' ? 'unbuilt' : def.status === 'degraded' ? 'degraded' : 'ready'}>{def.status}</Tag></div>
        <h4>{def.name}</h4>
        <p>{def.classes.length ? def.classes.map(item => item.label).join(', ') : 'No classes defined yet'}</p>
        <div className="cnt">v{def.version} · {def.moduleIds.length ? def.moduleIds.join(', ') : 'unassigned'} · {enabled.has(def.id) ? 'enabled at this plant' : 'not enabled here'}</div>
      </Link>)}
    </div>
  </Panel>
}
