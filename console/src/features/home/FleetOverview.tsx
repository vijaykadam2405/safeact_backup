import { Link } from 'react-router-dom'
import { PlantMap } from '@/components/PlantMap'
import { Panel, Tag } from '@/components/primitives'
import { EVENT_CATEGORIES, EVIDENCE, PLANTS } from '@/registry/fleet'
import { useSession } from '@/auth/SessionProvider'

const STATUS_TAG: Record<string, string> = {
  online: 'available',
  degraded: 'degraded',
  offline: 'unbuilt',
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
  const { can, isAdmin, storageError } = useSession()
  const plants = PLANTS.filter(plant => can(plant.id, 'analytics.view'))
  const shared = PLANTS.filter(plant => !isAdmin(plant.id) && can(plant.id, 'plant.view'))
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
      {shared.length > 0 && <Panel title="Shared with me"><div className="shared-plants">{shared.map(plant => <Link key={plant.id} to={`/site/${plant.id}`}>{plant.city} · Shared insights</Link>)}</div></Panel>}
      {!plants.length && <p className="note">No plant analytics have been shared with this account. Shared reports, when granted, remain available above. Ask the source plant’s admin to grant access.</p>}
      <div className="fleet-grid">
        <div className="fleet-main">
          <div className="fleet-strip" role="group" aria-label="Fleet analytics summary">
            <div className="fs-item"><span className="fs-n num">{plants.length}</span><span className="fs-l">plants</span></div>
            <div className="fs-item"><span className="fs-n num">{totals.online}</span><span className="fs-l">online</span></div>
            <div className="fs-item"><span className="fs-n num">{totals.armed}</span><span className="fs-l">cameras armed</span></div>
            <div className="fs-item"><span className="fs-n num crit">{totals.critical}</span><span className="fs-l">critical open</span></div>
            <div className="fs-item"><span className="fs-n num warn">{totals.alarms}</span><span className="fs-l">alarms, 24 h</span></div>
          </div>

          <Panel title="Where the plants are" hint="click a plant to open it">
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
                    <span className="pr-name">{p.city}</span>
                    <span className="pr-sub">
                      {p.camerasArmed}/{p.cameras} cameras · {p.appliance}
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
