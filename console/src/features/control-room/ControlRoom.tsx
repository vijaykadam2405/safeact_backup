import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Icon } from '@/components/Icon'
import { Tag } from '@/components/primitives'
import { useConsole } from '@/state/console'
import type { Camera } from '@/domain/camera'
import { EVIDENCE } from '@/registry/fleet'

/**
 * The plant-floor view. Written for a safety officer standing at a wall
 * display, not for a manager at a desk.
 *
 * Three consequences that shape every decision below:
 *
 *  1. It is read from across a room, so type is larger, contrast is higher
 *     and there is no configuration anywhere on the page.
 *  2. Live video exists here and nowhere else. A camera is 3.81 Mbps and this
 *     is the only place on the plant LAN, so head office never sees this page.
 *  3. Inference is 1 fps. The overlay therefore updates once a second and the
 *     page says so — an operator who thinks they are watching 25 fps analysis
 *     will misread a gap as a miss.
 */

interface TileState {
  cameraId: string
  name: string
  zone: string
  people: number
  compliant: number
  alarm: 'none' | 'ppe' | 'fire' | 'nearmiss'
  lastTick: number
}

const ALARM_LABEL: Record<TileState['alarm'], string> = {
  none: '',
  ppe: 'PPE violation',
  fire: 'Smoke',
  nearmiss: 'Near miss',
}

/** Deterministic per camera, so the demo does not reshuffle on every render. */
function seedTile(index: number, ref: string, name: string, zone: string): TileState {
  const people = [3, 0, 5, 2, 1, 4, 0, 2, 6, 1, 0, 3][index % 12]
  const alarm: TileState['alarm'] =
    index === 5 ? 'ppe' : index === 8 ? 'nearmiss' : index === 2 ? 'ppe' : 'none'
  const compliant = alarm === 'ppe' ? Math.max(0, people - 2) : people
  return { cameraId: ref, name, zone, people, compliant, alarm, lastTick: 0 }
}

export function LiveWall({ cameras }: { cameras: Camera[] }) {
  const { liveFps } = useConsole()
  const { siteId } = useParams()
  const [tick, setTick] = useState(0)

  // One tick a second, mirroring the 1 fps inference rate the floor actually
  // gets. Nothing here fetches; it is the cadence that matters for the design.
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 1000 / liveFps)
    return () => clearInterval(t)
  }, [liveFps])

  const tiles = useMemo(
    () => cameras.map((c, i) => seedTile(i, c.id, c.name, c.zone)),
    [cameras],
  )

  const alarms = tiles.filter((t) => t.alarm !== 'none')
  const totalPeople = tiles.reduce((s, t) => s + t.people, 0)
  const ppeAlerts = tiles.reduce((s, t) => s + (t.people - t.compliant), 0)
  const clearCameras = tiles.filter((t) => t.alarm === 'none').length
  const recent = EVIDENCE.filter((e) => e.siteId === siteId).slice(0, 6)

  return (
    <div className="floor">
      <header className="floor-head">
        <div>
          <h1>Control room</h1>
        </div>
        <div className="floor-stats">
          <div className="fstat">
            <span className="fs-v num">{clearCameras}/{cameras.length}</span>
            <span className="fs-k">cameras clear</span>
          </div>
          <div className="fstat">
            <span className="fs-v num">{totalPeople}</span>
            <span className="fs-k">people detected</span>
          </div>
          <div className={`fstat ${ppeAlerts > 0 ? 'bad' : ''}`}>
            <span className="fs-v num">{ppeAlerts}</span>
            <span className="fs-k">PPE alerts</span>
          </div>
          <div className={`fstat ${alarms.length > 0 ? 'bad' : ''}`}>
            <span className="fs-v num">{alarms.length}</span>
            <span className="fs-k">active alerts</span>
          </div>
        </div>
      </header>

      <div className="floor-body">
        <div className="wall">
          {!cameras.length && <div className="access-message"><h2>No live cameras</h2><p>No online camera is registered for this plant. Add or enable one in the Cameras tab.</p></div>}
          {tiles.map((t) => (
            <article key={t.cameraId} className={`tile ${t.alarm !== 'none' ? `tile-${t.alarm}` : ''}`}>
              <div className="tile-feed">
                <Icon id="camera" className="tf-icon" />
                <span className="tf-live">
                  <span className="livedot" />
                  LIVE
                </span>
                {/* Overlay boxes are drawn on a canvas above the video in the
                    real build; the video path stays untouched and cheap. */}
                {t.people > 0 ? (
                  <span className="tf-boxes" aria-hidden="true">
                    {Array.from({ length: Math.min(t.people, 4) }).map((_, i) => (
                      <span
                        key={i}
                        className={`bx ${i < t.people - t.compliant ? 'bad' : ''}`}
                        style={{
                          left: `${12 + i * 21}%`,
                          top: `${34 + ((i * 13 + tick * 2) % 18)}%`,
                        }}
                      />
                    ))}
                  </span>
                ) : null}
                {t.alarm !== 'none' ? (
                  <span className={`tf-flag ${t.alarm}`}>{ALARM_LABEL[t.alarm]}</span>
                ) : null}
              </div>
              <div className="tile-foot">
                <span className="tl-name">
                  <b>{t.cameraId}</b> {t.name}
                </span>
                <span className="tl-count num">
                  {t.people === 0 ? (
                    <span className="muted">clear</span>
                  ) : (
                    <>
                      {t.compliant}/{t.people}
                    </>
                  )}
                </span>
              </div>
            </article>
          ))}
        </div>

        <aside className="floor-side">
          <div className="fs-head">Shift summary</div>
          <div className="fs-summary">
            <span><strong>{cameras.length}</strong> configured cameras</span>
            <span><strong>{alarms.length}</strong> cameras need attention</span>
            <span><strong>{ppeAlerts}</strong> PPE exceptions detected</span>
          </div>
          <div className="fs-head">Recent events</div>
          <div className="fs-list">
            {recent.length === 0 ? (
              <div className="empty">Nothing recorded on this shift.</div>
            ) : (
              recent.map((e) => (
                <div className="fs-ev" key={e.id}>
                  <span className={`sev ${e.severity}`} />
                  <div>
                    <div className="fe-head">{e.headline}</div>
                    <div className="fe-sub num">
                      {e.time} · {e.cameraRef} · {e.durationSec}s
                    </div>
                  </div>
                  <Tag kind={e.verdict === 'confirmed' ? 'unlicensed' : 'degraded'}>{e.verdict}</Tag>
                </div>
              ))
            )}
          </div>
          <div className="fs-note">
            Clips stay on this appliance. Head office sees the event, and pulls the clip only
            when somebody opens it.
          </div>
        </aside>
      </div>
    </div>
  )
}
