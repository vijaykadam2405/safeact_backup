import { lazy, Suspense, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useSharePolicies } from '@/hooks/data'
import { PLANT_SCOPES, recipientScopes } from '@/domain/sharing'
import { useConsole } from '@/state/console'
import { useSession } from '@/auth/SessionProvider'
import { EVIDENCE, EVENT_CATEGORIES } from '@/registry/fleet'
import { APPLIANCES } from '@/registry'
import { Panel, Tag } from '@/components/primitives'
import { CATEGORY_COLORS } from './widgets'

const AnalyticsDashboard = lazy(() => import('./AnalyticsDashboard'))

const RATES = [1, 2, 5]

type SeverityFilter = 'all' | 'active' | 'critical' | 'warning' | 'info'

export function PlantOverview() {
  const { plant, siteId, cameras, events, appliance, setApplianceId, liveFps, setLiveFps, load } = useConsole()
  const { can, isAdmin, session } = useSession()
  const policies = useSharePolicies(siteId)
  const [filter, setFilter] = useState<SeverityFilter>('all')
  const [appliedNotice, setAppliedNotice] = useState(false)

  if (!plant) return null
  const admin = isAdmin(siteId), analytics = can(siteId, 'analytics.view')
  const evidence = useMemo(() => EVIDENCE.filter(item => item.siteId === siteId), [siteId])

  // Complete analysis for all 12 categories
  const allCategories = useMemo(() => {
    return EVENT_CATEGORIES.map(category => {
      const matching = evidence.filter(item => item.categoryId === category.id)
      return {
        ...category,
        count: matching.length,
        color: CATEGORY_COLORS[category.id] ?? '#2563eb',
      }
    }).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
  }, [evidence])

  const totalEvents = evidence.length
  const criticalCount = evidence.filter(item => item.severity === 'critical').length
  const warningCount = evidence.filter(item => item.severity === 'warning').length
  const infoCount = evidence.filter(item => item.severity === 'info').length
  const activeCount = allCategories.filter(c => c.count > 0).length
  const maxCount = Math.max(1, ...allCategories.map(c => c.count))

  const filteredCategories = useMemo(() => {
    return allCategories.filter(category => {
      if (filter === 'active') return category.count > 0
      if (filter === 'critical') return category.severity === 'critical'
      if (filter === 'warning') return category.severity === 'warning'
      if (filter === 'info') return category.severity === 'info'
      return true
    })
  }, [allCategories, filter])

  const handleApply = () => {
    setAppliedNotice(true)
    setTimeout(() => setAppliedNotice(false), 3000)
  }

  const handleExport = () => {
    const manifest = {
      plant: plant?.city,
      siteId,
      appliance: {
        id: appliance.id,
        name: appliance.name,
        host: appliance.host,
        shardAbove: appliance.shardAbove,
        linkMbps: appliance.linkMbps,
      },
      liveFps,
      budget: {
        inferencePct: load.gpuPct,
        ingestMbps: load.ingestMbps,
        armedCamerasCount: load.armedCameras.length,
        headroomCameras: load.headroomCameras,
        bitratePerCameraMbps: 3.81,
      },
      cameras: cameras.map(c => ({
        id: c.id,
        name: c.name,
        zone: c.zone,
        ingestMbps: c.ingestMbps,
        mmPerPx: c.mmPerPx,
      })),
      exportedAt: new Date().toISOString(),
    }
    const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${siteId}-camera-manifest.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  // Recipients with a share see exactly its scopes. A legacy grant with no share record keeps the original summary.
  const shared = admin || !session ? null : recipientScopes(policies.data ?? [], session.userId)
  const scoped = !admin && Boolean(shared?.scopes.length)

  return (
    <>
      {/* Plant Header */}
      <div className="shead" style={{ marginBottom: '16px' }}>
        <div className="ttl">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
            <h1 style={{ margin: 0, fontSize: '22px', fontWeight: 700, fontFamily: 'var(--font-display)' }}>
              {plant.city} Plant Overview
            </h1>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '2px 8px',
                borderRadius: '999px',
                fontSize: '11px',
                fontWeight: 600,
                background: plant.status === 'online' ? 'var(--ok-wash)' : 'var(--warn-wash)',
                color: plant.status === 'online' ? 'var(--ok)' : 'var(--warn)',
                border: `1px solid ${plant.status === 'online' ? 'var(--ok)' : 'var(--warn)'}`,
              }}
            >
              <span
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  background: plant.status === 'online' ? 'var(--ok)' : 'var(--warn)',
                }}
              />
              {plant.status.toUpperCase()}
            </span>
            <span style={{ fontSize: '11px', color: 'var(--ink-3)', fontWeight: 500 }}>
              {plant.state} · Shift {plant.shift} · {plant.appliance}
            </span>
          </div>
          <p style={{ margin: 0, fontSize: '12px', color: 'var(--ink-2)' }}>
            {admin
              ? 'Multi-camera computer vision telemetry, edge appliance health and category-wise incident analysis.'
              : 'Insights explicitly shared with your account by this plant’s administrator.'}
          </p>
        </div>
      </div>

      {/* Requirement 1: Smaller, Sleeker Stat Boxes */}
      {analytics && !scoped && (
        <>
          <div className="overview-stats">
            <article className="overview-card">
              <span>Installed Cameras</span>
              <strong className="num">{plant.cameras}</strong>
              <div className="sub">CCTV streams</div>
            </article>

            <article className="overview-card">
              <span>Cameras Armed</span>
              <strong className="num">{plant.camerasArmed}</strong>
              <div className="sub">Live AI inference</div>
            </article>

            <article className={`overview-card ${plant.openAlarms > 0 ? 'tone-warn' : 'tone-ok'}`}>
              <span>Open Alarms</span>
              <strong className="num">{plant.openAlarms}</strong>
              <div className="sub">{plant.openAlarms > 0 ? 'Active unresolved' : 'All clear'}</div>
            </article>

            <article className={`overview-card ${plant.criticalAlarms > 0 ? 'tone-crit' : 'tone-ok'}`}>
              <span>Critical Alarms</span>
              <strong className="num">{plant.criticalAlarms}</strong>
              <div className="sub">{plant.criticalAlarms > 0 ? 'Immediate review' : 'No escalations'}</div>
            </article>
          </div>

          {/* Grid 2: Events by Category Analysis & Plant Information */}
          <div className="grid2" style={{ marginBottom: '18px' }}>
            {/* Column 1: Events by Category - ALL Categories Analysis with Distinct Colors */}
            <Panel title="Events by Category Analysis" hint={`${allCategories.length} categories monitored · ${totalEvents} events`}>
              <div className="cat-analysis">
                {/* Summary Telemetry Bar */}
                <div className="cat-summary-bar">
                  <div className="cat-summary-stat">
                    <span>Total Events:</span> <strong className="num">{totalEvents}</strong>
                  </div>
                  <div className="cat-summary-stat" style={{ color: 'var(--crit)' }}>
                    <span>Critical:</span> <strong className="num">{criticalCount}</strong>
                  </div>
                  <div className="cat-summary-stat" style={{ color: 'var(--warn)' }}>
                    <span>Warnings:</span> <strong className="num">{warningCount}</strong>
                  </div>
                  <div className="cat-summary-stat" style={{ color: 'var(--accent)' }}>
                    <span>Info:</span> <strong className="num">{infoCount}</strong>
                  </div>
                  <div className="cat-summary-stat" style={{ color: 'var(--ok)' }}>
                    <span>Active:</span> <strong>{activeCount}/{allCategories.length}</strong>
                  </div>
                </div>

                {/* Filter Tabs */}
                <div className="cat-filter-tabs">
                  <button
                    type="button"
                    className={`cat-filter-tab ${filter === 'all' ? 'active' : ''}`}
                    onClick={() => setFilter('all')}
                  >
                    All ({allCategories.length})
                  </button>
                  <button
                    type="button"
                    className={`cat-filter-tab ${filter === 'active' ? 'active' : ''}`}
                    onClick={() => setFilter('active')}
                  >
                    Active ({activeCount})
                  </button>
                  <button
                    type="button"
                    className={`cat-filter-tab ${filter === 'critical' ? 'active' : ''}`}
                    onClick={() => setFilter('critical')}
                  >
                    Critical ({allCategories.filter(c => c.severity === 'critical').length})
                  </button>
                  <button
                    type="button"
                    className={`cat-filter-tab ${filter === 'warning' ? 'active' : ''}`}
                    onClick={() => setFilter('warning')}
                  >
                    Warning ({allCategories.filter(c => c.severity === 'warning').length})
                  </button>
                  <button
                    type="button"
                    className={`cat-filter-tab ${filter === 'info' ? 'active' : ''}`}
                    onClick={() => setFilter('info')}
                  >
                    Info ({allCategories.filter(c => c.severity === 'info').length})
                  </button>
                </div>

                {/* Categories List */}
                <div className="cat-items-list">
                  {filteredCategories.length ? (
                    filteredCategories.map(category => {
                      const pct = totalEvents > 0 ? ((category.count / totalEvents) * 100).toFixed(0) : '0'
                      return (
                        <div className="cat-item-row" key={category.id}>
                          <span className="cat-color-dot" style={{ background: category.color }} />
                          <div className="cat-details">
                            <div className="cat-header-line">
                              <span className="cat-title">{category.name}</span>
                              <span className={`cat-badge ${category.severity}`}>{category.severity}</span>
                              {admin && category.count > 0 && (
                                <Link
                                  to={`/site/${siteId}/evidence?category=${category.id}`}
                                  style={{ fontSize: '10.5px', color: 'var(--accent)', textDecoration: 'none', marginLeft: 'auto' }}
                                >
                                  Clips →
                                </Link>
                              )}
                            </div>
                            <div className="cat-desc">{category.description}</div>
                            <div className="cat-track-wrap">
                              <div className="cat-track-bar">
                                <div
                                  className="cat-track-fill"
                                  style={{
                                    width: `${category.count ? Math.max(8, (category.count / maxCount) * 100) : 0}%`,
                                    background: category.color,
                                  }}
                                />
                              </div>
                            </div>
                          </div>
                          <div className="cat-right-col">
                            <span className="cat-count-val">{category.count}</span>
                            <span className="cat-count-pct">{pct}%</span>
                          </div>
                        </div>
                      )
                    })
                  ) : (
                    <p className="empty" style={{ margin: '12px 0', fontSize: '12px' }}>
                      No categories match the selected filter.
                    </p>
                  )}
                </div>
              </div>
            </Panel>

            {/* Column 2: Complete Plant Information & Appliance Budget (from user screenshot) */}
            <Panel title="Plant Information" hint="appliance, frame rate & continuous budget">
              <div className="plant-info-panel">
                {/* PLANT HEADER */}
                <div className="info-block">
                  <div className="info-subhead">PLANT</div>
                  <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                    <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 700, fontFamily: 'var(--font-display)', color: 'var(--ink)' }}>
                      {plant.city}
                    </h3>
                    <span style={{ fontFamily: 'var(--font-data)', fontSize: '12px', color: 'var(--ink-2)' }}>
                      precast · {plant.cameras} cameras
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap', marginTop: '6px' }}>
                    <Tag kind={plant.status === 'online' ? 'available' : plant.status === 'degraded' ? 'degraded' : 'unbuilt'}>
                      {plant.status}
                    </Tag>
                    <span style={{ fontSize: '11px', color: 'var(--ink-3)' }}>
                      {plant.city}, {plant.state} · Shift {plant.shift} · GPU load: {plant.gpuPct}%
                    </span>
                  </div>
                </div>

                {/* APPLIANCE */}
                <div className="info-block">
                  <div className="info-subhead">APPLIANCE</div>
                  <div className="seg" style={{ marginBottom: '8px' }}>
                    {APPLIANCES.map(a => (
                      <button
                        key={a.id}
                        type="button"
                        className={a.id === appliance.id ? 'on' : ''}
                        onClick={() => admin && setApplianceId(a.id)}
                        style={{ fontWeight: a.id === appliance.id ? 700 : 500 }}
                      >
                        {a.name.replace('DGX ', '').replace('3x RTX 4500 ', '3x ')}
                      </button>
                    ))}
                  </div>
                  <dl className="info-kv-list">
                    <div className="kv">
                      <dt>Host</dt>
                      <dd style={{ fontFamily: 'var(--font-data)', fontWeight: 600 }}>{appliance.host}</dd>
                    </div>
                    <div className="kv">
                      <dt>Shard above</dt>
                      <dd style={{ fontFamily: 'var(--font-data)', fontWeight: 600 }}>{appliance.shardAbove} streams</dd>
                    </div>
                  </dl>
                </div>

                {/* LIVE FRAME RATE */}
                <div className="info-block">
                  <div className="info-subhead">LIVE FRAME RATE</div>
                  <div className="seg" style={{ marginBottom: '8px' }}>
                    {RATES.map(f => (
                      <button
                        key={f}
                        type="button"
                        className={f === liveFps ? 'on' : ''}
                        onClick={() => admin && setLiveFps(f)}
                        style={{ fontWeight: f === liveFps ? 700 : 500 }}
                      >
                        {f} fps
                      </button>
                    ))}
                  </div>
                  <div className="note" style={{ fontSize: '11.5px', lineHeight: 1.5, borderLeft: '2px solid var(--accent)' }}>
                    Pass 2 re-scores only the clips pass 1 flags, at 6–9 fps. It is event-driven, so it is not part of this continuous budget.
                  </div>
                </div>

                {/* BUDGET */}
                <div className="info-block">
                  <div className="info-subhead">BUDGET</div>
                  <div className="stack" style={{ gap: '9px' }}>
                    <div className="loadrow">
                      <span>Inference</span>
                      <span className="num" style={{ fontWeight: 700 }}>{load.gpuPct.toFixed(1)}%</span>
                      <span className="bar2">
                        <i style={{ width: `${Math.min(100, load.gpuPct)}%`, background: load.overBudget ? 'var(--crit)' : 'var(--accent)' }} />
                      </span>
                    </div>
                    <div className="loadrow">
                      <span>Ingest of {appliance.linkMbps / 1000} Gbps</span>
                      <span className="num" style={{ fontWeight: 700 }}>{((load.ingestMbps / appliance.linkMbps) * 100).toFixed(1)}%</span>
                      <span className="bar2">
                        <i style={{ width: `${Math.min(100, load.ingestPctOfLink)}%` }} />
                      </span>
                    </div>
                  </div>

                  <dl className="info-kv-list" style={{ marginTop: '10px' }}>
                    <div className="kv">
                      <dt>Cameras armed</dt>
                      <dd style={{ fontFamily: 'var(--font-data)', fontWeight: 600 }}>{load.armedCameras.length}</dd>
                    </div>
                    <div className="kv">
                      <dt>Headroom</dt>
                      <dd style={{ fontFamily: 'var(--font-data)', fontWeight: 600, color: load.overBudget ? 'var(--crit)' : 'var(--ok)' }}>
                        {load.overBudget ? 'over' : `+${load.headroomCameras} cams`}
                      </dd>
                    </div>
                    <div className="kv">
                      <dt>Per camera</dt>
                      <dd style={{ fontFamily: 'var(--font-data)', fontWeight: 600 }}>3.81 Mbps</dd>
                    </div>
                  </dl>

                  {load.overBudget && (
                    <div className="note crit" style={{ marginTop: '10px' }}>
                      Over budget on inference. Drop the frame rate, or move cameras to the other appliance.
                    </div>
                  )}
                  {load.needsSharding && (
                    <div className="note warn" style={{ marginTop: '10px' }}>
                      Above {appliance.shardAbove} streams a single pipeline stops flowing buffers. Shard across processes rather than pushing one further.
                    </div>
                  )}
                </div>

                {/* ACTIONS */}
                {admin && (
                  <div className="info-actions">
                    {appliedNotice && (
                      <div className="note" style={{ background: 'var(--ok-wash)', borderLeftColor: 'var(--ok)', color: 'var(--ok)', fontSize: '11px', padding: '6px 10px' }}>
                        ✓ Configuration applied to {plant.city}.
                      </div>
                    )}
                    <button className="btn" type="button" onClick={handleApply}>
                      Apply to plant
                    </button>
                    <button className="btn ghost" type="button" onClick={handleExport}>
                      Export camera manifest
                    </button>
                  </div>
                )}
              </div>
            </Panel>
          </div>
        </>
      )}

      {/* Analytics Dashboard with Color-Coded Graphs & Pie Charts */}
      {analytics && (admin || !policies.loading) && (
        <Suspense fallback={<p className="note" role="status">Loading analytics…</p>}>
          <AnalyticsDashboard
            siteId={siteId}
            admin={admin}
            scopes={scoped ? shared!.scopes : PLANT_SCOPES}
            cameraIds={scoped ? shared!.cameraIds : undefined}
            expiresAt={scoped ? shared!.expiresAt : undefined}
          />
        </Suspense>
      )}

      {/* Recent Plant Activity Feed */}
      {admin && (
        <Panel title="Recent Plant Activity" hint={`${events.length} sample events`}>
          <div className="feed">
            {events.map(event => (
              <div className="ev" key={event.id} style={{ padding: '8px 12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  <span
                    className={`sev ${event.detail.toLowerCase().includes('critical') ? 'critical' : event.detail.toLowerCase().includes('warning') ? 'warning' : 'info'}`}
                    style={{ height: '24px', width: '3px' }}
                  />
                  <div>
                    <strong style={{ fontSize: '12px', fontWeight: 600 }}>{event.headline}</strong>
                    <p style={{ fontSize: '11px', color: 'var(--ink-3)', margin: 0 }}>
                      <span className="num" style={{ fontWeight: 500 }}>{event.time}</span> · {event.detail}
                    </p>
                  </div>
                </div>
                <Link
                  className="btn ghost"
                  to={`/site/${siteId}/evidence`}
                  style={{ fontSize: '11px', padding: '3px 8px', textDecoration: 'none' }}
                >
                  Evidence →
                </Link>
              </div>
            ))}
          </div>
          {cameras.length === 0 && (
            <p className="note">
              The plant summary is retained. No cameras are registered for this plant. Add one in the Control room.
            </p>
          )}
        </Panel>
      )}
    </>
  )
}
