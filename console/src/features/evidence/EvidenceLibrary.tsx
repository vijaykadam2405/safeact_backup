import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useParams, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Film,
  Maximize2,
  Pause,
  Play,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  Video,
  X,
  XCircle,
} from 'lucide-react'
import { InfoTooltip } from '@/components/InfoTooltip'
import { EmptyState } from '@/components/KpiTile'
import { usePlants } from '@/hooks/data'
import { moduleById, RESOLVED_MODULES } from '@/registry'
import { EVENT_CATEGORIES, EVIDENCE, type EvidenceClip } from '@/registry/fleet'

interface ClipOverride {
  verdict?: EvidenceClip['verdict']
  acknowledgedBy?: string
}

interface SentReportRecord {
  id: string
  sentAt: string
  recipient: string
  clipCount: number
  title: string
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function formatClipDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  if (!y || !m || !d) return isoDate
  return `${String(d).padStart(2, '0')} ${MONTHS[m - 1] ?? ''} ${y}`
}

function formatDuration(totalSec: number): string {
  const mins = Math.floor(totalSec / 60)
  const secs = Math.floor(totalSec % 60)
  return `${mins}:${String(secs).padStart(2, '0')}`
}

const VERDICT_META: Record<EvidenceClip['verdict'], { label: string; tone: 'ok' | 'warn' | 'crit' }> = {
  confirmed: { label: 'Confirmed', tone: 'ok' },
  review: { label: 'Needs review', tone: 'warn' },
  pass: { label: 'False alarm', tone: 'crit' },
}

const PASS2_LABEL: Record<EvidenceClip['pass2'], string> = {
  upheld: 'Pass 2 upheld (6 fps)',
  overturned: 'Pass 2 overturned (6 fps)',
  pending: 'Pass 2 re-scoring queued',
  'n/a': '',
}

function RecordedClipStage({
  clip,
  plantName,
  moduleName,
  playing,
  playSec,
  onTogglePlay,
  onSeek,
  large = false,
  onExpand,
}: {
  clip: EvidenceClip
  plantName: string
  moduleName: string
  playing: boolean
  playSec: number
  onTogglePlay: () => void
  onSeek: (sec: number) => void
  large?: boolean
  onExpand?: () => void
}) {
  const tone = clip.severity === 'critical' ? 'crit' : clip.severity === 'warning' ? 'warn' : 'ok'
  const progressPct = clip.durationSec > 0 ? Math.min(100, (playSec / clip.durationSec) * 100) : 0

  return (
    <div className="er-player-shell">
      <div className={`er-stage ${large ? 'er-stage-large' : ''}`}>
        <div className="cr-scene-grid" aria-hidden="true" />
        <div className="cr-scene-horizon" aria-hidden="true" />

        <div className="er-stage-hud">
          <span className={`er-rec-badge ${tone}`}>
            <i aria-hidden="true" />
            RECORDED CLIP
          </span>
          <span className="er-timestamp-pill num">
            <Calendar size={12} aria-hidden="true" />
            {formatClipDate(clip.date)} · {clip.time}
          </span>
        </div>

        <div className="er-stage-detection" aria-hidden="true">
          <div className={`er-det-frame tone-${tone}`}>
            <span className="er-det-tag">
              {moduleName.toUpperCase()} · {clip.cameraRef}
            </span>
          </div>
        </div>

        <button
          type="button"
          className={`er-center-play ${playing ? 'is-playing' : ''}`}
          onClick={onTogglePlay}
          aria-label={playing ? 'Pause recorded clip' : 'Play recorded clip'}
        >
          {playing ? <Pause size={20} /> : <Play size={20} />}
        </button>

        <div className="er-stage-caption">
          <span>{plantName} · {clip.cameraRef} {clip.cameraName}</span>
          {onExpand && (
            <button
              type="button"
              className="er-stage-expand"
              onClick={onExpand}
              aria-label="Expand recorded clip"
              title="Expand player"
            >
              <Maximize2 size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="er-transport">
        <button
          type="button"
          className="er-transport-btn"
          onClick={onTogglePlay}
          aria-label={playing ? 'Pause clip' : 'Play clip'}
        >
          {playing ? <Pause size={14} /> : <Play size={14} />}
        </button>

        <input
          type="range"
          min={0}
          max={clip.durationSec}
          step={1}
          value={playSec}
          onChange={e => onSeek(Number(e.target.value))}
          className="er-scrubber"
          aria-label="Seek clip timeline"
          style={{ ['--er-progress' as string]: `${progressPct}%` }}
        />

        <span className="er-timecode num">
          {formatDuration(playSec)} / {formatDuration(clip.durationSec)}
        </span>
      </div>
    </div>
  )
}

/**
 * Evidence Room.
 *
 * Clean chronological library of recorded incident clips with date, time,
 * main detection module filters, semantic review colors, and Admin report dispatch.
 */
export function EvidenceLibrary() {
  const directory = usePlants()
  const { siteId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const location = useLocation()

  const [search, setSearch] = useState('')
  const [overrides, setOverrides] = useState<Record<string, ClipOverride>>({})
  const [reportClipIds, setReportClipIds] = useState<string[]>([])
  const [reportTitle, setReportTitle] = useState('Shift Safety & Compliance Incident Report')
  const [reportNotes, setReportNotes] = useState('')
  const [sentReports, setSentReports] = useState<SentReportRecord[]>([])
  const [playing, setPlaying] = useState(false)
  const [playSec, setPlaySec] = useState(0)
  const [expandedOpen, setExpandedOpen] = useState(false)
  const expandDialogRef = useRef<HTMLDialogElement>(null)

  const selectedId = params.get('clip')
  const camera = params.get('camera') ?? 'all'
  const moduleFilter = params.get('module') ?? 'all'
  const category = params.get('category') ?? 'all'
  const verdict = params.get('verdict') ?? 'all'
  const dateFilter = params.get('date') ?? 'all'

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (!value || value === 'all') next.delete(key)
    else next.set(key, value)
    if (key === 'module') next.delete('category')
    if (key !== 'clip') next.delete('clip')
    setParams(next, { replace: true, state: location.state })
  }

  const plantEvidence = useMemo(() => {
    return EVIDENCE.filter(event => event.siteId === siteId).map(event => {
      const patch = overrides[event.id]
      if (!patch) return event
      return {
        ...event,
        verdict: patch.verdict ?? event.verdict,
        acknowledgedBy: patch.acknowledgedBy ?? event.acknowledgedBy,
      }
    })
  }, [siteId, overrides])

  const dateChoices = useMemo(() => {
    const map = new Map<string, number>()
    for (const item of plantEvidence) {
      map.set(item.date, (map.get(item.date) ?? 0) + 1)
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  }, [plantEvidence])

  const cameraChoices = useMemo(() => {
    return [...new Map(plantEvidence.map(event => [event.cameraRef, event.cameraName])).entries()].sort((a, b) =>
      a[0].localeCompare(b[0]),
    )
  }, [plantEvidence])

  const moduleCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of plantEvidence) {
      counts.set(item.moduleId, (counts.get(item.moduleId) ?? 0) + 1)
    }
    return counts
  }, [plantEvidence])

  const clips = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = plantEvidence.filter(item => {
      if (moduleFilter !== 'all' && item.moduleId !== moduleFilter) return false
      if (category !== 'all' && item.categoryId !== category) return false
      if (camera !== 'all' && item.cameraRef !== camera) return false
      if (verdict !== 'all' && item.verdict !== verdict) return false
      if (dateFilter !== 'all' && item.date !== dateFilter) return false
      if (q) {
        const modName = moduleById(item.moduleId)?.name ?? item.moduleId
        const hay = `${item.headline} ${item.detail} ${item.cameraRef} ${item.cameraName} ${modName} ${item.date} ${item.time}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
    return [...filtered].sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`))
  }, [plantEvidence, moduleFilter, category, camera, verdict, dateFilter, search])

  const selectedIndex = clips.findIndex(c => c.id === selectedId)
  const selected = (selectedIndex >= 0 ? clips[selectedIndex] : clips[0]) ?? null

  useEffect(() => {
    setPlaying(false)
    setPlaySec(selected ? Math.min(4, Math.floor(selected.durationSec * 0.25)) : 0)
  }, [selected?.id])

  useEffect(() => {
    if (!playing || !selected) return
    const timer = window.setInterval(() => {
      setPlaySec(prev => {
        if (prev + 1 >= selected.durationSec) {
          setPlaying(false)
          return selected.durationSec
        }
        return prev + 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [playing, selected])

  useEffect(() => {
    const dialog = expandDialogRef.current
    if (!dialog) return
    if (expandedOpen) {
      if (!dialog.open) dialog.showModal?.()
    } else if (dialog.open) {
      dialog.close()
    }
  }, [expandedOpen])

  const plantName = (id: string) => directory.find(p => p.id === id)?.city ?? id
  const categoryName = (id: string) => EVENT_CATEGORIES.find(c => c.id === id)?.name ?? id
  const moduleName = (id: string) => moduleById(id)?.name ?? id

  const needsReviewCount = plantEvidence.filter(c => c.verdict === 'review').length
  const confirmedCount = plantEvidence.filter(c => c.verdict === 'confirmed').length
  const criticalCount = plantEvidence.filter(c => c.severity === 'critical').length

  const stepClip = (delta: number) => {
    if (clips.length === 0) return
    const cur = selected ? clips.findIndex(c => c.id === selected.id) : 0
    const nextIdx = (cur + delta + clips.length) % clips.length
    setParam('clip', clips[nextIdx].id)
  }

  const updateClipOverride = (id: string, patch: ClipOverride) => {
    setOverrides(prev => ({
      ...prev,
      [id]: { ...prev[id], ...patch },
    }))
  }

  const toggleClipInReport = (clipId: string) => {
    setReportClipIds(prev => (prev.includes(clipId) ? prev.filter(id => id !== clipId) : [...prev, clipId]))
  }

  const reportClips = useMemo(
    () => plantEvidence.filter(clip => reportClipIds.includes(clip.id)),
    [plantEvidence, reportClipIds],
  )

  const handleSendReportToAdmin = () => {
    if (reportClips.length === 0) return
    const now = new Date()
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`
    const newRecord: SentReportRecord = {
      id: `RPT-${String(sentReports.length + 1).padStart(3, '0')}`,
      sentAt: `Today · ${timeStr}`,
      recipient: 'Admin',
      clipCount: reportClips.length,
      title: reportTitle.trim() || 'Shift Safety & Compliance Incident Report',
    }
    setSentReports(prev => [newRecord, ...prev])
    setReportClipIds([])
    setReportNotes('')
  }

  const selectedInReport = selected ? reportClipIds.includes(selected.id) : false
  const selectedModuleName = selected ? moduleName(selected.moduleId) : ''
  const selectedCategoryName = selected ? categoryName(selected.categoryId) : ''

  return (
    <section className="er-page" aria-labelledby="evidence-room-heading">
      <header className="control-heading">
        <div className="control-heading-title">
          <div className="title-with-info">
            <h1 id="evidence-room-heading">Evidence Room</h1>
            <InfoTooltip
              title="Evidence Room"
              description="Review recorded incident clips organized by recorded date, time, camera, and detection model."
            />
          </div>
          <p className="control-subtitle">
            Browse recorded clips with date and time stamps, inspect detections, and log review verdicts.
          </p>
        </div>
      </header>

      <div className="er-kpis">
        <button type="button" className={`er-kpi-btn ${verdict === 'all' ? 'active' : ''}`} onClick={() => setParam('verdict', 'all')}>
          <article className="kpi er-kpi-card">
            <div className="er-kpi-head">
              <span className="kpi-k">Recorded Clips</span>
              <span className="er-kpi-icon tone-accent" aria-hidden="true"><Film size={15} /></span>
            </div>
            <strong className="kpi-v num">{plantEvidence.length}</strong>
            <span className="kpi-h">All recorded detections</span>
          </article>
        </button>

        <button
          type="button"
          className={`er-kpi-btn ${verdict === 'review' ? 'active' : ''}`}
          onClick={() => setParam('verdict', verdict === 'review' ? 'all' : 'review')}
        >
          <article className="kpi warn er-kpi-card">
            <div className="er-kpi-head">
              <span className="kpi-k">Needs Review</span>
              <span className="er-kpi-icon tone-warn" aria-hidden="true"><Clock size={15} /></span>
            </div>
            <strong className="kpi-v num">{needsReviewCount}</strong>
            <span className="kpi-h">Click to filter pending items</span>
          </article>
        </button>

        <button
          type="button"
          className={`er-kpi-btn ${verdict === 'confirmed' ? 'active' : ''}`}
          onClick={() => setParam('verdict', verdict === 'confirmed' ? 'all' : 'confirmed')}
        >
          <article className="kpi good er-kpi-card">
            <div className="er-kpi-head">
              <span className="kpi-k">Confirmed</span>
              <span className="er-kpi-icon tone-ok" aria-hidden="true"><CheckCircle2 size={15} /></span>
            </div>
            <strong className="kpi-v num">{confirmedCount}</strong>
            <span className="kpi-h">Verified incidents</span>
          </article>
        </button>

        <div className="er-kpi-static">
          <article className="kpi bad er-kpi-card">
            <div className="er-kpi-head">
              <span className="kpi-k">Critical Events</span>
              <span className="er-kpi-icon tone-crit" aria-hidden="true"><ShieldAlert size={15} /></span>
            </div>
            <strong className="kpi-v num">{criticalCount}</strong>
            <span className="kpi-h">{dateChoices.length} recorded day{dateChoices.length === 1 ? '' : 's'}</span>
          </article>
        </div>
      </div>

      {selectedId && selectedId !== selected?.id && (
        <p role="status" className="note">
          Selected clip is hidden by current filters. Showing the first matching recorded clip instead.
        </p>
      )}

      <div className="er-toolbar">
        <div className="er-toolbar-controls">
          <label className="er-filter-field er-search-field">
            <span>Search</span>
            <div className="er-search-box">
              <Search size={14} aria-hidden="true" />
              <input
                type="search"
                placeholder="Clip, camera, or headline..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
          </label>

          <label className="er-filter-field">
            <span>Date</span>
            <select value={dateFilter} onChange={e => setParam('date', e.target.value)}>
              <option value="all">All dates ({plantEvidence.length})</option>
              {dateChoices.map(([isoDate, count]) => (
                <option key={isoDate} value={isoDate}>
                  {formatClipDate(isoDate)} ({count})
                </option>
              ))}
            </select>
          </label>

          <label className="er-filter-field">
            <span>Camera</span>
            <select value={camera} onChange={e => setParam('camera', e.target.value)}>
              <option value="all">All cameras</option>
              {camera !== 'all' && !cameraChoices.some(([id]) => id === camera) && <option value={camera}>{camera}</option>}
              {cameraChoices.map(([id, name]) => (
                <option key={id} value={id}>
                  {id} · {name}
                </option>
              ))}
            </select>
          </label>

          <label className="er-filter-field">
            <span>Verdict</span>
            <select value={verdict} onChange={e => setParam('verdict', e.target.value)}>
              <option value="all">All verdicts</option>
              <option value="review">Needs review</option>
              <option value="confirmed">Confirmed</option>
              <option value="pass">False alarm</option>
            </select>
          </label>
        </div>

        <div className="er-category-strip" role="group" aria-label="Filter by AI model">
          <button
            type="button"
            className={`er-cat-pill ${moduleFilter === 'all' ? 'active' : ''}`}
            onClick={() => setParam('module', 'all')}
          >
            <span>All Models</span>
            <strong className="num">{plantEvidence.length}</strong>
          </button>
          {RESOLVED_MODULES.filter(m => moduleCounts.get(m.id)).map(m => (
            <button
              key={m.id}
              type="button"
              className={`er-cat-pill ${moduleFilter === m.id ? 'active' : ''}`}
              onClick={() => setParam('module', moduleFilter === m.id ? 'all' : m.id)}
              title={m.tagline}
            >
              <span>{m.name}</span>
              <strong className="num">{moduleCounts.get(m.id)}</strong>
            </button>
          ))}
        </div>
      </div>

      <div className="er-workspace">
        <section className="panel er-list-panel" aria-label="Recorded clips">
          <header className="er-panel-head">
            <div>
              <h2>Recorded Clips</h2>
              <span className="num">{clips.length} of {plantEvidence.length} showing</span>
            </div>
            {clips.length > 1 && (
              <div className="er-step-btns">
                <button type="button" className="er-icon-btn" onClick={() => stepClip(-1)} aria-label="Previous clip" title="Previous clip">
                  <ChevronLeft size={15} />
                </button>
                <button type="button" className="er-icon-btn" onClick={() => stepClip(1)} aria-label="Next clip" title="Next clip">
                  <ChevronRight size={15} />
                </button>
              </div>
            )}
          </header>

          <div className="er-cliplist">
            {clips.length === 0 ? (
              <EmptyState title="No recorded clips match">
                Adjust the model, date, camera, or verdict filter to inspect recorded clips.
              </EmptyState>
            ) : (
              clips.map(clip => {
                const isSelected = selected?.id === clip.id
                const vMeta = VERDICT_META[clip.verdict]
                return (
                  <button
                    key={clip.id}
                    type="button"
                    className={`er-clip-card ${isSelected ? 'active' : ''}`}
                    onClick={() => setParam('clip', clip.id)}
                  >
                    <span className={`er-clip-bar ${vMeta.tone}`} aria-hidden="true" />
                    <div className="er-clip-thumb" aria-hidden="true">
                      <Video size={15} />
                      <span className="er-thumb-cam num">{clip.cameraRef}</span>
                      <span className="er-thumb-dur num">{formatDuration(clip.durationSec)}</span>
                    </div>

                    <div className="er-clip-body">
                      <div className="er-clip-top">
                        <strong className="er-clip-title">{clip.headline}</strong>
                        <span className={`er-verdict-pill tone-${vMeta.tone}`}>{vMeta.label}</span>
                      </div>

                      <div className="er-clip-datetime num">
                        <span className="er-dt-item">
                          <Calendar size={12} aria-hidden="true" />
                          {formatClipDate(clip.date)}
                        </span>
                        <span className="er-dt-item">
                          <Clock size={12} aria-hidden="true" />
                          {clip.time}
                        </span>
                        <span className="er-dt-cam">
                          <Camera size={12} aria-hidden="true" />
                          {clip.cameraRef} · {clip.cameraName}
                        </span>
                      </div>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </section>

        <section className="panel er-detail-panel" aria-label="Selected clip inspection">
          {selected ? (
            <>
              <header className="er-detail-head">
                <div className="er-detail-title-wrap">
                  <div className="er-detail-badges">
                    <span className={`er-verdict-pill tone-${VERDICT_META[selected.verdict].tone}`}>
                      {VERDICT_META[selected.verdict].label}
                    </span>
                    <span className="er-module-chip">{selectedModuleName}</span>
                    {selectedInReport && (
                      <span className="er-report-chip">
                        <FileText size={11} aria-hidden="true" /> In report
                      </span>
                    )}
                  </div>
                  <h2>{selected.headline}</h2>
                  <p className="er-detail-sub num">
                    {formatClipDate(selected.date)} · {selected.time} · {selected.cameraRef} {selected.cameraName}
                  </p>
                </div>
              </header>

              <RecordedClipStage
                clip={selected}
                plantName={plantName(selected.siteId)}
                moduleName={selectedModuleName}
                playing={playing}
                playSec={playSec}
                onTogglePlay={() => setPlaying(prev => !prev)}
                onSeek={sec => {
                  setPlaying(false)
                  setPlaySec(sec)
                }}
                onExpand={() => setExpandedOpen(true)}
              />

              <div className="er-detail-section">
                <h3>Recorded Clip Details</h3>
                <div className="er-kv-grid">
                  <div className="er-kv-item">
                    <span>Recorded Date</span>
                    <strong className="num">{formatClipDate(selected.date)}</strong>
                  </div>
                  <div className="er-kv-item">
                    <span>Recorded Time</span>
                    <strong className="num">{selected.time}</strong>
                  </div>
                  <div className="er-kv-item">
                    <span>Clip Duration</span>
                    <strong className="num">{formatDuration(selected.durationSec)} ({selected.durationSec}s)</strong>
                  </div>
                  <div className="er-kv-item">
                    <span>Camera Source</span>
                    <strong>{selected.cameraRef} · {selected.cameraName}</strong>
                  </div>
                  <div className="er-kv-item">
                    <span>AI Model</span>
                    <strong>{selectedModuleName}</strong>
                  </div>
                  <div className="er-kv-item">
                    <span>Reviewed By</span>
                    <strong>{selected.acknowledgedBy ?? 'Pending operator sign-off'}</strong>
                  </div>
                </div>

                {selected.pass2 !== 'n/a' && (
                  <div className="er-pass2-row">
                    <span>Secondary Verification</span>
                    <strong className="num">{PASS2_LABEL[selected.pass2]}</strong>
                  </div>
                )}

                <div className="er-note-box">
                  <strong>{selectedCategoryName}:</strong> {selected.detail}
                </div>

                {selected.pass2 === 'overturned' && (
                  <div className="note warn" style={{ marginTop: 10 }}>
                    <AlertTriangle size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} aria-hidden="true" />
                    Pass 1 flagged this at 1 fps and pass 2 disagreed during 6 fps re-scoring. Inspect before shift escalation.
                  </div>
                )}
              </div>

              <div className="er-actions-bar" role="group" aria-label="Clip verdict and report actions">
                <button
                  type="button"
                  className={`er-action-btn er-btn-confirm ${selected.verdict === 'confirmed' ? 'is-active' : 'is-inactive'}`}
                  onClick={() =>
                    updateClipOverride(selected.id, {
                      verdict: 'confirmed',
                      acknowledgedBy: 'Admin',
                    })
                  }
                >
                  <CheckCircle2 size={14} aria-hidden="true" />
                  <span>Confirmed</span>
                </button>

                <button
                  type="button"
                  className={`er-action-btn er-btn-false ${selected.verdict === 'pass' ? 'is-active' : ''}`}
                  onClick={() =>
                    updateClipOverride(selected.id, {
                      verdict: 'pass',
                      acknowledgedBy: 'Admin',
                    })
                  }
                >
                  <XCircle size={14} aria-hidden="true" />
                  <span>Clear / False Alarm</span>
                </button>

                <button
                  type="button"
                  className={`er-action-btn er-btn-report ${selectedInReport ? 'is-active' : ''}`}
                  onClick={() => toggleClipInReport(selected.id)}
                >
                  <FileText size={14} aria-hidden="true" />
                  <span>Add to Report</span>
                </button>
              </div>

              {(reportClips.length > 0 || sentReports.length > 0) && (
                <div className="er-report-builder">
                  {reportClips.length > 0 && (
                    <div className="er-report-card">
                      <div className="er-report-head">
                        <div>
                          <h3>Incident Report Draft ({reportClips.length})</h3>
                          <span>Compiled for Admin review &amp; sign-off</span>
                        </div>
                        <span className="er-admin-pill">To: Admin</span>
                      </div>

                      <input
                        type="text"
                        className="er-report-input"
                        value={reportTitle}
                        onChange={e => setReportTitle(e.target.value)}
                        aria-label="Report title"
                      />

                      <ul className="er-report-items">
                        {reportClips.map(item => (
                          <li key={item.id}>
                            <div className="er-report-item-main">
                              <strong>{item.headline}</strong>
                              <span className="num">
                                {formatClipDate(item.date)} · {item.time} · {item.cameraRef} · {VERDICT_META[item.verdict].label}
                              </span>
                            </div>
                            <button
                              type="button"
                              className="er-icon-btn"
                              onClick={() => toggleClipInReport(item.id)}
                              aria-label={`Remove ${item.headline} from report`}
                              title="Remove from report"
                            >
                              <Trash2 size={13} />
                            </button>
                          </li>
                        ))}
                      </ul>

                      <textarea
                        rows={2}
                        className="er-report-notes"
                        placeholder="Add shift remarks or corrective action notes for Admin..."
                        value={reportNotes}
                        onChange={e => setReportNotes(e.target.value)}
                      />

                      <button type="button" className="er-send-report-btn" onClick={handleSendReportToAdmin}>
                        <Send size={14} aria-hidden="true" />
                        <span>Send Report to Admin ({reportClips.length} clip{reportClips.length === 1 ? '' : 's'})</span>
                      </button>
                    </div>
                  )}

                  {sentReports.length > 0 && (
                    <div className="er-sent-list" role="status">
                      {sentReports.slice(0, 3).map(rep => (
                        <div key={rep.id} className="er-sent-item">
                          <CheckCircle2 size={14} aria-hidden="true" />
                          <div>
                            <strong>{rep.id} sent to {rep.recipient}</strong>
                            <span className="num">
                              {rep.title} · {rep.clipCount} clip{rep.clipCount === 1 ? '' : 's'} · {rep.sentAt}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <EmptyState title="No clip selected">Choose a recorded clip from the list to inspect its footage and details.</EmptyState>
          )}
        </section>
      </div>

      <dialog
        ref={expandDialogRef}
        className="cr-expand-dialog"
        aria-label={selected ? `${selected.cameraRef} recorded clip player` : 'Expanded clip player'}
        onCancel={event => {
          event.preventDefault()
          setExpandedOpen(false)
        }}
        onClick={event => {
          if (event.target === expandDialogRef.current) setExpandedOpen(false)
        }}
      >
        {selected && (
          <div className="cr-expand-shell">
            <header className="cr-expand-head">
              <div>
                <h2>{selected.headline}</h2>
                <p className="num">
                  {formatClipDate(selected.date)} · {selected.time} · {selected.cameraRef} {selected.cameraName}
                </p>
              </div>
              <div className="cr-expand-actions">
                <button
                  type="button"
                  className="cr-icon-btn"
                  onClick={() => stepClip(-1)}
                  aria-label="Previous clip"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  className="cr-icon-btn"
                  onClick={() => stepClip(1)}
                  aria-label="Next clip"
                >
                  <ChevronRight size={16} />
                </button>
                <button
                  type="button"
                  className="cr-icon-btn"
                  onClick={() => setExpandedOpen(false)}
                  aria-label="Close expanded clip"
                >
                  <X size={16} />
                </button>
              </div>
            </header>

            <div className="cr-expand-body">
              <div className="cr-expand-stage">
                <RecordedClipStage
                  clip={selected}
                  plantName={plantName(selected.siteId)}
                  moduleName={selectedModuleName}
                  playing={playing}
                  playSec={playSec}
                  onTogglePlay={() => setPlaying(prev => !prev)}
                  onSeek={sec => {
                    setPlaying(false)
                    setPlaySec(sec)
                  }}
                  large
                />
              </div>

              <aside className="cr-expand-meta">
                <div className="cr-expand-panel">
                  <h3>Recorded Metadata</h3>
                  <dl className="cr-diag-kv cr-diag-kv-full">
                    <div>
                      <dt>Date</dt>
                      <dd className="num">{formatClipDate(selected.date)}</dd>
                    </div>
                    <div>
                      <dt>Time</dt>
                      <dd className="num">{selected.time}</dd>
                    </div>
                    <div>
                      <dt>Camera</dt>
                      <dd className="num">{selected.cameraRef}</dd>
                    </div>
                    <div>
                      <dt>Duration</dt>
                      <dd className="num">{formatDuration(selected.durationSec)}</dd>
                    </div>
                    <div className="cr-diag-span">
                      <dt>Location</dt>
                      <dd>{plantName(selected.siteId)} · {selected.cameraName}</dd>
                    </div>
                    <div className="cr-diag-span">
                      <dt>AI Model</dt>
                      <dd>{selectedModuleName}</dd>
                    </div>
                  </dl>
                </div>

                <div className="cr-expand-panel">
                  <h3>Observation</h3>
                  <p className="er-modal-note">{selected.detail}</p>
                </div>
              </aside>
            </div>
          </div>
        )}
      </dialog>
    </section>
  )
}
