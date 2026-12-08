import { realWorkspace } from '@/auth/workspace'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { InfoTooltip } from '@/components/InfoTooltip'
import { PlantMap } from '@/components/PlantMap'
import { Panel, Tag } from '@/components/primitives'
import { notify } from '@/lib/notifications'
import { EVENT_CATEGORIES, EVIDENCE, type PlantSummary } from '@/registry/fleet'
import { useSession } from '@/auth/SessionProvider'
import { useFleetCameraCounts, usePlants } from '@/hooks/data'
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Camera,
  CheckCircle2,
  ChevronRight,
  Plus,
  ShieldAlert,
  Workflow,
  X,
} from 'lucide-react'
import { WorkflowAdd } from './WorkflowAdd'
import '@/features/administration/access.css'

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
  const directory = usePlants()
  const { session, can, isAdmin, storageError } = useSession()
  const [addPlantOpen, setAddPlantOpen] = useState(false)
  const [recentPlant, setRecentPlant] = useState<PlantSummary | null>(null)

  const canAddPlant = session?.role === 'Admin' && session.authSource !== 'api'
  const authorised = directory.filter(plant => can(plant.id, 'analytics.view'))
  const operatorIds = authorised.filter(plant => can(plant.id, 'operations.manage')).map(plant => plant.id)
  const inventory = useFleetCameraCounts(operatorIds)
  const plants = authorised.map(plant =>
    operatorIds.includes(plant.id) && inventory.data?.[plant.id]
      ? { ...plant, ...inventory.data[plant.id] }
      : plant,
  )
  const shared = directory.filter(plant => !isAdmin(plant.id) && can(plant.id, 'plant.view'))
  const unshared =
    session?.role === 'User' ? directory.filter(plant => !isAdmin(plant.id) && !can(plant.id, 'plant.view')) : []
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

  const byCategory = EVENT_CATEGORIES.map(c => ({
    category: c,
    count: evidence.filter(e => e.categoryId === c.id).length,
  }))
    .filter(r => r.count > 0)
    .sort((a, b) => b.count - a.count)
  const maxCat = Math.max(...byCategory.map(r => r.count), 1)

  const ranked = [...plants].sort(
    (a, b) => b.criticalAlarms - a.criticalAlarms || b.openAlarms - a.openAlarms,
  )

  return (
    <section className="fl-page" aria-labelledby="fleet-overview-heading">
      <header className="fl-hero">
        <div className="fl-hero-copy">
          <div className="title-with-info">
            <h1 id="fleet-overview-heading">Fleet Overview</h1>
            <InfoTooltip
              title="Fleet Overview"
              description="Multi-site operations summary showing plant readiness, armed cameras, escalated safety alerts, and evidence activity across all authorised facilities."
            />
          </div>
          <p className="fl-subtitle">
            Monitor plant uplink readiness, armed detection capacity, and open safety alerts across your network.
          </p>
        </div>

        <div className="fl-hero-actions">
          <Link className="btn ghost fl-hero-btn" to="/system-map">
            <Workflow size={15} aria-hidden="true" />
            <span>System map</span>
          </Link>
          {canAddPlant && (
            <button
              type="button"
              className="btn fl-hero-btn fl-add-plant-btn"
              onClick={() => setAddPlantOpen(true)}
            >
              <Plus size={15} aria-hidden="true" />
              <span>Add plant</span>
            </button>
          )}
        </div>
      </header>

      {storageError && <p className="note warn" role="alert">{storageError}</p>}

      {recentPlant && (
        <div className="fl-added-banner" role="status">
          <div className="fl-added-banner-main">
            <CheckCircle2 size={16} aria-hidden="true" />
            <span>
              <strong>{recentPlant.name}</strong> ({recentPlant.city}, {recentPlant.state}) added to the plant directory.
            </span>
          </div>
          <div className="fl-added-banner-actions">
            <Link className="linkbtn" to={`/site/${recentPlant.id}`}>
              Open plant workspace <ArrowRight size={13} aria-hidden="true" />
            </Link>
            <button
              type="button"
              className="fl-dismiss-btn"
              aria-label="Dismiss notification"
              onClick={() => setRecentPlant(null)}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {shared.length > 0 && (
        <Panel title="Shared with me" hint="Read-only Plant Overview">
          <div className="shared-plants">
            {shared.map(plant => (
              <Link key={plant.id} to={`/site/${plant.id}`}>
                {plant.city} · Plant overview (Read-only)
              </Link>
            ))}
          </div>
        </Panel>
      )}
      {unshared.length > 0 && (
        <Panel title="Other plants" hint="Request read-only Plant Overview access">
          <div className="sa-other-plants">
            {unshared.map(plant => (
              <Link className="sa-other-plant-card" key={plant.id} to={`/site/${plant.id}`}>
                <div>
                  <strong>{plant.city}</strong>
                  <small>{plant.state}</small>
                </div>
                <span>Request <ArrowRight size={13} aria-hidden="true" /></span>
              </Link>
            ))}
          </div>
        </Panel>
      )}
      {!plants.length && (
        <p className="note">
          {session?.authSource === 'api' ? 'No plants have been assigned to this account by the server.' : realWorkspace && canAddPlant ? 'Your fleet has no plants yet. Add your first plant to begin configuration.' : 'No other plant Overviews have been shared with this account yet. Select any plant above to request read-only Plant Overview access from its administrator.'}
        </p>
      )}

      <div className="fl-kpis" role="group" aria-label="Fleet analytics summary">
        <article className="kpi fl-kpi-card">
          <div className="fl-kpi-head">
            <span className="kpi-k">Plants</span>
            <span className="fl-kpi-icon tone-accent" aria-hidden="true"><Building2 size={15} /></span>
          </div>
          <strong className="kpi-v num">{plants.length}</strong>
          <span className="kpi-h">{plants.length === 1 ? 'authorised site' : 'authorised sites'}</span>
        </article>

        <article className="kpi good fl-kpi-card">
          <div className="fl-kpi-head">
            <span className="kpi-k">Online</span>
            <span className="fl-kpi-icon tone-ok" aria-hidden="true"><CheckCircle2 size={15} /></span>
          </div>
          <strong className="kpi-v num">{totals.online}</strong>
          <span className="kpi-h">{plants.length ? `of ${plants.length} reporting live` : 'no active uplinks'}</span>
        </article>

        <article className="kpi fl-kpi-card">
          <div className="fl-kpi-head">
            <span className="kpi-k">Cameras Armed</span>
            <span className="fl-kpi-icon tone-accent" aria-hidden="true"><Camera size={15} /></span>
          </div>
          <strong className="kpi-v num">{totals.armed}</strong>
          <span className="kpi-h">running active pipelines</span>
        </article>

        <article className={`kpi fl-kpi-card ${totals.critical > 0 ? 'bad' : ''}`}>
          <div className="fl-kpi-head">
            <span className="kpi-k">Critical Open</span>
            <span className="fl-kpi-icon tone-crit" aria-hidden="true"><ShieldAlert size={15} /></span>
          </div>
          <strong className="kpi-v num">{totals.critical}</strong>
          <span className="kpi-h">{totals.critical > 0 ? 'requires attention' : 'no critical alarms'}</span>
        </article>

        <article className={`kpi fl-kpi-card ${totals.alarms > 0 ? 'warn' : ''}`}>
          <div className="fl-kpi-head">
            <span className="kpi-k">Alarms (24 h)</span>
            <span className="fl-kpi-icon tone-warn" aria-hidden="true"><AlertTriangle size={15} /></span>
          </div>
          <strong className="kpi-v num">{totals.alarms}</strong>
          <span className="kpi-h">past 24 hours across fleet</span>
        </article>
      </div>

      <div className="fleet-grid">
        <div className="fleet-main">
          <Panel title="Where the plants are" hint="Select a plant pin to inspect or open its dashboard">
            <PlantMap plants={plants} />
          </Panel>
        </div>

        <div className="fleet-side">
          <Panel title="Needs attention first" hint="ranked by open criticals">
            <div className="plantlist">
              {ranked.map(p => (
                <Link key={p.id} to={`/site/${p.id}`} className="plantrow">
                  <span className={`prs ${p.status}`} />
                  <span className="pr-main">
                    <span className="pr-name">{p.name}</span>
                    <span className="pr-sub">
                      {p.city} · {p.camerasArmed}/{p.cameras} cameras · {p.appliance}
                    </span>
                  </span>
                  <span className="pr-right">
                    {p.criticalAlarms > 0 ? <span className="pr-crit num">{p.criticalAlarms}</span> : null}
                    <Tag kind={STATUS_TAG[p.status]}>{p.status}</Tag>
                    <ChevronRight size={14} className="pr-chev" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          </Panel>

          <Panel title="Events by category" hint="sample evidence, authorised plants">
            <div className="catbars">
              {byCategory.map(({ category, count }) => (
                <Link
                  key={category.id}
                  to={
                    plants.length === 1 && isAdmin(plants[0].id)
                      ? `/site/${plants[0].id}/evidence?category=${category.id}`
                      : `/site/${plants.find(plant => evidence.some(event => event.siteId === plant.id && event.categoryId === category.id))?.id ?? plants[0]?.id}`
                  }
                  className="catbar"
                >
                  <span className="cb-label">
                    <i className={`cb-dot ${category.severity}`} aria-hidden="true" />
                    <span className="cb-name">{category.name}</span>
                  </span>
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

      {canAddPlant && addPlantOpen && (
        <WorkflowAdd
          target={{ label: 'Create a plant workspace and register its coordinates', actions: ['plant'] }}
          onClose={() => setAddPlantOpen(false)}
          onPlant={plant => {
            setAddPlantOpen(false)
            setRecentPlant(plant)
            notify('success', `${plant.name} (${plant.city}) added to the plant directory.`)
          }}
          onModel={() => setAddPlantOpen(false)}
          onCart={() => setAddPlantOpen(false)}
        />
      )}
    </section>
  )
}
