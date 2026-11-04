import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import outline from '@/data/india.json'
import type { PlantSummary } from '@/registry/fleet'

/**
 * Plant locator.
 *
 * Deliberately NOT a tile map. Raster tiles mean an outbound call to a tile
 * host on every pan, which fails in an air-gapped plant, costs money per view,
 * needs an API key, and drags in a basemap whose palette fights the rest of
 * the interface. A ~48 kB simplified outline ships with the bundle, renders in
 * the theme's own colours, works offline, and is the right fidelity for the
 * job: this map exists to answer "which plant" and nothing more.
 *
 * BOUNDARIES: src/data/india.json is derived from Survey of India district
 * boundaries (via udit-001/india-maps-data), dissolved to states. It shows
 * Jammu & Kashmir and Ladakh as India officially maps them, reaching 37.08 N.
 * Do NOT regenerate this from GADM, Natural Earth or OpenStreetMap: those
 * depict the Line of Control and stop near 35.5 N, which is unacceptable to
 * Indian customers and runs against Indian law on depicting the national
 * boundary.
 *
 * Equirectangular projection. At the latitudes involved the distortion is
 * invisible and it keeps the maths to two multiplications.
 */

type Ring = [number, number][]
interface StateShape {
  n: string
  r: Ring[]
}

const SHAPES = outline as unknown as StateShape[]

// Padded to the subcontinent rather than computed, so the frame does not jump
// when a plant is added outside the current extent.
const BOUNDS = { minLon: 67.0, maxLon: 98.5, minLat: 6.2, maxLat: 37.6 }
// W/H is set so plain equirectangular does not visibly stretch the
// subcontinent: lon span x cos(mean lat) over lat span.
const W = 772
const H = 860

const project = (lon: number, lat: number): [number, number] => [
  ((lon - BOUNDS.minLon) / (BOUNDS.maxLon - BOUNDS.minLon)) * W,
  H - ((lat - BOUNDS.minLat) / (BOUNDS.maxLat - BOUNDS.minLat)) * H,
]

const toPath = (ring: Ring): string => {
  let d = ''
  for (let i = 0; i < ring.length; i++) {
    const [x, y] = project(ring[i][0], ring[i][1])
    d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`
  }
  return `${d}Z`
}

function pinRadius(cameras: number): number {
  // Area, not radius, tracks camera count — a radius mapping would make a
  // 32-camera plant look four times a 16-camera one.
  return Math.max(7, Math.min(17, Math.sqrt(cameras) * 2.6))
}

export function PlantMap({ plants }: { plants: PlantSummary[] }) {
  const navigate = useNavigate()
  const [hover, setHover] = useState<PlantSummary | null>(null)
  // The key is reference, not content: it earns its space only while someone
  // is actually reading it, so it collapses to a chip and stays that way.
  const [keyOpen, setKeyOpen] = useState(false)
  const wrap = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try {
      setKeyOpen(localStorage.getItem('safeact.mapKey') === 'open')
    } catch {
      /* private window or blocked site data; the default stands */
    }
  }, [])

  const toggleKey = () => {
    setKeyOpen((open) => {
      try {
        localStorage.setItem('safeact.mapKey', open ? 'closed' : 'open')
      } catch {
        /* nothing to do: the toggle still works for this session */
      }
      return !open
    })
  }

  const paths = useMemo(() => SHAPES.flatMap((s) => s.r.map(toPath)), [])
  const placed = useMemo(
    () => plants.map((p) => ({ plant: p, xy: project(p.lon, p.lat) })),
    [plants],
  )

  return (
    <div className="map-wrap" ref={wrap}>
      <svg viewBox={`0 0 ${W} ${H}`} className="map" role="img" aria-label="Plant locations across India">
        <g className="map-land">
          {paths.map((d, i) => (
            <path key={i} d={d} />
          ))}
        </g>

        {placed.map(({ plant, xy }) => {
          const [x, y] = xy
          const r = pinRadius(plant.cameras)
          const tone =
            plant.status === 'offline' ? 'offline'
            : plant.criticalAlarms > 0 ? 'critical'
            : plant.status === 'degraded' ? 'degraded'
            : 'ok'
          return (
            <g
              key={plant.id}
              className={`pin pin-${tone} ${hover?.id === plant.id ? 'is-hover' : ''}`}
              transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
              onMouseEnter={() => setHover(plant)}
              onMouseLeave={() => setHover(null)}
              onClick={() => navigate(`/site/${plant.id}`)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  navigate(`/site/${plant.id}`)
                }
              }}
              tabIndex={0}
              role="button"
              aria-label={`${plant.name}, ${plant.openAlarms} open alarms`}
            >
              <circle className="pin-halo" r={r + 5} />
              <circle className="pin-core" r={r} />
              <text className="pin-count" y={r * 0.36} textAnchor="middle">
                {plant.camerasArmed}
              </text>
              <text className="pin-label" y={-r - 9} textAnchor="middle">
                {plant.city}
              </text>
            </g>
          )
        })}
      </svg>

      {hover ? (
        <div className="map-card" aria-live="polite">
          <div className="mc-name">{hover.name}</div>
          <div className="mc-loc">
            {hover.city}, {hover.state} · shift {hover.shift}
          </div>
          <dl>
            <div className="kv"><dt>Cameras armed</dt><dd>{hover.camerasArmed} / {hover.cameras}</dd></div>
            <div className="kv"><dt>Inference load</dt><dd>{hover.gpuPct.toFixed(0)}%</dd></div>
            <div className="kv"><dt>Open alarms</dt><dd>{hover.openAlarms}</dd></div>
            <div className="kv"><dt>Appliance</dt><dd>{hover.appliance}</dd></div>
          </dl>
          <div className="mc-go">Open plant →</div>
        </div>
      ) : null}

      <div className={`map-key ${keyOpen ? 'open' : ''}`}>
        <button
          className="mk-toggle"
          onClick={toggleKey}
          aria-expanded={keyOpen}
          aria-controls="map-key-body"
        >
          <span>Key</span>
          <svg viewBox="0 0 12 12" fill="none" aria-hidden="true">
            <path d="M3 4.5 6 7.5 9 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <div className="mk-body" id="map-key-body" hidden={!keyOpen}>
          <div className="ml-row"><span className="dot ok" /> running</div>
          <div className="ml-row"><span className="dot critical" /> critical alarm open</div>
          <div className="ml-row"><span className="dot degraded" /> degraded</div>
          <div className="ml-row"><span className="dot offline" /> not commissioned</div>
          <div className="ml-note">Circle area is camera count. The number is how many are armed.</div>
        </div>
      </div>

    </div>
  )
}
