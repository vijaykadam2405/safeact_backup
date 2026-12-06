import type { ReactNode } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { PlantAnalytics } from '@/domain/detection'
import type { ShareScope } from '@/domain/sharing'
import { KpiTile } from '@/components/KpiTile'
import { CATEGORY_COLORS } from './categoryColors'

/**
 * Plant overview widgets. Each chart and pie uses distinct colors for clarity.
 */
export interface WidgetContext {
  data: PlantAnalytics
  siteId: string
  admin: boolean
  scopes: ShareScope[]
}
export interface WidgetDef {
  id: string
  scope: ShareScope
  title: string
  hint?: string
  wide?: boolean
  adminOnly?: boolean
  render: (context: WidgetContext) => ReactNode
}

export const DISTINCT_PALETTE = [
  '#2563eb',
  '#059669',
  '#ea580c',
  '#7c3aed',
  '#db2777',
  '#0891b2',
  '#d97706',
  '#4f46e5',
  '#e11d48',
  '#0d9488',
  '#65a30d',
  '#dc2626',
  '#9333ea',
  '#0284c7',
]

const tooltip = {
  cursor: false,
  contentStyle: {
    background: 'var(--surface)',
    border: '1px solid var(--line)',
    borderRadius: 8,
    color: 'var(--ink)',
    fontSize: 12,
    boxShadow: '0 4px 12px rgba(0,0,0,0.18)',
  },
  labelStyle: { color: 'var(--ink-2)', fontWeight: 600 },
  itemStyle: { color: 'var(--ink)' },
}
const axis = {
  stroke: 'var(--ink-3)',
  tick: { fill: 'var(--ink-3)', fontSize: 11 },
  axisLine: false,
  tickLine: false,
}
const sum = (items: { count: number }[]) =>
  items.reduce((total, item) => total + item.count, 0)

function delta(current: number, previous: number): string {
  if (!previous) return 'no earlier data'
  const change = ((current - previous) / previous) * 100
  return `${change >= 0 ? '+' : ''}${change.toFixed(0)}% vs previous period`
}

function Chart({
  label,
  height = 228,
  children,
}: {
  label: string
  height?: number
  children: ReactNode
}) {
  return (
    <div role="img" aria-label={label} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        {children as never}
      </ResponsiveContainer>
    </div>
  )
}

function Empty({ text }: { text: string }) {
  return <p className="note">{text}</p>
}

export const WIDGETS: WidgetDef[] = [
  {
    id: 'kpis',
    scope: 'plant.summary',
    title: 'At a glance',
    wide: true,
    render: ({ data, scopes }) => {
      const has = (scope: ShareScope) => scopes.includes(scope)
      const now = sum(data.trend)
      const before = sum(data.previousTrend)
      return (
        <div className="kpi-row">
          <KpiTile
            label="Cameras online"
            value={`${data.cameras.online}/${data.cameras.total}`}
            hint={`${data.cameras.armed} armed for AI`}
          />
          <KpiTile
            label="Active modules"
            value={data.activeModels}
            hint="Running pipelines"
          />
          {has('detections.stats') && (
            <KpiTile
              label={`Detections (${data.rangeDays === 1 ? '24h' : `${data.rangeDays}d`})`}
              value={data.detections.toLocaleString()}
              hint={has('trends') ? delta(now, before) : undefined}
            />
          )}
          {has('alerts.stats') && (
            <KpiTile
              label="Open alerts"
              value={data.openAlerts}
              tone={data.openAlerts ? 'warn' : 'good'}
              hint={data.openAlerts ? 'Needs review' : 'All clear'}
            />
          )}
          {has('alerts.stats') && (
            <KpiTile
              label="Critical alerts"
              value={data.criticalAlerts}
              tone={data.criticalAlerts ? 'bad' : 'good'}
              hint={data.criticalAlerts ? 'Immediate action' : 'No escalations'}
            />
          )}
        </div>
      )
    },
  },
  {
    id: 'trend',
    scope: 'trends',
    title: 'Detection trend',
    hint: 'current vs previous period',
    wide: true,
    render: ({ data }) =>
      data.trend.length ? (
        <Chart
          label={`Detections over the last ${data.rangeDays} day(s) compared with the previous period`}
        >
          <AreaChart
            data={data.trend.map((point, index) => ({
              t: point.t,
              current: point.count,
              previous: data.previousTrend[index]?.count ?? 0,
            }))}
            margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
          >
            <defs>
              <linearGradient id="poTrendGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.35} />
                <stop offset="95%" stopColor="var(--accent)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--line-soft)" vertical={false} />
            <XAxis dataKey="t" {...axis} />
            <YAxis {...axis} allowDecimals={false} />
            <Tooltip {...tooltip} cursor={{ stroke: 'var(--line)', strokeWidth: 1 }} />
            <Legend wrapperStyle={{ fontSize: '11.5px', paddingTop: '6px' }} />
            <Area
              isAnimationActive={false}
              type="monotone"
              dataKey="current"
              name="This period"
              stroke="var(--accent)"
              strokeWidth={2.5}
              fill="url(#poTrendGrad)"
              dot={{ r: 2.5, fill: 'var(--accent)' }}
              activeDot={{ r: 5 }}
            />
            <Area
              isAnimationActive={false}
              type="monotone"
              dataKey="previous"
              name="Previous period"
              stroke="var(--ink-3)"
              strokeWidth={1.75}
              strokeDasharray="4 4"
              fill="none"
              dot={false}
            />
          </AreaChart>
        </Chart>
      ) : (
        <Empty text="No trend data for this range." />
      ),
  },
  {
    id: 'categories',
    scope: 'charts',
    title: 'Detections by category',
    hint: 'share of events',
    render: ({ data }) => {
      const items = [...data.byCategory]
        .filter((item) => item.count)
        .sort((a, b) => b.count - a.count)
      if (!items.length) return <Empty text="No detections in this range." />
      const total = sum(items)
      return (
        <div className="po-cat-pie-wrap">
          <Chart label="Share of detections by category" height={195}>
            <PieChart>
              <Pie
                isAnimationActive={false}
                data={items}
                dataKey="count"
                nameKey="label"
                innerRadius={50}
                outerRadius={82}
                stroke="var(--surface)"
                strokeWidth={2}
              >
                {items.map((item, index) => {
                  const color =
                    CATEGORY_COLORS[item.id] ??
                    DISTINCT_PALETTE[index % DISTINCT_PALETTE.length]
                  return <Cell key={item.id} fill={color} />
                })}
              </Pie>
              <Tooltip
                {...tooltip}
                formatter={(value) => [
                  `${value ?? 0} (${(((Number(value) || 0) / total) * 100).toFixed(0)}%)`,
                  'Detections',
                ]}
              />
            </PieChart>
          </Chart>
          <ul className="legend-list">
            {items.map((item, index) => {
              const color =
                CATEGORY_COLORS[item.id] ??
                DISTINCT_PALETTE[index % DISTINCT_PALETTE.length]
              return (
                <li key={item.id}>
                  <i style={{ background: color, borderRadius: '3px' }} />
                  <span>{item.label}</span>
                  <span className="num" style={{ fontWeight: 600 }}>
                    {item.count} · {((item.count / total) * 100).toFixed(0)}%
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      )
    },
  },
  {
    id: 'severity',
    scope: 'alerts.stats',
    title: 'Alerts by severity',
    hint: 'priority distribution',
    render: ({ data }) => {
      const colour: Record<string, string> = {
        critical: 'var(--crit)',
        warning: 'var(--warn)',
        info: 'var(--accent)',
      }
      return (
        <Chart label="Alerts by severity" height={220}>
          <BarChart data={data.bySeverity} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
            <CartesianGrid stroke="var(--line-soft)" vertical={false} />
            <XAxis dataKey="severity" {...axis} />
            <YAxis {...axis} allowDecimals={false} />
            <Tooltip {...tooltip} />
            <Bar isAnimationActive={false} dataKey="count" name="Alerts" radius={[4, 4, 0, 0]}>
              {data.bySeverity.map((item) => (
                <Cell key={item.severity} fill={colour[item.severity] ?? '#64748b'} />
              ))}
            </Bar>
          </BarChart>
        </Chart>
      )
    },
  },
  {
    id: 'cameras',
    scope: 'camera.summary',
    title: 'Detections by camera',
    hint: 'busiest feeds',
    render: ({ data }) => (
      <CameraBars data={data} />
    ),
  },
  {
    id: 'models',
    scope: 'model.summary',
    title: 'Detections by module',
    hint: 'active inference',
    render: ({ data }) =>
      data.byModel.length ? (
        <Chart
          label="Detections by module"
          height={Math.max(190, data.byModel.length * 36)}
        >
          <BarChart
            layout="vertical"
            data={[...data.byModel].sort((a, b) => b.count - a.count)}
            margin={{ left: 12, right: 14 }}
          >
            <CartesianGrid stroke="var(--line-soft)" horizontal={false} />
            <XAxis type="number" {...axis} allowDecimals={false} />
            <YAxis type="category" dataKey="label" width={128} {...axis} />
            <Tooltip {...tooltip} />
            <Bar
              isAnimationActive={false}
              dataKey="count"
              name="Detections"
              radius={[0, 4, 4, 0]}
            >
              {[...data.byModel]
                .sort((a, b) => b.count - a.count)
                .map((item, index) => (
                  <Cell
                    key={item.id}
                    fill={DISTINCT_PALETTE[index % DISTINCT_PALETTE.length]}
                  />
                ))}
            </Bar>
          </BarChart>
        </Chart>
      ) : (
        <Empty text="No active modules." />
      ),
  },
]

function CameraBars({
  data,
}: {
  data: PlantAnalytics
}) {
  const items = [...data.byCamera]
    .sort((a, b) => b.count - a.count)
    .slice(0, 8)
  if (!items.length) return <Empty text="No active cameras in this range." />
  return (
    <Chart
      label="Detections by camera"
      height={Math.max(190, items.length * 32)}
    >
      <BarChart
        layout="vertical"
        data={items}
        margin={{ left: 12, right: 14 }}
      >
        <CartesianGrid stroke="var(--line-soft)" horizontal={false} />
        <XAxis type="number" {...axis} allowDecimals={false} />
        <YAxis type="category" dataKey="label" width={128} {...axis} />
        <Tooltip {...tooltip} />
        <Bar
          isAnimationActive={false}
          dataKey="count"
          name="Detections"
          radius={[0, 4, 4, 0]}
        >
          {items.map((item, index) => (
            <Cell
              key={item.label}
              fill={DISTINCT_PALETTE[index % DISTINCT_PALETTE.length]}
            />
          ))}
        </Bar>
      </BarChart>
    </Chart>
  )
}
