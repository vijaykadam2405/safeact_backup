import { useEffect, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useSession } from '@/auth/SessionProvider'
import { services } from '@/services'
import { buildShareView, PLANT_SCOPES, type ShareScope } from '@/domain/sharing'
import type { PlantAnalytics } from '@/domain/detection'
import { RESOLVED_MODULES } from '@/registry'
import { usePlantAnalytics } from '@/hooks/data'
import { Panel } from '@/components/primitives'
import { InfoTooltip } from '@/components/InfoTooltip'
import { WIDGETS } from './widgets'

const RANGES = [
  { days: 1, label: '24 hours' },
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
] as const

const EMPTY: PlantAnalytics = {
  siteId: '',
  rangeDays: 7,
  cameras: { total: 0, online: 0, armed: 0 },
  activeModels: 0,
  detections: 0,
  openAlerts: 0,
  criticalAlerts: 0,
  trend: [],
  previousTrend: [],
  byCategory: [],
  byCamera: [],
  byModel: [],
  bySeverity: [],
}

export interface PlantOperationalSummary {
  cameraOnline: number
  cameraTotal: number
  cameraDegraded: number
  cameraOffline: number
  activeModules: number
  totalModules: number
  deployedSubModels: number
  gpuPct: number
  applianceName: string
  overBudget: boolean
  confirmedEvents: number
  totalEvents: number
}

/**
 * Widget grid with plant-wide filters kept in the URL so a view can be bookmarked.
 * `scopes` is everything for an admin; a recipient gets only what their shares cover.
 */
export default function AnalyticsDashboard({
  siteId,
  admin,
  scopes = PLANT_SCOPES,
  cameraIds,
  expiresAt,
  summary,
}: {
  siteId: string
  admin: boolean
  scopes?: ShareScope[]
  cameraIds?: string[]
  expiresAt?: string
  summary?: PlantOperationalSummary
}) {
  const { session } = useSession()
  const [params, setParams] = useSearchParams()
  const rangeDays = (RANGES.find(
    (item) => String(item.days) === params.get('range'),
  )?.days ?? 7) as 1 | 7 | 30
  const moduleId = RESOLVED_MODULES.find(
    (item) => item.id === params.get('module'),
  )?.id
  const analytics = usePlantAnalytics({ siteId, rangeDays, moduleId })
  const viewed = useRef('')

  useEffect(() => {
    if (viewed.current === siteId) return
    viewed.current = siteId
    if (!admin && session) {
      void services.sharing.recordAudit({
        siteId,
        actorId: session.userId,
        action: 'Viewed shared analytics',
        reference: `${rangeDays}d`,
        scope: scopes[0],
      })
    }
    // Once per visit to the page, not on every filter change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteId, admin])

  const data = useMemo(
    () =>
      analytics.data &&
      (admin
        ? analytics.data
        : ({
            ...EMPTY,
            ...buildShareView(analytics.data, {
              id: '',
              sourceSiteId: siteId,
              audience: { type: 'user', id: '' },
              recipientIds: [],
              grantIds: [],
              scopes,
              cameraIds,
              status: 'active',
              requestedBy: '',
              createdAt: '',
            }),
          } as PlantAnalytics)),
    [analytics.data, admin, scopes, cameraIds, siteId],
  )

  const update = (key: string, value: string) =>
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: true },
    )

  const visibleWidgets = WIDGETS.filter(
    (widget) =>
      (admin || !widget.adminOnly) &&
      (admin || scopes.includes(widget.scope)),
  )

  return (
    <section className="po-analytics" aria-label="Plant analytics">
      <div className="po-toolbar">
        <div className="seg" role="group" aria-label="Time range">
          {RANGES.map((item) => (
            <button
              key={item.days}
              type="button"
              aria-pressed={rangeDays === item.days}
              className={rangeDays === item.days ? 'on' : ''}
              onClick={() => update('range', String(item.days))}
            >
              {item.label}
            </button>
          ))}
        </div>

        <label className="po-module-filter">
          <span>Module</span>
          <select
            value={moduleId ?? ''}
            onChange={(event) => update('module', event.target.value)}
          >
            <option value="">All modules</option>
            {RESOLVED_MODULES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>

        <div className="po-toolbar-info">
          <span className="po-demo-pill">Demo telemetry</span>
          <InfoTooltip
            title="Demo telemetry"
            description="Sample analytics figures update automatically when the DeepStream inference pipeline is connected."
            align="end"
          />
        </div>
      </div>

      {analytics.loading && !analytics.data && (
        <p className="note" role="status">
          Loading analytics…
        </p>
      )}
      {analytics.error && (
        <p className="note warn" role="alert">
          {analytics.error}
        </p>
      )}
      {!admin && (() => {
        const overviewCount = scopes.filter(scope => PLANT_SCOPES.includes(scope)).length
        return (
          <div className="scope-banner">
            Read-only Plant Overview · {overviewCount >= PLANT_SCOPES.length ? 'Full overview' : `${overviewCount} of ${PLANT_SCOPES.length} sections`}
            {expiresAt
              ? ` · access ends ${new Date(expiresAt).toLocaleString()}`
              : ''}
          </div>
        )
      })()}

      {data && (() => {
        const curTotal = data.trend.reduce((s, p) => s + p.count, 0)
        const prevTotal = data.previousTrend.reduce((s, p) => s + p.count, 0)
        const deltaPct = prevTotal ? Math.round(((curTotal - prevTotal) / prevTotal) * 100) : null
        const peakPoint = [...data.trend].sort((a, b) => b.count - a.count)[0]
        const sortedCats = [...data.byCategory].filter(c => c.count > 0).sort((a, b) => b.count - a.count)
        const topCat = sortedCats[0]
        const secondCat = sortedCats[1]
        const catTotal = data.byCategory.reduce((s, c) => s + c.count, 0)
        const topCatShare = topCat && catTotal ? Math.round((topCat.count / catTotal) * 100) : null
        const sortedMods = [...data.byModel].filter(m => m.count > 0).sort((a, b) => b.count - a.count)
        const topMod = sortedMods[0]
        const totalSev = data.bySeverity.reduce((s, x) => s + x.count, 0)
        const critWarnCount = data.bySeverity
          .filter(x => x.severity === 'critical' || x.severity === 'warning')
          .reduce((s, x) => s + x.count, 0)
        const hasCrit = data.criticalAlerts > 0 || Boolean(summary?.overBudget)
        const hasWarn = data.openAlerts > 0 || (deltaPct !== null && deltaPct >= 15) || (summary?.cameraOffline ?? 0) > 0
        const tone = hasCrit ? 'tone-crit' : hasWarn ? 'tone-warn' : 'tone-ok'
        const statusLabel = hasCrit ? 'Attention needed' : hasWarn ? 'Elevated activity' : 'Stable behaviour'
        const windowLabel = rangeDays === 1 ? 'last 24 hours' : `last ${rangeDays} days`
        const camOnline = summary?.cameraOnline ?? data.cameras.online
        const camTotal = summary?.cameraTotal ?? data.cameras.total
        const unhealthyCams = (summary?.cameraDegraded ?? 0) + (summary?.cameraOffline ?? 0)

        return (
          <section className={`po-analysis-panel ${tone}`} aria-label="Plant behaviour analysis">
            <div className="po-analysis-head">
              <div className="po-analysis-title">
                <h2>Plant behaviour analysis</h2>
                <span className="po-behaviour-pill">{statusLabel}</span>
              </div>
              <span className="po-analysis-sub">
                Automated summary across the {windowLabel}
                {moduleId ? ` · filtered to ${RESOLVED_MODULES.find(m => m.id === moduleId)?.name ?? moduleId}` : ''}
              </span>
            </div>

            <div className="po-analysis-grid">
              <article className="po-insight-card">
                <span>Detection momentum</span>
                <strong>
                  {data.detections.toLocaleString()} events
                  {deltaPct !== null ? ` (${deltaPct >= 0 ? `+${deltaPct}%` : `${deltaPct}%`})` : ''}
                </strong>
                <small>
                  {deltaPct === null
                    ? 'Baseline period recorded.'
                    : deltaPct > 10
                      ? 'Rising volume compared with the prior period.'
                      : deltaPct < -10
                        ? 'Trending lower than the prior period.'
                        : 'Consistent volume vs the prior period.'}
                  {peakPoint ? ` Peak window: ${peakPoint.t} (${peakPoint.count}).` : ''}
                </small>
              </article>

              <article className="po-insight-card">
                <span>Dominant pattern</span>
                <strong>
                  {topCat ? `${topCat.label}${topCatShare !== null ? ` (${topCatShare}%)` : ''}` : 'No detections'}
                </strong>
                <small>
                  {secondCat ? `Followed by ${secondCat.label}` : 'Single category active'}
                  {topMod ? ` · Top module: ${topMod.label}.` : '.'}
                </small>
              </article>

              <article className="po-insight-card">
                <span>Alert &amp; risk posture</span>
                <strong>
                  {scopes.includes('alerts.stats')
                    ? `${data.criticalAlerts} critical · ${data.openAlerts} open`
                    : `${totalSev} severity events`}
                </strong>
                <small>
                  {totalSev ? `${critWarnCount} critical/warning signals in window.` : 'No severity spikes logged.'}
                  {summary && summary.totalEvents > 0
                    ? ` ${summary.confirmedEvents}/${summary.totalEvents} recent incidents confirmed.`
                    : ''}
                </small>
              </article>

              <article className="po-insight-card">
                <span>Floor &amp; AI readiness</span>
                <strong>
                  {camOnline}/{camTotal} cameras online
                </strong>
                <small>
                  {summary
                    ? `${summary.activeModules}/${summary.totalModules} AI modules (${summary.deployedSubModels} sub-models) · ${summary.gpuPct.toFixed(1)}% compute load${unhealthyCams ? ` · ${unhealthyCams} cameras need attention` : ''}.`
                    : `${data.cameras.armed} cameras armed across ${data.activeModels} active modules.`}
                </small>
              </article>
            </div>
          </section>
        )
      })()}

      {data && (
        <div className="widget-grid">
          {visibleWidgets.map((widget) => (
            <div
              key={widget.id}
              className={widget.wide ? 'widget wide' : 'widget'}
            >
              <Panel title={widget.title} hint={widget.hint}>
                {widget.render({
                  data,
                  siteId,
                  admin,
                  scopes: admin ? PLANT_SCOPES : scopes,
                })}
              </Panel>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
