import { InfoTooltip } from './InfoTooltip'
import type { ReactNode } from 'react'
import { SHIPPABLE, type Availability, type Licence, type ModelDef } from '@/registry'

export function Tag({ kind, children }: { kind: string; children: ReactNode }) {
  return <span className={`tag ${kind}`}>{children}</span>
}

export function Panel({
  title,
  hint,
  children,
}: {
  title: string
  hint?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="panel">
      <header className="ptitle">
        <h3>{title}</h3>
        {typeof hint === 'string' ? <InfoTooltip title={title} description={hint} /> : hint}
      </header>
      {children}
    </section>
  )
}

export function Meter({ pct, warnAt = 70, critAt = 92 }: { pct: number; warnAt?: number; critAt?: number }) {
  const cls = pct >= critAt ? 'crit' : pct >= warnAt ? 'warn' : ''
  return (
    <div className={`meter ${cls}`}>
      <i style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
    </div>
  )
}

const AVAILABILITY_LABEL: Record<Availability, string> = {
  available: 'available',
  degraded: 'degraded',
  unlicensed: 'licence',
  unbuilt: 'no model',
}

export function AvailabilityTag({ value }: { value: Availability }) {
  if (value === 'available') return null
  return <Tag kind={value}>{AVAILABILITY_LABEL[value]}</Tag>
}

const LICENCE_LABEL: Record<Licence, string> = {
  'apache-2.0': 'Apache-2.0',
  'bsd-3-clause': 'BSD-3',
  mit: 'MIT',
  'cc-by-4.0': 'CC BY 4.0',
  'agpl-3.0': 'AGPL-3.0',
  'research-only': 'research only',
  unknown: 'unlicensed',
}

export function LicenceTag({ licence }: { licence: Licence }) {
  if (licence === 'unknown') return null
  return <Tag kind={SHIPPABLE[licence] ? 'neutral' : 'unlicensed'}>{LICENCE_LABEL[licence]}</Tag>
}

/**
 * Operational state only.
 *
 * Accuracy and mAP are deliberately not rendered anywhere in the product. They
 * stay on `ModelDef.metric` because the registry and the training flow need
 * them, but a plant operator cannot act on a mAP, and a number like "0.510"
 * next to a safety check reads as a confidence in the check itself, which it
 * is not. What an operator can act on is whether the model is running.
 */
export function ModelCard({ model }: { model: ModelDef }) {
  const absent = model.status === 'absent'
  return (
    <article className={`model ${absent ? 'absent' : ''}`}>
      <div className="mn">{model.name}</div>
      <div className="ma">{model.arch}</div>
      {model.note ? <div className="mnote">{model.note}</div> : null}
      <div className="mrow">
        <LicenceTag licence={model.licence} />
        {model.status === 'deployed' ? <Tag kind="available">running</Tag> : null}
        {model.status === 'exported' ? <Tag kind="neutral">ready to deploy</Tag> : null}
        {model.status === 'trained' ? <Tag kind="neutral">needs export</Tag> : null}
        {model.status === 'degraded' ? <Tag kind="degraded">degraded</Tag> : null}
        {absent ? <Tag kind="unbuilt">not built</Tag> : null}
      </div>
      <div className="mv">
        <b>{absent ? '—' : model.classes.length || '—'}</b>
        <span>{model.classes.length === 1 ? 'class' : 'classes'}</span>
      </div>
    </article>
  )
}
