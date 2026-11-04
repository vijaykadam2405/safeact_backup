import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { EVIDENCE } from '@/registry/fleet'
import type { PlantAnalytics } from '@/domain/detection'
import type { ShareScope } from '@/domain/sharing'
import { KpiTile } from '@/components/KpiTile'

/**
 * Plant overview widgets. Each chart and pie uses distinct colors for clarity.
 */
export interface WidgetContext { data: PlantAnalytics; siteId: string; admin: boolean; scopes: ShareScope[] }
export interface WidgetDef { id: string; scope: ShareScope; title: string; hint?: string; wide?: boolean; adminOnly?: boolean; render: (context: WidgetContext) => ReactNode }

export const CATEGORY_COLORS: Record<string, string> = {
  ppe: '#2563eb',          // Vibrant Royal Blue
  fire: '#dc2626',         // Bright Red
  nearmiss: '#ea580c',     // Deep Orange
  spill: '#d97706',        // Golden Amber
  crowding: '#7c3aed',     // Purple Violet
  defect: '#db2777',       // Pink / Fuchsia
  zone: '#0891b2',         // Cyan Teal
  overspeed: '#e11d48',    // Rose
  access: '#059669',       // Emerald Green
  reading: '#4f46e5',      // Indigo
  measure: '#0d9488',      // Teal
  housekeeping: '#65a30d', // Lime Green
}

export const DISTINCT_PALETTE = [
  '#2563eb', // Royal Blue
  '#059669', // Emerald Green
  '#ea580c', // Orange
  '#7c3aed', // Purple
  '#db2777', // Pink / Fuchsia
  '#0891b2', // Cyan Teal
  '#d97706', // Amber
  '#4f46e5', // Indigo
  '#e11d48', // Rose
  '#0d9488', // Teal
  '#65a30d', // Lime
  '#dc2626', // Red
  '#9333ea', // Violet
  '#0284c7', // Sky Blue
]

const tooltip = {
  contentStyle: { background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 8, color: 'var(--ink)', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' },
  labelStyle: { color: 'var(--ink-2)', fontWeight: 600 }
}
const axis = { stroke: 'var(--ink-3)', tick: { fill: 'var(--ink-3)', fontSize: 11 } }
const sum = (items: { count: number }[]) => items.reduce((total, item) => total + item.count, 0)

function delta(current: number, previous: number): string {
  if (!previous) return 'no earlier data'
  const change = (current - previous) / previous * 100
  return `${change >= 0 ? '+' : ''}${change.toFixed(0)}% vs previous period`
}

function Chart({ label, height = 230, children }: { label: string; height?: number; children: ReactNode }) {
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
        <CartesianGrid stroke="var(--line-soft)" /><XAxis dataKey="t" {...axis} /><YAxis {...axis} allowDecimals={false} /><Tooltip {...tooltip} /><Legend wrapperStyle={{ fontSize: '12px', paddingTop: '6px' }} />
        <Line isAnimationActive={false} type="monotone" dataKey="current" name="This period" stroke="#2563eb" strokeWidth={2.5} dot={{ r: 3, fill: '#2563eb' }} activeDot={{ r: 5 }} />
        <Line isAnimationActive={false} type="monotone" dataKey="previous" name="Previous period" stroke="#94a3b8" strokeWidth={2} strokeDasharray="4 4" dot={false} />
      </LineChart></Chart> : <Empty text="No trend data for this range." />,
  },
  {
    id: 'categories', scope: 'charts', title: 'Detections by category', hint: 'distinct breakdown',
    render: ({ data, siteId, admin }) => {
      const items = [...data.byCategory].filter(item => item.count).sort((a, b) => b.count - a.count)
      if (!items.length) return <Empty text="No detections in this range." />
      const total = sum(items)
      return <><Chart label="Share of detections by category" height={210}><PieChart>
        <Pie isAnimationActive={false} data={items} dataKey="count" nameKey="label" innerRadius={50} outerRadius={85} stroke="var(--surface)" strokeWidth={2}>
          {items.map((item, index) => {
            const color = CATEGORY_COLORS[item.id] ?? DISTINCT_PALETTE[index % DISTINCT_PALETTE.length]
            return <Cell key={item.id} fill={color} />
          })}
        </Pie>
        <Tooltip {...tooltip} formatter={(value) => [`${value ?? 0} (${(((Number(value) || 0) / total) * 100).toFixed(0)}%)`, 'Detections']} />
      </PieChart></Chart>
        <ul className="legend-list">
          {items.map((item, index) => {
            const color = CATEGORY_COLORS[item.id] ?? DISTINCT_PALETTE[index % DISTINCT_PALETTE.length]
            return (
              <li key={item.id}>
                <i style={{ background: color, borderRadius: '3px' }} />
                {admin ? <Link to={`/site/${siteId}/evidence?category=${item.id}`}>{item.label}</Link> : item.label}
                <span className="num" style={{ fontWeight: 600 }}>{item.count} · {(item.count / total * 100).toFixed(0)}%</span>
              </li>
            )
          })}
        </ul></>
    },
  },
  {
    id: 'severity', scope: 'alerts.stats', title: 'Alerts by severity', hint: 'priority view',
    render: ({ data }) => {
      const colour: Record<string, string> = { critical: '#dc2626', warning: '#f59e0b', info: '#2563eb' }
      return <Chart label="Alerts by severity" height={210}><BarChart data={data.bySeverity}><CartesianGrid stroke="var(--line-soft)" vertical={false} /><XAxis dataKey="severity" {...axis} /><YAxis {...axis} allowDecimals={false} /><Tooltip {...tooltip} />
        <Bar isAnimationActive={false} dataKey="count" name="Alerts" radius={[4, 4, 0, 0]}>
          {data.bySeverity.map(item => <Cell key={item.severity} fill={colour[item.severity] ?? '#64748b'} />)}
        </Bar></BarChart></Chart>
    },
  },
  {
    id: 'cameras', scope: 'camera.summary', title: 'Detections by camera', hint: 'busiest first',
    render: ({ data, siteId, admin }) => <CameraBars data={data} siteId={siteId} admin={admin} />,
  },
  {
    id: 'models', scope: 'model.summary', title: 'Detections by module', hint: 'active inference',
    render: ({ data }) => data.byModel.length ? <Chart label="Detections by module" height={Math.max(180, data.byModel.length * 34)}><BarChart layout="vertical" data={[...data.byModel].sort((a, b) => b.count - a.count)} margin={{ left: 20 }}>
      <CartesianGrid stroke="var(--line-soft)" horizontal={false} /><XAxis type="number" {...axis} allowDecimals={false} /><YAxis type="category" dataKey="label" width={130} {...axis} /><Tooltip {...tooltip} />
      <Bar isAnimationActive={false} dataKey="count" name="Detections" radius={[0, 4, 4, 0]}>
        {[...data.byModel].sort((a, b) => b.count - a.count).map((item, index) => (
          <Cell key={item.id} fill={DISTINCT_PALETTE[index % DISTINCT_PALETTE.length]} />
        ))}
      </Bar></BarChart></Chart> : <Empty text="No active modules." />,
  },
  {
    id: 'incidents', scope: 'plant.summary', title: 'Critical incidents', hint: 'latest evidence clips', adminOnly: true, wide: true,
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
  return <Chart label="Detections by camera" height={Math.max(180, items.length * 32)}><BarChart layout="vertical" data={items} margin={{ left: 20 }}>
    <CartesianGrid stroke="var(--line-soft)" horizontal={false} /><XAxis type="number" {...axis} allowDecimals={false} /><YAxis type="category" dataKey="label" width={130} {...axis} /><Tooltip {...tooltip} />
    <Bar isAnimationActive={false} dataKey="count" name="Detections" radius={[0, 4, 4, 0]} cursor={admin ? 'pointer' : undefined} onClick={() => admin && navigate(`/site/${siteId}/live?tab=health`)}>
      {items.map((item, index) => (
        <Cell key={item.label} fill={DISTINCT_PALETTE[index % DISTINCT_PALETTE.length]} />
      ))}
    </Bar></BarChart></Chart>
}
