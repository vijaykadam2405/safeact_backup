import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  buildQueue,
  loadVerdicts,
  saveVerdicts,
  type Decision,
  type ProposalRun,
  type QueueItem,
  type Verdict,
} from '@/registry/discovery'

/**
 * Discovery review queue.
 *
 * A verification tool, not an annotation tool. The box is already drawn; the
 * job is to say whether it is right. That distinction is what keeps this
 * small: three keys handle the overwhelming majority of decisions, and
 * drawing only appears when the reviewer asks for it.
 *
 * Everything here is built for throughput. There are ~300 decisions in a
 * single run and the reviewer's time is the bottleneck in the whole pipeline,
 * so the mouse is optional and nothing requires a confirmation click.
 */

type Handle = 'nw' | 'ne' | 'sw' | 'se' | 'move'

const KEYS: { k: string; label: string; decision?: Decision }[] = [
  { k: 'A', label: 'correct', decision: 'accepted' },
  { k: 'R', label: 'wrong', decision: 'rejected' },
  { k: 'E', label: 'adjust' },
  { k: 'S', label: 'unsure', decision: 'unsure' },
  { k: 'U', label: 'undo' },
]

export function ReviewQueue() {
  const [run, setRun] = useState<ProposalRun | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [cursor, setCursor] = useState(0)
  const [verdicts, setVerdicts] = useState<Record<string, Verdict>>(loadVerdicts)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<[number, number, number, number] | null>(null)
  const [history, setHistory] = useState<string[]>([])
  const svgRef = useRef<SVGSVGElement>(null)
  const drag = useRef<{ handle: Handle; ox: number; oy: number; start: [number, number, number, number] } | null>(null)

  useEffect(() => {
    fetch('/discovery/proposals.json')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then(setRun)
      .catch((e) => setError(String(e)))
  }, [])

  const queue = useMemo<QueueItem[]>(() => (run ? buildQueue(run) : []), [run])
  const item = queue[cursor] ?? null

  useEffect(() => saveVerdicts(verdicts), [verdicts])

  // Start where the reviewer left off rather than at the top.
  useEffect(() => {
    if (!queue.length) return
    const first = queue.findIndex((q) => !verdicts[q.key])
    setCursor(first === -1 ? queue.length - 1 : first)
    // Only on load: afterwards the cursor is driven by decisions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queue.length])

  const advance = useCallback(
    (from: number) => {
      const next = queue.findIndex((q, i) => i > from && !verdicts[q.key])
      setCursor(next === -1 ? Math.min(from + 1, queue.length - 1) : next)
    },
    [queue, verdicts],
  )

  const decide = useCallback(
    (decision: Decision, xyxy?: [number, number, number, number]) => {
      if (!item) return
      setVerdicts((v) => ({
        ...v,
        [item.key]: { decision, xyxy, at: new Date().toISOString() },
      }))
      setHistory((h) => [...h, item.key])
      setEditing(false)
      setDraft(null)
      advance(cursor)
    },
    [item, cursor, advance],
  )

  const undo = useCallback(() => {
    setHistory((h) => {
      const last = h[h.length - 1]
      if (!last) return h
      setVerdicts((v) => {
        const next = { ...v }
        delete next[last]
        return next
      })
      const idx = queue.findIndex((q) => q.key === last)
      if (idx >= 0) setCursor(idx)
      return h.slice(0, -1)
    })
  }, [queue])

  const startEdit = useCallback(() => {
    if (!item?.box) return
    setDraft([...item.box.xyxy] as [number, number, number, number])
    setEditing(true)
  }, [item])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const k = e.key.toLowerCase()
      if (k === 'a' && item?.box) { e.preventDefault(); decide('accepted') }
      else if (k === 'r') { e.preventDefault(); decide('rejected') }
      else if (k === 's') { e.preventDefault(); decide('unsure') }
      else if (k === 'u') { e.preventDefault(); undo() }
      else if (k === 'e') { e.preventDefault(); startEdit() }
      else if (k === 'enter' && editing && draft) { e.preventDefault(); decide('adjusted', draft) }
      else if (k === 'escape' && editing) { e.preventDefault(); setEditing(false); setDraft(null) }
      else if (k === 'arrowright') { e.preventDefault(); setCursor((c) => Math.min(c + 1, queue.length - 1)) }
      else if (k === 'arrowleft') { e.preventDefault(); setCursor((c) => Math.max(c - 1, 0)) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [decide, undo, startEdit, editing, draft, item, queue.length])

  /* ---------- box dragging ---------------------------------------------- */
  const toSvg = (e: React.PointerEvent): [number, number] => {
    const svg = svgRef.current
    if (!svg || !item) return [0, 0]
    const r = svg.getBoundingClientRect()
    return [
      ((e.clientX - r.left) / r.width) * item.frame.w,
      ((e.clientY - r.top) / r.height) * item.frame.h,
    ]
  }

  const onDown = (handle: Handle) => (e: React.PointerEvent) => {
    if (!draft) return
    e.stopPropagation()
    ;(e.target as Element).setPointerCapture(e.pointerId)
    const [x, y] = toSvg(e)
    drag.current = { handle, ox: x, oy: y, start: [...draft] as [number, number, number, number] }
  }

  const onMove = (e: React.PointerEvent) => {
    if (!drag.current || !draft || !item) return
    const [x, y] = toSvg(e)
    const { handle, ox, oy, start } = drag.current
    const dx = x - ox
    const dy = y - oy
    let [x0, y0, x1, y1] = start
    if (handle === 'move') { x0 += dx; x1 += dx; y0 += dy; y1 += dy }
    if (handle === 'nw') { x0 += dx; y0 += dy }
    if (handle === 'ne') { x1 += dx; y0 += dy }
    if (handle === 'sw') { x0 += dx; y1 += dy }
    if (handle === 'se') { x1 += dx; y1 += dy }
    const clamp = (v: number, hi: number) => Math.max(0, Math.min(hi, v))
    setDraft([
      clamp(Math.min(x0, x1), item.frame.w),
      clamp(Math.min(y0, y1), item.frame.h),
      clamp(Math.max(x0, x1), item.frame.w),
      clamp(Math.max(y0, y1), item.frame.h),
    ])
  }

  const onUp = () => { drag.current = null }

  /* ---------- export ------------------------------------------------------ */
  const exportAnnotations = () => {
    if (!run) return
    const kept = queue
      .filter((q) => {
        const v = verdicts[q.key]
        return v && (v.decision === 'accepted' || v.decision === 'adjusted')
      })
      .map((q) => ({
        file: q.frame.file,
        camera: q.frame.camera,
        sceneId: q.frame.sceneId,
        width: q.frame.w,
        height: q.frame.h,
        label: run.prompt.replace(/\.$/, ''),
        xyxy: verdicts[q.key].xyxy ?? q.box?.xyxy,
        decision: verdicts[q.key].decision,
      }))
    const negatives = queue
      .filter((q) => q.boxIndex === null && verdicts[q.key]?.decision === 'rejected')
      .map((q) => ({ file: q.frame.file, camera: q.frame.camera, sceneId: q.frame.sceneId }))

    const blob = new Blob(
      [JSON.stringify({ prompt: run.prompt, model: run.model, annotations: kept, confirmedNegatives: negatives }, null, 1)],
      { type: 'application/json' },
    )
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'annotations.json'
    a.click()
    URL.revokeObjectURL(a.href)
  }

  /* ---------- render ------------------------------------------------------ */
  if (error) {
    return (
      <div className="rv-empty">
        <h2>No proposal run loaded</h2>
        <p>
          Could not read <code>/discovery/proposals.json</code> ({error}). Run the harvest,
          dedup and propose steps, then export the run into the console.
        </p>
      </div>
    )
  }
  if (!run) return <div className="rv-empty" role="status"><p>Loading proposals…</p></div>
  if (!item) return <div className="rv-empty"><h1>No proposals to review</h1><p>This review run contains no frames.</p></div>

  const done = Object.keys(verdicts).length
  const total = queue.length
  const counts = Object.values(verdicts).reduce<Record<string, number>>((a, v) => {
    a[v.decision] = (a[v.decision] ?? 0) + 1
    return a
  }, {})
  const box = draft ?? item.box?.xyxy ?? null
  const label = run.prompt.replace(/\.$/, '')

  return (
    <div className="review">
      <header className="rv-head workspace-heading">
        <div>
          <h1>Review: {label}</h1>
          <p>
            {item.frame.camera} · scene {item.frame.sceneId} · frame {item.frame.file} ·{' '}
            {item.box ? `proposal ${(item.boxIndex ?? 0) + 1} of ${item.frame.boxes.length}` : 'no proposal in this frame'}
          </p>
        </div>
        <div className="rv-progress">
          <div className="rvp-bar"><i style={{ width: `${(done / total) * 100}%` }} /></div>
          <div className="rvp-nums num">
            <b>{done}</b> / {total} reviewed
          </div>
          <div className="rvp-counts num">
            <span className="ok">{counts.accepted ?? 0} correct</span>
            <span className="no">{counts.rejected ?? 0} wrong</span>
            <span className="adj">{counts.adjusted ?? 0} adjusted</span>
            <span className="uns">{counts.unsure ?? 0} unsure</span>
          </div>
        </div>
      </header>

      <div className="rv-body">
        <div className="rv-stage">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${item.frame.w} ${item.frame.h}`}
            className="rv-svg"
            onPointerMove={onMove}
            onPointerUp={onUp}
          >
            <image href={`/discovery/frames/${item.frame.file}`} x={0} y={0}
                   width={item.frame.w} height={item.frame.h} />

            {/* Other proposals in the frame, dimmed: context without competing
                for the decision being made right now. */}
            {item.frame.boxes.map((b, i) =>
              i === item.boxIndex ? null : (
                <rect key={i} className="rv-other"
                      x={b.xyxy[0]} y={b.xyxy[1]}
                      width={b.xyxy[2] - b.xyxy[0]} height={b.xyxy[3] - b.xyxy[1]} />
              ),
            )}

            {box ? (
              <>
                <rect
                  className={`rv-box ${editing ? 'editing' : ''}`}
                  x={box[0]} y={box[1]} width={box[2] - box[0]} height={box[3] - box[1]}
                  onPointerDown={editing ? onDown('move') : undefined}
                />
                {editing
                  ? ([['nw', box[0], box[1]], ['ne', box[2], box[1]],
                      ['sw', box[0], box[3]], ['se', box[2], box[3]]] as const).map(
                      ([h, cx, cy]) => (
                        <rect key={h} className={`rv-handle h-${h}`}
                              x={cx - 7} y={cy - 7} width={14} height={14}
                              onPointerDown={onDown(h as Handle)} />
                      ),
                    )
                  : null}
              </>
            ) : null}
          </svg>

          {!item.box ? (
            <div className="rv-nobox">
              Nothing proposed here. Press <kbd>R</kbd> to confirm there is no {label} in this
              frame, or <kbd>S</kbd> if you cannot tell.
            </div>
          ) : null}
        </div>

        <aside className="rv-side">
          <div className="rvs-sec">
            <h4>This proposal</h4>
            {item.box ? (
              <dl>
                <div className="kv"><dt>Score</dt><dd>{item.box.score.toFixed(3)}</dd></div>
                <div className="kv"><dt>Box</dt><dd>{Math.round((box?.[2] ?? 0) - (box?.[0] ?? 0))} × {Math.round((box?.[3] ?? 0) - (box?.[1] ?? 0))}</dd></div>
                <div className="kv"><dt>Camera</dt><dd>{item.frame.camera}</dd></div>
                <div className="kv"><dt>Scene</dt><dd>{item.frame.sceneId}</dd></div>
              </dl>
            ) : (
              <p className="rvs-note">
                A frame with no proposal. Confirming it is genuinely empty gives the student a
                negative example, which is worth as much as a positive one.
              </p>
            )}
          </div>

          <div className="rvs-sec">
            <h4>Decide</h4>
            <div className="rv-actions">
              <button className="rva ok" disabled={!item.box} onClick={() => decide('accepted')}>
                <kbd>A</kbd> Correct
              </button>
              <button className="rva no" onClick={() => decide('rejected')}>
                <kbd>R</kbd> {item.box ? 'Wrong' : 'Confirm empty'}
              </button>
              <button className="rva adj" disabled={!item.box} onClick={startEdit}>
                <kbd>E</kbd> Adjust
              </button>
              <button className="rva uns" onClick={() => decide('unsure')}>
                <kbd>S</kbd> Unsure
              </button>
            </div>
            {editing ? (
              <div className="rv-editbar">
                Drag the box or its corners.
                <button className="rva ok sm" onClick={() => draft && decide('adjusted', draft)}>
                  <kbd>↵</kbd> Save
                </button>
                <button className="rva sm" onClick={() => { setEditing(false); setDraft(null) }}>
                  <kbd>Esc</kbd> Cancel
                </button>
              </div>
            ) : null}
            <button className="rva wide" onClick={undo} disabled={!history.length}>
              <kbd>U</kbd> Undo last
            </button>
          </div>

          <div className="rvs-sec">
            <h4>Keys</h4>
            <div className="rv-keys">
              {KEYS.map((k) => (
                <div key={k.k}><kbd>{k.k}</kbd> <span>{k.label}</span></div>
              ))}
              <div><kbd>←</kbd> <kbd>→</kbd> <span>move without deciding</span></div>
            </div>
          </div>

          <div className="rvs-sec">
            <button className="btn" onClick={exportAnnotations}>Export annotations</button>
            <p className="rvs-note" style={{ marginTop: 8 }}>
              Accepted and adjusted boxes become training data. Scene ids travel with them so
              the train/val split cannot put a frame and its near-twin on opposite sides.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
