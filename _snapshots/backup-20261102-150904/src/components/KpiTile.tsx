import type { ReactNode } from 'react'

export function KpiTile({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: 'bad' | 'warn' | 'good' }) {
  return <article className={`kpi ${tone ?? ''}`}><span className="kpi-k">{label}</span><strong className="kpi-v num">{value}</strong>{hint && <span className="kpi-h">{hint}</span>}</article>
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return <section className="access-message"><h2>{title}</h2>{children && <p>{children}</p>}{action}</section>
}
