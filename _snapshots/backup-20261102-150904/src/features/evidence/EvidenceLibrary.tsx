import { useMemo, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { Panel, Tag } from '@/components/primitives'
import { Icon } from '@/components/Icon'
import { EVENT_CATEGORIES, EVIDENCE, PLANTS, type EvidenceClip } from '@/registry/fleet'

const VERDICT_TAG: Record<string, string> = {
  confirmed: 'unlicensed',
  review: 'degraded',
  pass: 'available',
}

const PASS2_LABEL: Record<EvidenceClip['pass2'], string> = {
  upheld: 'pass 2 upheld',
  overturned: 'pass 2 overturned',
  pending: 'pass 2 pending',
  'n/a': '',
}

/**
 * Evidence library.
 *
 * Every clip the system kept, filterable the way an investigation actually
 * runs: by what happened, then where, then how it was adjudicated. Categories
 * are the operator's vocabulary, not the model's — "near miss" is one filter
 * even though it is produced by three capabilities across two modules.
 */
export function EvidenceLibrary() {
  const { siteId } = useParams()
  const plantEvidence = EVIDENCE.filter(event => event.siteId === siteId)
  const [params, setParams] = useSearchParams()
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const category = params.get('category') ?? 'all'
  const site = siteId ?? ''
  const verdict = params.get('verdict') ?? 'all'

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value === 'all') next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
  }

  const clips = useMemo(
    () =>
      plantEvidence.filter(
        (e) =>
          (category === 'all' || e.categoryId === category) &&
          (site === 'all' || e.siteId === site) &&
          (verdict === 'all' || e.verdict === verdict),
      ),
    [category, site, verdict, plantEvidence],
  )

  const selected = clips.find((c) => c.id === selectedId) ?? clips[0] ?? null
  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const e of EVIDENCE.filter(event => event.siteId === siteId)) m.set(e.categoryId, (m.get(e.categoryId) ?? 0) + 1)
    return m
  }, [siteId])

  const plantName = (id: string) => PLANTS.find((p) => p.id === id)?.city ?? id

  return (
    <>
      <div className="shead">
        <div className="ttl">
          <h1>Evidence</h1>
        </div>
      </div>

      <div className="filterbar">
        <div className="fb-group">
          <span className="fb-lab">Category</span>
          <div className="fb-chips">
            <button className={`fchip ${category === 'all' ? 'on' : ''}`} onClick={() => setParam('category', 'all')}>
              All <span className="num">{plantEvidence.length}</span>
            </button>
            {EVENT_CATEGORIES.filter((c) => counts.get(c.id)).map((c) => (
              <button
                key={c.id}
                className={`fchip sev-${c.severity} ${category === c.id ? 'on' : ''}`}
                onClick={() => setParam('category', c.id)}
                title={c.description}
              >
                {c.name} <span className="num">{counts.get(c.id)}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="fb-row">
          <label className="fb-sel">
            <span className="fb-lab">Plant</span>
            <select value={site} disabled aria-label="Evidence plant">
              {PLANTS.filter(plant => plant.id === siteId).map((p) => (
                <option key={p.id} value={p.id}>{p.city}</option>
              ))}
            </select>
          </label>
          <label className="fb-sel">
            <span className="fb-lab">Verdict</span>
            <select value={verdict} onChange={(e) => setParam('verdict', e.target.value)}>
              <option value="all">Any</option>
              <option value="confirmed">Confirmed</option>
              <option value="review">Needs review</option>
            </select>
          </label>
        </div>
      </div>

      <div className="ev-split">
        <Panel title="Clips" hint={`${clips.length} of ${plantEvidence.length}`}>
          <div className="cliplist">
            {clips.length === 0 ? (
              <div className="empty">
                No clips match this filter. Widen the category or pick another plant.
              </div>
            ) : (
              clips.map((c) => (
                <button
                  key={c.id}
                  className={`cliprow ${selected?.id === c.id ? 'on' : ''}`}
                  onClick={() => setSelectedId(c.id)}
                >
                  <span className={`sev ${c.severity}`} />
                  <span className="cr-thumb">
                    <Icon id="camera" />
                    <span className="cr-dur num">{c.durationSec}s</span>
                  </span>
                  <span className="cr-main">
                    <span className="cr-head">{c.headline}</span>
                    <span className="cr-sub num">
                      {plantName(c.siteId)} · {c.cameraRef} {c.cameraName} · {c.time}
                    </span>
                  </span>
                  <Tag kind={VERDICT_TAG[c.verdict]}>{c.verdict}</Tag>
                </button>
              ))
            )}
          </div>
        </Panel>

        {selected ? (
          <Panel title="Clip" hint={`${selected.cameraRef} · ${selected.time}`}>
            <div className="player">
              <div className="player-stage">
                <Icon id="camera" className="ps-icon" />
                <div className="ps-text">
                  Clip streams from {plantName(selected.siteId)} on request
                </div>
                <div className="ps-sub num">
                  {selected.durationSec}s · {selected.cameraRef} {selected.cameraName}
                </div>
              </div>
              <div className="player-bar">
                <span className="pb-dot" />
                <span className="pb-track"><i style={{ width: '38%' }} /></span>
                <span className="num">0:07 / 0:{String(selected.durationSec).padStart(2, '0')}</span>
              </div>
            </div>

            <div className="isec">
              <h4>Detection</h4>
              <dl>
                <div className="kv"><dt>Category</dt><dd>{EVENT_CATEGORIES.find((c) => c.id === selected.categoryId)?.name}</dd></div>
                <div className="kv"><dt>Raised by</dt><dd>{selected.moduleId}</dd></div>
                <div className="kv"><dt>Verdict</dt><dd>{selected.verdict}</dd></div>
                {selected.pass2 !== 'n/a' ? (
                  <div className="kv"><dt>Re-score</dt><dd>{PASS2_LABEL[selected.pass2]}</dd></div>
                ) : null}
                {selected.acknowledgedBy ? (
                  <div className="kv"><dt>Acknowledged</dt><dd>{selected.acknowledgedBy}</dd></div>
                ) : null}
              </dl>
              <div className="note" style={{ marginTop: 10 }}>{selected.detail}</div>
              {selected.pass2 === 'overturned' ? (
                <div className="note warn" style={{ marginTop: 8 }}>
                  Pass 1 flagged this at 1 fps and pass 2 disagreed on re-scoring at 6 fps. Worth a
                  human look before it counts against the shift.
                </div>
              ) : null}
            </div>

            <div className="isec">
              <button className="btn">Acknowledge</button>
              <button className="btn ghost" style={{ marginTop: 7 }}>Add to report</button>
            </div>
          </Panel>
        ) : null}
      </div>
    </>
  )
}
