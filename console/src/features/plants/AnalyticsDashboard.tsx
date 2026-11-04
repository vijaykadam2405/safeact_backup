import { useEffect, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useSession } from '@/auth/SessionProvider'
import { services } from '@/services'
import { buildShareView, PLANT_SCOPES, type ShareScope } from '@/domain/sharing'
import type { PlantAnalytics } from '@/domain/detection'
import { RESOLVED_MODULES } from '@/registry'
import { usePlantAnalytics } from '@/hooks/data'
import { Panel } from '@/components/primitives'
import { WIDGETS } from './widgets'

const RANGES = [{ days: 1, label: '24 hours' }, { days: 7, label: '7 days' }, { days: 30, label: '30 days' }] as const

const EMPTY: PlantAnalytics = { siteId: '', rangeDays: 7, cameras: { total: 0, online: 0, armed: 0 }, activeModels: 0, detections: 0, openAlerts: 0, criticalAlerts: 0, trend: [], previousTrend: [], byCategory: [], byCamera: [], byModel: [], bySeverity: [] }

/**
 * Widget grid with plant-wide filters kept in the URL so a view can be bookmarked.
 * `scopes` is everything for an admin; a recipient gets only what their shares cover.
 */
export default function AnalyticsDashboard({ siteId, admin, scopes = PLANT_SCOPES, cameraIds, expiresAt }: { siteId: string; admin: boolean; scopes?: ShareScope[]; cameraIds?: string[]; expiresAt?: string }) {
  const { session } = useSession()
  const [params, setParams] = useSearchParams()
  const rangeDays = (RANGES.find(item => String(item.days) === params.get('range'))?.days ?? 7) as 1 | 7 | 30
  const moduleId = RESOLVED_MODULES.find(item => item.id === params.get('module'))?.id
  const analytics = usePlantAnalytics({ siteId, rangeDays, moduleId })
  const viewed = useRef('')
  useEffect(() => {
    if (viewed.current === siteId) return
    viewed.current = siteId
    if (!admin && session) void services.sharing.recordAudit({ siteId, actorId: session.userId, action: 'Viewed shared analytics', reference: `${rangeDays}d`, scope: scopes[0] })
    // Once per visit to the page, not on every filter change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [siteId, admin])
  // Recipients are handed a projection built from their scopes; admins see the full figures.
  const data = useMemo(() => analytics.data && (admin ? analytics.data : { ...EMPTY, ...buildShareView(analytics.data, { id: '', sourceSiteId: siteId, audience: { type: 'user', id: '' }, recipientIds: [], grantIds: [], scopes, cameraIds, status: 'active', requestedBy: '', createdAt: '' }) } as PlantAnalytics), [analytics.data, admin, scopes, cameraIds, siteId])
  const update = (key: string, value: string) => setParams(previous => { const next = new URLSearchParams(previous); if (value) next.set(key, value); else next.delete(key); return next }, { replace: true })

  return <section aria-label="Plant analytics">
    <div className="toolrow" style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '14px' }}>
      <div className="seg" role="group" aria-label="Time range">
        {RANGES.map(item => (
          <button
            key={item.days}
            type="button"
            aria-pressed={rangeDays === item.days}
            className={rangeDays === item.days ? 'on' : ''}
            style={{ fontSize: '11.5px', padding: '5px 11px' }}
            onClick={() => update('range', String(item.days))}
          >
            {item.label}
          </button>
        ))}
      </div>
      <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 600, color: 'var(--ink-2)' }}>
        Module
        <select
          value={moduleId ?? ''}
          onChange={event => update('module', event.target.value)}
          style={{ fontSize: '12px', padding: '5px 9px', borderRadius: '6px', border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--ink)' }}
        >
          <option value="">All modules</option>
          {RESOLVED_MODULES.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <span className="note" style={{ fontSize: '11px', color: 'var(--ink-3)', marginLeft: 'auto' }}>
        Demo analytics · Real figures stream when DeepStream pipeline is connected.
      </span>
    </div>
    {analytics.loading && !analytics.data && <p className="note" role="status">Loading analytics…</p>}
    {analytics.error && <p className="note warn" role="alert">{analytics.error}</p>}
    {!admin && <div className="scope-banner">Read-only shared analytics · {scopes.length} scope{scopes.length === 1 ? '' : 's'}{expiresAt ? ` · access ends ${new Date(expiresAt).toLocaleString()}` : ''}</div>}
    {data && <div className="widget-grid">{WIDGETS.filter(widget => (admin || !widget.adminOnly) && (admin || scopes.includes(widget.scope))).map(widget =>
      <div key={widget.id} className={widget.wide ? 'widget wide' : 'widget'}><Panel title={widget.title} hint={widget.hint}>{widget.render({ data, siteId, admin, scopes: admin ? PLANT_SCOPES : scopes })}</Panel></div>)}</div>}
  </section>
}
