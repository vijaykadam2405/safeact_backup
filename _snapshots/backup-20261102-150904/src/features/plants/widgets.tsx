import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { EVIDENCE } from '@/registry/fleet'
import type { PlantAnalytics } from '@/domain/detection'
import type { ShareScope } from '@/domain/sharing'
import { KpiTile } from '@/components/KpiTile'

/**
 * Plant overview widgets. The dashboard renders whatever is listed here, so a
 * new analytic is one entry. Widgets receive aggregates only (`PlantAnalytics`),
 * which carries no stream, address or credential, so the same widgets can serve
 * a shared read-only viewer.
 */
export interface WidgetContext { data: PlantAnalytics; siteId: string; admin: boolean; scopes: ShareScope[] }
export interface WidgetDef { id: string; scope: ShareScope; title: string; hint?: string; wide?: boolean; adminOnly?: boolean; render: (context: WidgetContext) => ReactNode }

// Colour is reserved for plant state, so categories use accent shades, not red/amber/green.
const SHADES = [1, 0.8, 0.62, 0.48, 0.36, 0.26, 0.18]
const tooltip = { contentStyle: { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 6, color: 'var(--ink)' }, labelStyle: { color: 'var(--ink-2)' } }
const axis = { stroke: 'var(--ink-3)', tick: { fill: 'var(--ink-3)', fontSize: 12 } }
const sum = (items: { count: number }[]) => items.reduce((total, item) => total + item.count, 0)

function delta(current: number, previous: number): string {
  if (!previous) return 'no earlier data'
  const change = (current - previous) / previous * 100
  return `${change >= 0 ? '+' : ''}${change.toFixed(0)}% vs previous period`
}

function Chart({ label, height = 260, children }: { label: string; height?: number; children: ReactNode }) {
  return <div role="img" aria-label={label} style={{ height }}><ResponsiveContainer width="100%" height="100%">{children as never}</ResponsiveContainer></div>
}

function Empty({ text }: { text: string }) { return <p className="note">{text}</p> }

export const WIDGETS: WidgetDef[] = [
  {
    id: 'kpis', scope: 'plant.summary', title: 'At a glance', wide: true,
    render: ({ data, scopes }) => {
      const has = (scope: ShareScope) => scopes.includes(scope)
      const now = sum(data.trend), before = sum(data.previousTrend)
      return <div className="kpi-row">
        <KpiTile label="Cameras online" value={`${data.cameras.online}/${data.cameras.total}`} hint={`${data.cameras.armed} armed`} />
        <KpiTile label="Active models" value={data.activeModels} />
        {has('detections.stats') && <KpiTile label={`Detections (${data.rangeDays === 1 ? '24h' : `${data.rangeDays}d`})`} value={data.detections} hint={has('trends') ? delta(now, before) : undefined} />}
        {has('alerts.stats') && <KpiTile label="Open alerts" value={data.openAlerts} tone={data.openAlerts ? 'warn' : 'good'} />}
        {has('alerts.stats') && <KpiTile label="Critical alerts" value={data.criticalAlerts} tone={data.criticalAlerts ? 'bad' : 'good'} />}
      </div>
    },
  },
  {
    id: 'trend', scope: 'trends', title: 'Detection trend', hint: 'current vs previous period', wide: true,
    render: ({ data }) => data.trend.length ? <Chart label={`Detections over the last ${data.rangeDays} day(s) compared with the previous period`}>
      <LineChart data={data.trend.map((point, index) => ({ t: point.t, current: point.count, previous: data.previousTrend[index]?.count ?? 0 }))}>
        <CartesianGrid stroke="var(--line-soft)" /><XAxis dataKey="t" {...axis} /><YAxis {...axis} allowDecimals={false} /><Tooltip {...tooltip} /><Legend />
        <Line isAnimationActive={false} type="monotone" dataKey="current" name="This period" stroke="var(--accent)" strokeWidth={2} dot={false} />
        <Line isAnimationActive={false} type="monotone" dataKey="previous" name="Previous period" stroke="var(--ink-3)" strokeWidth={2} strokeDasharray="5 4" dot={false} />
      </LineChart></Chart> : <Empty text="No trend data for this range." />,
  },
  {
    id: 'categories', scope: 'charts', title: 'Detections by category',
    render: ({ data, siteId, admin }) => {
      const items = [...data.byCategory].filter(item => item.count).sort((a, b) => b.count - a.count)
      if (!items.length) return <Empty text="No detections in this range." />
      const total = sum(items)
      return <><Chart label="Share of detections by category" height={220}><PieChart>
        <Pie isAnimationActive={false} data={items} dataKey="count" nameKey="label" innerRadius={55} outerRadius={90} stroke="var(--surface)">{items.map((item, index) => <Cell key={item.id} fill="var(--accent)" fillOpacity={SHADES[index % SHADES.length]} />)}</Pie><Tooltip {...tooltip} />
      </PieChart></Chart>
        <ul className="legend-list">{items.map((item, index) => <li key={item.id}><i style={{ background: 'var(--accent)', opacity: SHADES[index % SHADES.length] }} />{admin ? <Link to={`/site/${siteId}/evidence?category=${item.id}`}>{item.label}</Link> : item.label}<span className="num">{item.count} · {(item.count / total * 100).toFixed(0)}%</span></li>)}</ul></>
    },
  },
  {
    id: 'severity', scope: 'alerts.stats', title: 'Alerts by severity',
    render: ({ data }) => {
      const colour = { critical: 'var(--crit)', warning: 'var(--warn)', info: 'var(--ink-3)' }
      return <Chart label="Alerts by severity" height={220}><BarChart data={data.bySeverity}><CartesianGrid stroke="var(--line-soft)" vertical={false} /><XAxis dataKey="severity" {...axis} /><YAxis {...axis} allowDecimals={false} /><Tooltip {...tooltip} />
        <Bar isAnimationActive={false} dataKey="count" name="Alerts">{data.bySeverity.map(item => <Cell key={item.severity} fill={colour[item.severity]} />)}</Bar></BarChart></Chart>
    },
  },
  {
    id: 'cameras', scope: 'camera.summary', title: 'Detections by camera', hint: 'busiest first',
    render: ({ data, siteId, admin }) => <CameraBars data={data} siteId={siteId} admin={admin} />,
  },
  {
    id: 'models', scope: 'model.summary', title: 'Detections by module',
    render: ({ data }) => data.byModel.length ? <Chart label="Detections by module" height={Math.max(180, data.byModel.length * 38)}><BarChart layout="vertical" data={[...data.byModel].sort((a, b) => b.count - a.count)} margin={{ left: 20 }}>
      <CartesianGrid stroke="var(--line-soft)" horizontal={false} /><XAxis type="number" {...axis} allowDecimals={false} /><YAxis type="category" dataKey="label" width={130} {...axis} /><Tooltip {...tooltip} /><Bar isAnimationActive={false} dataKey="count" name="Detections" fill="var(--accent)" /></BarChart></Chart> : <Empty text="No active modules." />,
  },
  {
    id: 'incidents', scope: 'plant.summary', title: 'Critical incidents', hint: 'latest evidence', adminOnly: true, wide: true,
    render: ({ siteId }) => {
      const rows = EVIDENCE.filter(item => item.siteId === siteId && item.severity === 'critical')
      return rows.length ? <div className="tblwrap"><table><thead><tr><th>Time</th><th>Camera</th><th>Incident</th><th>Verdict</th><th /></tr></thead><tbody>{rows.map(item => <tr key={item.id}><td className="num">{item.time}</td><td>{item.cameraRef} {item.cameraName}</td><td>{item.headline}</td><td>{item.verdict}</td><td><Link to={`/site/${siteId}/evidence?category=${item.categoryId}`}>Review</Link></td></tr>)}</tbody></table></div> : <Empty text="No critical incidents recorded for this plant." />
    },
  },
]

function CameraBars({ data, siteId, admin }: { data: PlantAnalytics; siteId: string; admin: boolean }) {
  const navigate = useNavigate()
  const items = [...data.byCamera].sort((a, b) => b.count - a.count).slice(0, 10)
  if (!items.length) return <Empty text="No active cameras in this range." />
  return <Chart label="Detections by camera" height={Math.max(180, items.length * 34)}><BarChart layout="vertical" data={items} margin={{ left: 20 }}>
    <CartesianGrid stroke="var(--line-soft)" horizontal={false} /><XAxis type="number" {...axis} allowDecimals={false} /><YAxis type="category" dataKey="label" width={130} {...axis} /><Tooltip {...tooltip} />
    <Bar isAnimationActive={false} dataKey="count" name="Detections" fill="var(--accent)" cursor={admin ? 'pointer' : undefined} onClick={() => admin && navigate(`/site/${siteId}/live?tab=health`)} /></BarChart></Chart>
}
