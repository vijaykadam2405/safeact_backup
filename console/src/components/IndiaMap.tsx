import { useEffect, useRef, useState, type ReactNode } from 'react'
import outline from '@/data/india.json'

export interface Coordinates {
  lat: number
  lon: number
}
const width = 772
const height = 860
const west = 67
const north = 37.6
const spanX = 31.5
const spanY = 31.4

export const project = ({ lon, lat }: Coordinates) => ({
  x: ((lon - west) * width) / spanX,
  y: ((north - lat) * height) / spanY,
})

// State boundaries from the bundled Survey of India outline.
const paths = outline.map(state => ({
  name: state.n,
  d:
    state.r
      .map(
        ring =>
          ring
            .map(([lon, lat], index) => {
              const { x, y } = project({ lon, lat })
              return `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`
            })
            .join('') + 'Z',
      )
      .join(''),
}))

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v))

function view(x: number, y: number, zoom: number) {
  const z = clamp(zoom, 1, 64)
  const w = width / z
  const h = height / z
  return { x: clamp(x, w / 2, width - w / 2), y: clamp(y, h / 2, height - h / 2), zoom: z }
}

export function IndiaMap({
  label,
  initialPoint,
  onPick,
  children,
}: {
  label: string
  initialPoint?: Coordinates
  onPick?: (point: Coordinates, state: string) => void
  children: (zoom: number) => ReactNode
}) {
  const [camera, setCamera] = useState(() => {
    const p = initialPoint && project(initialPoint)
    return p ? view(p.x, p.y, 8) : view(width / 2, height / 2, 1)
  })
  useEffect(() => {
    if (!initialPoint) return
    const p = project(initialPoint)
    setCamera(prev => view(p.x, p.y, Math.max(prev.zoom, 8)))
  }, [initialPoint?.lat, initialPoint?.lon])
  const drag = useRef<{
    id: number
    sx: number
    sy: number
    x: number
    y: number
    scale: number
    moved: boolean
    state: string
  }>()
  const { x, y, zoom } = camera
  const w = width / zoom
  const h = height / zoom

  return (
    <div className="india-map">
      <svg
        className="map"
        viewBox={`${x - w / 2} ${y - h / 2} ${w} ${h}`}
        role="group"
        aria-label={label}
        onWheel={e => {
          e.preventDefault()
          const matrix = e.currentTarget.getScreenCTM()
          const factor = e.deltaY < 0 ? 1.35 : 1 / 1.35
          const nextZoom = clamp(zoom * factor, 1, 64)
          if (!matrix || nextZoom === zoom) return
          const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
          const ratio = zoom / nextZoom
          setCamera(view(pt.x - (pt.x - x) * ratio, pt.y - (pt.y - y) * ratio, nextZoom))
        }}
        onPointerDown={e => {
          const target = e.target as Element
          const matrix = e.currentTarget.getScreenCTM()
          if (target.closest('[role=button]') || !matrix || !e.isPrimary || e.button !== 0) return
          drag.current = {
            id: e.pointerId,
            sx: e.clientX,
            sy: e.clientY,
            x,
            y,
            scale: matrix.a,
            moved: false,
            state: target.getAttribute('data-state') ?? '',
          }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={e => {
          const d = drag.current
          if (!d || d.id !== e.pointerId) return
          const dx = e.clientX - d.sx
          const dy = e.clientY - d.sy
          if (Math.hypot(dx, dy) > 4) d.moved = true
          if (d.moved) setCamera(view(d.x - dx / d.scale, d.y - dy / d.scale, zoom))
        }}
        onPointerCancel={() => {
          drag.current = undefined
        }}
        onPointerUp={e => {
          const d = drag.current
          if (!d || d.id !== e.pointerId) return
          drag.current = undefined
          const matrix = e.currentTarget.getScreenCTM()
          if (!onPick || !matrix || d.moved || !d.state) return
          const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse())
          onPick(
            {
              lon: +(west + (p.x * spanX) / width).toFixed(5),
              lat: +(north - (p.y * spanY) / height).toFixed(5),
            },
            d.state,
          )
        }}
      >
        <g className="map-land">
          {paths.map(path => (
            <path key={path.name} data-state={path.name} d={path.d} />
          ))}
        </g>
        {children(zoom)}
      </svg>
      <div className="india-map-controls">
        <button type="button" aria-label="Zoom in" disabled={zoom >= 64} onClick={() => setCamera(view(x, y, zoom * 2))}>
          +
        </button>
        <button type="button" aria-label="Zoom out" disabled={zoom <= 1} onClick={() => setCamera(view(x, y, zoom / 2))}>
          −
        </button>
        <button type="button" onClick={() => setCamera(view(width / 2, height / 2, 1))}>
          Reset view
        </button>
      </div>
    </div>
  )
}
