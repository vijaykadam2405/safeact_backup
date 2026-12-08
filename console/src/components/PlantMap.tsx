import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { ExternalLink, Layers, Maximize2, Minimize2, RotateCcw, X } from 'lucide-react'
import { googleMapsLink } from '@/lib/locationSearch'
import type { PlantSummary } from '@/registry/fleet'
import { IndiaMap, project } from './IndiaMap'

type Tone = 'ok' | 'critical' | 'degraded' | 'offline'

function plantTone(plant: PlantSummary): Tone {
  if (plant.status === 'offline') return 'offline'
  if (plant.criticalAlarms > 0) return 'critical'
  if (plant.status === 'degraded') return 'degraded'
  return 'ok'
}

function pinRadius(cameras: number): number {
  return Math.max(9, Math.min(18, Math.sqrt(Math.max(cameras, 1)) * 2.7))
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * Group plants that visually collide in screen pixels at the current zoom.
 */
function clusterPlantsScreen<T extends { plant: PlantSummary; px: number; py: number }>(
  items: T[],
  thresholdPx = 42,
) {
  const groups: { px: number; py: number; items: T[] }[] = []
  for (const item of items) {
    const existing = groups.find(g => Math.hypot(g.px - item.px, g.py - item.py) < thresholdPx)
    if (existing) {
      const n = existing.items.length
      existing.px = (existing.px * n + item.px) / (n + 1)
      existing.py = (existing.py * n + item.py) / (n + 1)
      existing.items.push(item)
    } else {
      groups.push({ px: item.px, py: item.py, items: [item] })
    }
  }
  return groups
}

function groupSpread(plants: PlantSummary[]): number {
  if (plants.length < 2) return 0
  let maxDist = 0
  for (let i = 0; i < plants.length; i++) {
    for (let j = i + 1; j < plants.length; j++) {
      const d = Math.hypot(plants[i].lat - plants[j].lat, plants[i].lon - plants[j].lon)
      if (d > maxDist) maxDist = d
    }
  }
  return maxDist
}

export function PlantMap({ plants: directory }: { plants: PlantSummary[] }) {
  const plants = useMemo(() => directory.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon)), [directory])
  const navigate = useNavigate()
  const [hover, setHover] = useState<PlantSummary | null>(null)
  const [selected, setSelected] = useState<PlantSummary | null>(null)
  const [nearby, setNearby] = useState<string[]>([])
  const [floating, setFloating] = useState(false)
  const [offlineSvg, setOfflineSvg] = useState(false)
  const [layerMode, setLayerMode] = useState<'street' | 'satellite'>('street')
  const [keyOpen, setKeyOpen] = useState(false)

  const mapHost = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map>()
  const overlayLayerRef = useRef<L.LayerGroup>()
  const streetLayerRef = useRef<L.TileLayer>()
  const satelliteLayerRef = useRef<L.TileLayer>()
  const chooser = useRef<HTMLDivElement>(null)
  const expandedKeyRef = useRef<string | null>(null)
  const [renderTick, setRenderTick] = useState(0)

  const activeCardPlant = hover ?? selected

  useEffect(() => {
    try {
      setKeyOpen(localStorage.getItem('safeact.mapKey') === 'open')
    } catch {
      /* private window or blocked site data */
    }
  }, [])

  useEffect(() => {
    if (nearby.length) chooser.current?.querySelector('button')?.focus()
  }, [nearby])

  useEffect(() => {
    if (!floating) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFloating(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [floating])

  const toggleKey = () => {
    setKeyOpen(open => {
      try {
        localStorage.setItem('safeact.mapKey', open ? 'closed' : 'open')
      } catch {
        /* ignore storage restrictions */
      }
      return !open
    })
  }

  const fitAllPlants = () => {
    const map = mapRef.current
    if (!map) return
    expandedKeyRef.current = null
    setNearby([])
    if (!plants.length) {
      map.setView([22.1, 79.1], 5, { animate: true })
      return
    }
    if (plants.length === 1) {
      map.setView([plants[0].lat, plants[0].lon], 13, { animate: true })
      return
    }
    const bounds = L.latLngBounds(plants.map(p => [p.lat, p.lon] as [number, number]))
    map.fitBounds(bounds, { padding: [46, 46], maxZoom: 13, animate: true })
  }

  // Initialize Leaflet interactive floating map
  useEffect(() => {
    if (offlineSvg || !mapHost.current) return
    const host = mapHost.current
    const map = L.map(host, {
      center: [22.1, 79.1],
      zoom: 5,
      zoomControl: false,
      attributionControl: true,
    })
    mapRef.current = map

    const street = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap',
    })
    const satellite = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 19,
        attribution: 'Imagery &copy; Esri',
      },
    )
    streetLayerRef.current = street
    satelliteLayerRef.current = satellite

    let tileErrors = 0
    const onTileError = () => {
      tileErrors++
      if (tileErrors >= 6 && !navigator.onLine) {
        setOfflineSvg(true)
      }
    }
    street.on('tileerror', onTileError)
    satellite.on('tileerror', onTileError)

    if (layerMode === 'satellite') satellite.addTo(map)
    else street.addTo(map)

    const overlay = L.layerGroup().addTo(map)
    overlayLayerRef.current = overlay

    if (plants.length === 1) {
      map.setView([plants[0].lat, plants[0].lon], 13)
    } else if (plants.length > 1) {
      const bounds = L.latLngBounds(plants.map(p => [p.lat, p.lon] as [number, number]))
      map.fitBounds(bounds, { padding: [44, 44], maxZoom: 12 })
    }

    const triggerRender = () => setRenderTick(t => t + 1)
    map.on('zoomend moveend resize', triggerRender)
    map.on('click', () => {
      expandedKeyRef.current = null
      setNearby([])
      setSelected(null)
      triggerRender()
    })

    return () => {
      map.remove()
      mapRef.current = undefined
      overlayLayerRef.current = undefined
      streetLayerRef.current = undefined
      satelliteLayerRef.current = undefined
    }
  }, [offlineSvg])

  // Resize Leaflet cleanly when floating/docking
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const timer = window.setTimeout(() => {
      map.invalidateSize({ animate: false })
      setRenderTick(t => t + 1)
    }, 60)
    return () => window.clearTimeout(timer)
  }, [floating])

  // Switch Street / Satellite tile layer
  useEffect(() => {
    const map = mapRef.current
    const street = streetLayerRef.current
    const satellite = satelliteLayerRef.current
    if (!map || !street || !satellite) return
    if (layerMode === 'satellite') {
      if (map.hasLayer(street)) map.removeLayer(street)
      if (!map.hasLayer(satellite)) satellite.addTo(map)
    } else {
      if (map.hasLayer(satellite)) map.removeLayer(satellite)
      if (!map.hasLayer(street)) street.addTo(map)
    }
  }, [layerMode])

  // Re-fit when a new plant is added
  const plantSignature = useMemo(() => plants.map(p => `${p.id}:${p.lat}:${p.lon}`).join('|'), [plants])
  const prevCountRef = useRef(plants.length)
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (plants.length > prevCountRef.current && plants.length > 0) {
      const latest = plants[plants.length - 1]
      map.setView([latest.lat, latest.lon], 13, { animate: true })
    }
    prevCountRef.current = plants.length
    setRenderTick(t => t + 1)
  }, [plantSignature, plants])

  // Draw markers with clustering + spiderfy so same-city circles never overlap
  useEffect(() => {
    const map = mapRef.current
    const layer = overlayLayerRef.current
    if (!map || !layer) return
    layer.clearLayers()

    const zoom = map.getZoom()
    const projected = plants.map(plant => {
      const pt = map.latLngToLayerPoint([plant.lat, plant.lon])
      return { plant, px: pt.x, py: pt.y }
    })

    const groups = clusterPlantsScreen(projected, 42)

    const drawSinglePin = (
      plant: PlantSummary,
      lat: number,
      lng: number,
      spiderAnchor?: L.LatLngExpression,
    ) => {
      if (spiderAnchor) {
        L.polyline([spiderAnchor, [lat, lng]], {
          color: 'var(--accent)',
          weight: 1.5,
          dashArray: '4 3',
          opacity: 0.8,
          interactive: false,
        }).addTo(layer)
      }

      const tone = plantTone(plant)
      const r = pinRadius(plant.cameras)
      const size = r * 2 + 10
      const icon = L.divIcon({
        className: 'fleet-l-pin-wrap',
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
        html: `
          <div class="fleet-l-pin tone-${tone}" title="${escapeHtml(plant.name)} (${escapeHtml(plant.city)})">
            <span class="fleet-l-circle" style="width:${r * 2}px;height:${r * 2}px">${plant.camerasArmed}</span>
            <span class="fleet-l-label">${escapeHtml(plant.name)}</span>
          </div>
        `,
      })

      const marker = L.marker([lat, lng], { icon, keyboard: true })
      marker.on('mouseover', () => setHover(plant))
      marker.on('mouseout', () => setHover(curr => (curr?.id === plant.id ? null : curr)))
      marker.on('click', event => {
        L.DomEvent.stopPropagation(event)
        setNearby([])
        setSelected(plant)
        navigate(`/site/${plant.id}`)
      })
      marker.addTo(layer)
    }

    for (const group of groups) {
      const members = group.items.map(i => i.plant)
      if (members.length === 1) {
        drawSinglePin(members[0], members[0].lat, members[0].lon)
        continue
      }

      const groupKey = members.map(m => m.id).sort().join(',')
      const spread = groupSpread(members)
      const shouldSpiderfy =
        expandedKeyRef.current === groupKey || zoom >= 13 || spread < 0.002

      if (shouldSpiderfy) {
        const centerPt = L.point(group.px, group.py)
        const radiusPx = Math.max(46, Math.min(78, 34 + members.length * 7))
        const anchorLatLng = map.layerPointToLatLng(centerPt)
        members.forEach((plant, idx) => {
          const angle = (2 * Math.PI * idx) / members.length - Math.PI / 2
          const offsetPt = L.point(
            centerPt.x + Math.cos(angle) * radiusPx,
            centerPt.y + Math.sin(angle) * radiusPx,
          )
          const ll = map.layerPointToLatLng(offsetPt)
          drawSinglePin(plant, ll.lat, ll.lng, anchorLatLng)
        })
        continue
      }

      const centerLatLng = map.layerPointToLatLng(L.point(group.px, group.py))
      const cityLabel = members.every(m => m.city === members[0].city)
        ? `${members[0].city} (${members.length})`
        : `${members.length} plants`
      const icon = L.divIcon({
        className: 'fleet-l-pin-wrap',
        iconSize: [42, 42],
        iconAnchor: [21, 21],
        html: `
          <div class="fleet-l-pin tone-group">
            <span class="fleet-l-circle fleet-l-cluster">${members.length}</span>
            <span class="fleet-l-label">${escapeHtml(cityLabel)}</span>
          </div>
        `,
      })

      const marker = L.marker(centerLatLng, { icon, keyboard: true })
      marker.on('click', event => {
        L.DomEvent.stopPropagation(event)
        setHover(null)
        if (spread >= 0.002 && zoom < 13) {
          const bounds = L.latLngBounds(members.map(m => [m.lat, m.lon] as [number, number]))
          map.fitBounds(bounds, { padding: [56, 56], maxZoom: 15, animate: true })
        }
        expandedKeyRef.current = groupKey
        setNearby(members.map(m => m.id))
        setRenderTick(t => t + 1)
      })
      marker.addTo(layer)
    }
  }, [plants, renderTick, navigate, offlineSvg])

  // Group plants for SVG offline fallback (spiderfies co-located or zoomed pins so dots never overlap)
  const renderSvgPins = (zoom: number) => {
    const raw = plants.map(plant => {
      const p = project(plant)
      return { plant, x: p.x, y: p.y }
    })
    const clusters: { x: number; y: number; items: typeof raw }[] = []
    for (const item of raw) {
      const g = clusters.find(c => Math.hypot(c.x - item.x, c.y - item.y) * zoom < 40)
      if (g) g.items.push(item)
      else clusters.push({ x: item.x, y: item.y, items: [item] })
    }

    const els: JSX.Element[] = []
    for (const cluster of clusters) {
      const members = cluster.items.map(i => i.plant)
      if (members.length === 1) {
        const plant = members[0]
        const r = pinRadius(plant.cameras)
        const tone = plantTone(plant)
        els.push(
          <g
            key={plant.id}
            className={`pin pin-${tone} ${hover?.id === plant.id ? 'is-hover' : ''}`}
            transform={`translate(${cluster.x.toFixed(1)} ${cluster.y.toFixed(1)}) scale(${1 / zoom})`}
            onMouseEnter={() => setHover(plant)}
            onMouseLeave={() => setHover(null)}
            onClick={() => navigate(`/site/${plant.id}`)}
            onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                navigate(`/site/${plant.id}`)
              }
            }}
            tabIndex={0}
            role="button"
            aria-label={`${plant.name}, ${plant.city}, ${plant.openAlarms} open alarms`}
          >
            <circle className="pin-halo" r={r + 5} />
            <circle className="pin-core" r={r} />
            <text className="pin-count" y={r * 0.36} textAnchor="middle">
              {plant.camerasArmed}
            </text>
            <text className="pin-label" y={-r - 9} textAnchor="middle">
              {plant.name}
            </text>
          </g>,
        )
        continue
      }

      const groupKey = members.map(m => m.id).sort().join(',')
      const shouldSpiderfy = expandedKeyRef.current === groupKey || zoom >= 8
      if (shouldSpiderfy) {
        const ring = Math.max(36, 22 + members.length * 6) / zoom
        members.forEach((plant, idx) => {
          const angle = (2 * Math.PI * idx) / members.length - Math.PI / 2
          const px = cluster.x + Math.cos(angle) * ring
          const py = cluster.y + Math.sin(angle) * ring
          const r = pinRadius(plant.cameras)
          const tone = plantTone(plant)
          els.push(
            <g key={`spider-${plant.id}`}>
              <line
                x1={cluster.x}
                y1={cluster.y}
                x2={px}
                y2={py}
                stroke="var(--accent)"
                strokeWidth={1.5 / zoom}
                strokeDasharray={`${3 / zoom} ${2 / zoom}`}
              />
              <g
                className={`pin pin-${tone} ${hover?.id === plant.id ? 'is-hover' : ''}`}
                transform={`translate(${px.toFixed(1)} ${py.toFixed(1)}) scale(${1 / zoom})`}
                onMouseEnter={() => setHover(plant)}
                onMouseLeave={() => setHover(null)}
                onClick={() => navigate(`/site/${plant.id}`)}
                tabIndex={0}
                role="button"
                aria-label={`${plant.name}, ${plant.city}`}
              >
                <circle className="pin-halo" r={r + 5} />
                <circle className="pin-core" r={r} />
                <text className="pin-count" y={r * 0.36} textAnchor="middle">
                  {plant.camerasArmed}
                </text>
                <text className="pin-label" y={-r - 9} textAnchor="middle">
                  {plant.name}
                </text>
              </g>
            </g>,
          )
        })
        continue
      }

      const lead = members[0]
      els.push(
        <g
          key={`grp-${groupKey}`}
          className="pin pin-group"
          transform={`translate(${cluster.x.toFixed(1)} ${cluster.y.toFixed(1)}) scale(${1 / zoom})`}
          onClick={() => {
            expandedKeyRef.current = groupKey
            setHover(null)
            setNearby(members.map(m => m.id))
          }}
          tabIndex={0}
          role="button"
          aria-label={`Choose from ${members.length} plants near ${lead.city}`}
        >
          <circle className="pin-halo" r={22} />
          <circle className="pin-core" r={17} />
          <text className="pin-count" y={5} textAnchor="middle">
            {members.length}
          </text>
          <text className="pin-label" y={-25} textAnchor="middle">
            {lead.city} ({members.length})
          </text>
        </g>,
      )
    }
    return els
  }

  return (
    <div className={`map-wrap ${floating ? 'is-floating' : ''}`} role={floating ? 'dialog' : undefined} aria-label={floating ? 'Floating plant map' : undefined}>
      {floating && (
        <div className="map-float-bar">
          <strong>Floating plant map · {plants.length} sites</strong>
          <button type="button" className="map-tool-btn" onClick={() => setFloating(false)} aria-label="Dock map">
            <X size={14} aria-hidden="true" /> Dock map
          </button>
        </div>
      )}

      <div className="map-stage">
        {!offlineSvg ? (
          <div ref={mapHost} className="fleet-leaflet-canvas" aria-label="Interactive floating plant map" />
        ) : (
          <IndiaMap label="Plant locations across India">{renderSvgPins}</IndiaMap>
        )}

        <div className="map-float-tools">
          {!offlineSvg && (
            <>
              <button
                type="button"
                className="map-tool-btn"
                aria-label="Zoom in"
                onClick={() => mapRef.current?.zoomIn()}
              >
                +
              </button>
              <button
                type="button"
                className="map-tool-btn"
                aria-label="Zoom out"
                onClick={() => mapRef.current?.zoomOut()}
              >
                −
              </button>
              <button
                type="button"
                className="map-tool-btn"
                onClick={fitAllPlants}
                title="Fit all plants"
              >
                <RotateCcw size={12} aria-hidden="true" /> Fit all
              </button>
              <button
                type="button"
                className="map-tool-btn"
                onClick={() => setLayerMode(m => (m === 'street' ? 'satellite' : 'street'))}
              >
                <Layers size={12} aria-hidden="true" /> {layerMode === 'satellite' ? 'Street' : 'Satellite'}
              </button>
            </>
          )}
          <button
            type="button"
            className="map-tool-btn"
            onClick={() => setOfflineSvg(v => !v)}
          >
            {offlineSvg ? 'Interactive map' : 'Outline'}
          </button>
          <button
            type="button"
            className="map-tool-btn"
            onClick={() => setFloating(f => !f)}
            aria-label={floating ? 'Dock map' : 'Float map'}
          >
            {floating ? <Minimize2 size={12} aria-hidden="true" /> : <Maximize2 size={12} aria-hidden="true" />}
            {floating ? 'Dock' : 'Float map'}
          </button>
        </div>

        {nearby.length > 0 && (
          <div
            className="map-card plant-chooser"
            role="region"
            aria-label="Plants at this location"
            ref={chooser}
            onKeyDown={e => {
              if (e.key === 'Escape') {
                expandedKeyRef.current = null
                setNearby([])
                setRenderTick(t => t + 1)
              }
            }}
          >
            <div className="plant-chooser-head">
              <strong>Plants in this area ({nearby.length})</strong>
              <button
                type="button"
                onClick={() => {
                  expandedKeyRef.current = null
                  setNearby([])
                  setRenderTick(t => t + 1)
                }}
              >
                Close
              </button>
            </div>
            {plants
              .filter(p => nearby.includes(p.id))
              .map(p => (
                <button key={p.id} type="button" onClick={() => navigate(`/site/${p.id}`)}>
                  <span className="plant-chooser-row">
                    <span className={`dot ${plantTone(p)}`} />
                    <span>{p.name}</span>
                  </span>
                  <small>
                    {p.address && !p.address.toLowerCase().includes(p.city.toLowerCase()) ? `${p.address} · ` : ''}
                    {p.address && p.address.toLowerCase().includes(p.city.toLowerCase())
                      ? p.address
                      : `${p.city}, ${p.state}`}{' '}
                    · {p.camerasArmed}/{p.cameras} cams · {p.lat.toFixed(4)}, {p.lon.toFixed(4)}
                  </small>
                </button>
              ))}
          </div>
        )}

        {activeCardPlant && nearby.length === 0 && (
          <div className="map-card" aria-live="polite">
            <div className="mc-name">{activeCardPlant.name}</div>
            <div className="mc-loc">
              {activeCardPlant.address && activeCardPlant.address.toLowerCase().includes(activeCardPlant.city.toLowerCase())
                ? activeCardPlant.address
                : `${activeCardPlant.address ? `${activeCardPlant.address} · ` : ''}${activeCardPlant.city}, ${activeCardPlant.state}`}{' '}
              · shift {activeCardPlant.shift}
            </div>
            <dl>
              <div className="kv">
                <dt>Coordinates</dt>
                <dd className="num">
                  {activeCardPlant.lat.toFixed(4)}, {activeCardPlant.lon.toFixed(4)}
                </dd>
              </div>
              <div className="kv">
                <dt>Cameras armed</dt>
                <dd>
                  {activeCardPlant.camerasArmed} / {activeCardPlant.cameras}
                </dd>
              </div>
              <div className="kv">
                <dt>Inference load</dt>
                <dd>{activeCardPlant.gpuPct.toFixed(0)}%</dd>
              </div>
              <div className="kv">
                <dt>Open alarms</dt>
                <dd>{activeCardPlant.openAlarms}</dd>
              </div>
              <div className="kv">
                <dt>Appliance</dt>
                <dd>{activeCardPlant.appliance}</dd>
              </div>
            </dl>
            <div className="mc-actions">
              <button type="button" className="mc-go-btn" onClick={() => navigate(`/site/${activeCardPlant.id}`)}>
                Open plant →
              </button>
              <a
                className="mc-gmap-link"
                href={googleMapsLink(activeCardPlant.lat, activeCardPlant.lon)}
                target="_blank"
                rel="noreferrer"
              >
                Google Maps <ExternalLink size={11} aria-hidden="true" />
              </a>
            </div>
          </div>
        )}

        <div className={`map-key ${keyOpen ? 'open' : ''}`}>
          <button
            className="mk-toggle"
            onClick={toggleKey}
            aria-expanded={keyOpen}
            aria-controls="map-key-body"
          >
            <span>Key</span>
            <svg viewBox="0 0 12 12" fill="none" aria-hidden="true">
              <path
                d="M3 4.5 6 7.5 9 4.5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <div className="mk-body" id="map-key-body" hidden={!keyOpen}>
            <div className="ml-row">
              <span className="dot ok" /> running
            </div>
            <div className="ml-row">
              <span className="dot critical" /> critical alarm open
            </div>
            <div className="ml-row">
              <span className="dot degraded" /> degraded
            </div>
            <div className="ml-row">
              <span className="dot offline" /> not commissioned
            </div>
            <div className="ml-note">
              Click any cluster badge to zoom in or fan out plants in the same city without overlap.
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
