import { Link } from 'react-router-dom'
import { PlantMap } from '@/components/PlantMap'
import { Panel, Tag } from '@/components/primitives'
import { EVENT_CATEGORIES, EVIDENCE } from '@/registry/fleet'
import { useSession } from '@/auth/SessionProvider'
import { useFleetCameraCounts, useModelDefinitions, usePlants } from '@/hooks/data'
import { APPLIANCES, RESOLVED_MODULES } from '@/registry'
import { ArrowRight, Workflow } from 'lucide-react'
import '@/features/administration/access.css'

const STATUS_TAG: Record<string, string> = {
  online: 'available',
  degraded: 'degraded',
  offline: 'unbuilt',
}

function FleetMapLinks() {
  const { data } = useModelDefinitions()
  return <nav className="system-map-links" aria-label="Fleet map branches">
    <Link to="/system-map?inspect=module%3Appe">Detection categories <strong>{RESOLVED_MODULES.length}</strong></Link>
    <Link to="/system-map?inspect=fleet%3Amodels">Model catalogue {data && <strong>{data.length}</strong>}</Link>
    <Link to="/system-map?inspect=fleet%3Areports">Evidence categories <strong>{EVENT_CATEGORIES.length}</strong></Link>
    {APPLIANCES.map(appliance => <Link to={`/system-map?inspect=fleet-edge%3A${appliance.id}`} key={appliance.id}>{appliance.name}</Link>)}
  </nav>
}

/**
 * Level 0. What a head-office user sees on login.
 *
 * No live video here, by design rather than omission: a camera costs 3.81 Mbps
 * and no plant's uplink survives being asked for its wall. Head office gets
 * state, counts and clips that somebody requested. Live viewing belongs to the
 * safety officer on the plant floor, on the plant LAN.
 */
export function FleetOverview() {
  const directory = usePlants()
  const { session, can, isAdmin, storageError } = useSession()
  const authorised = directory.filter(plant => can(plant.id, 'analytics.view'))
  const operatorIds = authorised.filter(plant => can(plant.id, 'operations.manage')).map(plant => plant.id)
  const inventory = useFleetCameraCounts(operatorIds)
  const plants = authorised.map(plant => operatorIds.includes(plant.id) && inventory.data?.[plant.id]
    ? { ...plant, ...inventory.data[plant.id] } : plant)
  const shared = directory.filter(plant => !isAdmin(plant.id) && can(plant.id, 'plant.view'))
  const unshared = session?.role === 'User' ? directory.filter(plant => !isAdmin(plant.id) && !can(plant.id, 'plant.view')) : []
  const canConfigure = directory.some(plant => can(plant.id, 'operations.manage'))
  const evidence = EVIDENCE.filter(event => plants.some(plant => plant.id === event.siteId))
  const totals = plants.reduce(
    (acc, p) => ({
      armed: acc.armed + p.camerasArmed,
      alarms: acc.alarms + p.openAlarms,
      critical: acc.critical + p.criticalAlarms,
      online: acc.online + (p.status === 'online' ? 1 : 0),
    }),
    { armed: 0, alarms: 0, critical: 0, online: 0 },
  )

  const byCategory = EVENT_CATEGORIES.map((c) => ({
    category: c,
    count: evidence.filter((e) => e.categoryId === c.id).length,
  }))
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count)
  const maxCat = Math.max(...byCategory.map((r) => r.count), 1)

  const ranked = [...plants].sort(
    (a, b) => b.criticalAlarms - a.criticalAlarms || b.openAlarms - a.openAlarms,
  )

  return (
    <>
      {storageError && <p className="note warn" role="alert">{storageError}</p>}
      {shared.length > 0 && <Panel title="Shared with me" hint="Read-only Plant Overview"><div className="shared-plants">{shared.map(plant => <Link key={plant.id} to={`/site/${plant.id}`}>{plant.city} · Plant overview (Read-only)</Link>)}</div></Panel>}
      {unshared.length > 0 && <Panel title="Other plants" hint="Request read-only Plant Overview access"><div className="sa-other-plants">{unshared.map(plant => <Link className="sa-other-plant-card" key={plant.id} to={`/site/${plant.id}`}><div><strong>{plant.city}</strong><small>{plant.state}</small></div><span>Request <ArrowRight size={13} aria-hidden="true" /></span></Link>)}</div></Panel>}
      {!plants.length && <p className="note">No other plant Overviews have been shared with this account yet. Select any plant above to request read-only Plant Overview access from its administrator.</p>}
      <div className="fleet-grid">
        <div className="fleet-main">
          <div className="fleet-strip" role="group" aria-label="Fleet analytics summary">
            <div className="fs-item"><span className="fs-n num">{plants.length}</span><span className="fs-l">plants</span></div>
            <div className="fs-item"><span className="fs-n num">{totals.online}</span><span className="fs-l">online</span></div>
            <div className="fs-item"><span className="fs-n num">{totals.armed}</span><span className="fs-l">cameras armed</span></div>
            <div className="fs-item"><span className="fs-n num crit">{totals.critical}</span><span className="fs-l">critical open</span></div>
            <div className="fs-item"><span className="fs-n num warn">{totals.alarms}</span><span className="fs-l">alarms, 24 h</span></div>
          </div>

          <Panel title="System map">
            <Link className="system-map-launch" to="/system-map"><span aria-hidden="true"><Workflow size={19} /></span><span><b>Open system map</b><small>Follow the workflow from plants and cameras to models and evidence.</small></span><ArrowRight size={16} aria-hidden="true" /></Link>
            {canConfigure && <FleetMapLinks />}
          </Panel>
          <Panel title="Where the plants are" hint="Select a plant to open its dashboard">
            <PlantMap plants={plants} />
          </Panel>
        </div>

        <div className="fleet-side">
          <Panel title="Needs attention first" hint="ranked by open criticals">
            <div className="plantlist">
              {ranked.map((p) => (
                <Link key={p.id} to={`/site/${p.id}`} className="plantrow">
                  <span className={`prs ${p.status}`} />
                  <span className="pr-main">
                    <span className="pr-name">{p.name}</span>
                    <span className="pr-sub">
                      {p.city} · {p.camerasArmed}/{p.cameras} cameras · {p.appliance}
                    </span>
                  </span>
                  <span className="pr-right">
                    {p.criticalAlarms > 0 ? (
                      <span className="pr-crit num">{p.criticalAlarms}</span>
                    ) : null}
                    <Tag kind={STATUS_TAG[p.status]}>{p.status}</Tag>
                  </span>
                </Link>
              ))}
            </div>
          </Panel>

          <Panel title="Events by category" hint="sample evidence, authorised plants">
            <div className="catbars">
              {byCategory.map(({ category, count }) => (
                <Link key={category.id} to={plants.length === 1 && isAdmin(plants[0].id) ? `/site/${plants[0].id}/evidence?category=${category.id}` : `/site/${plants.find(plant => evidence.some(event => event.siteId === plant.id && event.categoryId === category.id))?.id ?? plants[0]?.id}`} className="catbar">
                  <span className="cb-name">{category.name}</span>
                  <span className="cb-track">
                    <i className={category.severity} style={{ width: `${(count / maxCat) * 100}%` }} />
                  </span>
                  <span className="cb-n num">{count}</span>
                </Link>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </>
  )
}
