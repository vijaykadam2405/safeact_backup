import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import { useSharePolicies } from '@/hooks/data'
import { PLANT_SCOPES, recipientScopes } from '@/domain/sharing'
import { useConsole } from '@/state/console'
import { useSession } from '@/auth/SessionProvider'
import { EVIDENCE, EVENT_CATEGORIES } from '@/registry/fleet'
import { Panel, Tag } from '@/components/primitives'

const AnalyticsDashboard = lazy(() => import('./AnalyticsDashboard'))

export function PlantOverview() {
  const { plant, siteId, cameras, events } = useConsole()
  const { can, isAdmin, session } = useSession()
  const policies = useSharePolicies(siteId)
  if (!plant) return null
  const admin = isAdmin(siteId), analytics = can(siteId, 'analytics.view')
  const evidence = EVIDENCE.filter(item => item.siteId === siteId)
  const categories = EVENT_CATEGORIES.map(category => ({ ...category, count: evidence.filter(item => item.categoryId === category.id).length })).filter(category => category.count)
  // Recipients with a share see exactly its scopes. A legacy grant with no share record keeps the original summary.
  const shared = admin || !session ? null : recipientScopes(policies.data ?? [], session.userId)
  const scoped = !admin && Boolean(shared?.scopes.length)
  const max = Math.max(1, ...categories.map(category => category.count))
  return <><div className="shead"><div className="ttl"><h1>{plant.city} overview</h1><p>{admin ? 'Operations, monitoring and configuration for this plant.' : 'Insights explicitly shared with your account by this plant’s admin.'}</p></div></div>
    {analytics && !scoped && <><div className="overview-stats">{[['Installed cameras', plant.cameras], ['Cameras armed', plant.camerasArmed], ['Open alarms', plant.openAlarms], ['Critical alarms', plant.criticalAlarms]].map(([label, value]) => <article key={label}><span>{label}</span><strong className="num">{value}</strong></article>)}</div>
    <div className="grid2"><Panel title="Events by category" hint="existing sample evidence"><div className="catbars">{categories.length ? categories.map(category => <div className="catbar" key={category.id}><span className="cb-name">{category.name}</span><span className="cb-track"><i className={category.severity} style={{ width: `${category.count / max * 100}%` }} /></span><span className="num">{category.count}</span></div>) : <p className="empty">No sample events are recorded for this plant.</p>}</div></Panel><Panel title="Plant health" hint="summary fixture"><p><Tag kind={plant.status === 'online' ? 'available' : plant.status === 'degraded' ? 'degraded' : 'unbuilt'}>{plant.status}</Tag></p><dl><div className="kv"><dt>Location</dt><dd>{plant.city}, {plant.state}</dd></div><div className="kv"><dt>Shift</dt><dd>{plant.shift}</dd></div><div className="kv"><dt>Appliance</dt><dd>{plant.appliance}</dd></div><div className="kv"><dt>Reported GPU load</dt><dd>{plant.gpuPct}% · fixture</dd></div></dl></Panel></div></>}
    {analytics && (admin || !policies.loading) && <Suspense fallback={<p className="note" role="status">Loading analytics…</p>}><AnalyticsDashboard siteId={siteId} admin={admin} scopes={scoped ? shared!.scopes : PLANT_SCOPES} cameraIds={scoped ? shared!.cameraIds : undefined} expiresAt={scoped ? shared!.expiresAt : undefined} /></Suspense>}
    <Panel title={admin ? 'Plant workspace' : 'Shared with you'}><div className="workspace-links">{admin && <><Link className="btn" to={`/site/${siteId}/command`}>Command deck</Link><Link className="btn ghost" to={`/site/${siteId}/live`}>Control room</Link><Link className="btn ghost" to={`/site/${siteId}/evidence`}>Evidence room</Link><Link className="btn ghost" to={`/site/${siteId}/access`}>Manage shared access</Link></>}{can(siteId, 'anpr.analytics.view') && <Link className="btn ghost" to={`/site/${siteId}/module/access/dashboard`}>ANPR analytics</Link>}{can(siteId, 'reports.view') && <Link className="btn ghost" to={`/site/${siteId}/module/access/reports`}>ANPR reports</Link>}</div></Panel>
    {admin && <Panel title="Recent plant activity" hint={`${events.length} sample records`}><div className="feed">{events.map(event => <div className="ev" key={event.id}><div><strong>{event.headline}</strong><p>{event.time} · {event.detail}</p></div><Link to={`/site/${siteId}/evidence`}>Evidence</Link></div>)}</div>{cameras.length === 0 && <p className="note">The plant summary is retained. No cameras are registered for this plant. Add one in the Control room.</p>}</Panel>}
  </>
}
