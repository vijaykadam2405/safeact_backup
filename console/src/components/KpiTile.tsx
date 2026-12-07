import { InfoTooltip } from './InfoTooltip'
import type { ReactNode } from 'react'

export function KpiTile({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: 'bad' | 'warn' | 'good' }) {
  return <article className={`kpi ${tone ?? ''}`}><span className="kpi-k">{label}</span><strong className="kpi-v num">{value}</strong>{typeof hint === 'string' ? <InfoTooltip title={label} description={hint} /> : hint}</article>
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return <section className="access-message"><h2>{title}</h2>{typeof children === 'string' ? <InfoTooltip title={title} description={children} /> : children}{action}</section>
}
