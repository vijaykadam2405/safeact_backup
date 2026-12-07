/// <reference types="vite/client" />
import { useEffect, useRef, useState } from 'react'
import { importLibrary, setOptions } from '@googlemaps/js-api-loader'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Crosshair, ExternalLink, Layers, MapPin, Search } from 'lucide-react'
import { IndiaMap } from '@/components/IndiaMap'
import { InfoTooltip } from '@/components/InfoTooltip'
import {
  googleMapsLink,
  parseCoordinatesInput,
  reverseGeocodeOnline,
  searchIndianCities,
  searchPlacesOnline,
  type PlaceSuggestion,
} from '@/lib/locationSearch'

export interface LocationSelection {
  lat: number
  lng: number
  city?: string
  state?: string
  address?: string
  exact?: boolean
}

interface Props {
  city: string
  state: string
  searchCentre?: { lat: number; lng: number }
  point?: { lat: number; lng: number }
  onSelectLocation: (selection: LocationSelection) => void
}

const GOOGLE_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim()
if (GOOGLE_KEY) setOptions({ key: GOOGLE_KEY, v: 'quarterly' })

const INDIA_CENTER: [number, number] = [22.1, 79.1]

function createPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'plant-picker-pin',
    html: `<span class="plant-picker-dot" aria-hidden="true"></span>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  })
}

/**
 * Exact plant location picker. Uses Google Maps + Places when VITE_GOOGLE_MAPS_API_KEY
 * is set, and an interactive Leaflet Street/Satellite map + Nominatim/offline search otherwise.
 */
export function GooglePlantLocation({ city, state, searchCentre, point, onSelectLocation }: Props) {
  const latest = useRef({ city, state, searchCentre, point, onSelectLocation })
  latest.current = { city, state, searchCentre, point, onSelectLocation }

  const [googleFailed, setGoogleFailed] = useState(false)
  const useGoogle = Boolean(GOOGLE_KEY) && !googleFailed

  const fallbackQuery = [city, state, 'India'].filter(Boolean).join(', ')
  const mapsHref = googleMapsLink(point?.lat, point?.lng, fallbackQuery)

  if (useGoogle) {
    return (
      <GoogleApiPicker
        searchCentre={searchCentre}
        point={point}
        mapsHref={mapsHref}
        onSelectLocation={onSelectLocation}
        onFallback={() => setGoogleFailed(true)}
      />
    )
  }

  return (
    <InteractiveLeafletPicker
      searchCentre={searchCentre}
      point={point}
      mapsHref={mapsHref}
      onSelectLocation={onSelectLocation}
    />
  )
}

function GoogleApiPicker({
  searchCentre,
  point,
  mapsHref,
  onSelectLocation,
  onFallback,
}: {
  searchCentre?: { lat: number; lng: number }
  point?: { lat: number; lng: number }
  mapsHref: string
  onSelectLocation: (selection: LocationSelection) => void
  onFallback: () => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const searchHost = useRef<HTMLDivElement>(null)
  const mapRef = useRef<google.maps.Map>()
  const markerRef = useRef<google.maps.Marker>()
  const latest = useRef({ onSelectLocation, onFallback })
  latest.current = { onSelectLocation, onFallback }

  const [ready, setReady] = useState(false)
  const [searchError, setSearchError] = useState('')
  const selectionSeq = useRef(0)

  useEffect(() => {
    let active = true
    let clickListener: google.maps.MapsEventListener | undefined
    let dragListener: google.maps.MapsEventListener | undefined
    let widget: google.maps.places.PlaceAutocompleteElement | undefined
    const host = container.current!
    const auth = window as Window & { gm_authFailure?: () => void }
    const previousAuth = auth.gm_authFailure
    auth.gm_authFailure = () => {
      previousAuth?.()
      if (active) latest.current.onFallback()
    }

    async function load() {
      try {
        const maps = await importLibrary('maps')
        if (!active) return
        const centre = point ?? searchCentre
        const instance = new maps.Map(host, {
          center: centre ?? { lat: INDIA_CENTER[0], lng: INDIA_CENTER[1] },
          zoom: centre ? 16 : 5,
          mapTypeControl: true,
          streetViewControl: false,
          clickableIcons: true,
          fullscreenControl: false,
          gestureHandling: 'greedy',
        })
        mapRef.current = instance

        const marker = new google.maps.Marker({
          map: centre ? instance : undefined,
          position: centre,
          draggable: true,
          title: 'Drag to exact plant entrance',
        })
        markerRef.current = marker

        const pickFromLatLng = (latLng: google.maps.LatLng, exact = true) => {
          const coords = latLng.toJSON()
          selectionSeq.current++
          latest.current.onSelectLocation({
            lat: +coords.lat.toFixed(6),
            lng: +coords.lng.toFixed(6),
            exact,
          })
          void importLibrary('geocoding')
            .then(({ Geocoder }) => new Geocoder().geocode({ location: coords }))
            .then(res => {
              const first = res.results?.[0]
              if (!active || !first) return
              const comp = (t: string) =>
                first.address_components?.find(c => c.types.includes(t))?.long_name ?? ''
              latest.current.onSelectLocation({
                lat: +coords.lat.toFixed(6),
                lng: +coords.lng.toFixed(6),
                city: comp('locality') || comp('postal_town') || comp('administrative_area_level_2'),
                state: comp('administrative_area_level_1'),
                address: first.formatted_address,
                exact: true,
              })
            })
            .catch(() => {
              /* keep coordinates even if reverse geocoding is restricted */
            })
        }

        clickListener = instance.addListener('click', (event: google.maps.MapMouseEvent) => {
          if (event.latLng) pickFromLatLng(event.latLng, true)
        })
        dragListener = marker.addListener('dragend', () => {
          const pos = marker.getPosition()
          if (pos) pickFromLatLng(pos, true)
        })
        setReady(true)

        const { PlaceAutocompleteElement } = await importLibrary('places')
        if (!active) return
        widget = new PlaceAutocompleteElement({ includedRegionCodes: ['in'] })
        widget.placeholder = 'Search exact plant address, MIDC, landmark or city'
        widget.setAttribute('aria-label', 'Search Google Maps for the plant location')
        searchHost.current?.replaceChildren(widget)

        widget.addEventListener('gmp-select', async event => {
          const id = ++selectionSeq.current
          const place = event.placePrediction.toPlace()
          try {
            await place.fetchFields({
              fields: ['location', 'addressComponents', 'formattedAddress', 'displayName'],
            })
            if (!active || id !== selectionSeq.current) return
            if (!place.location) {
              setSearchError('No coordinates returned. Click the plant location on the map.')
              return
            }
            const comp = (type: string) =>
              place.addressComponents?.find(c => c.types.includes(type))?.longText ?? ''
            const loc = place.location.toJSON()
            latest.current.onSelectLocation({
              lat: +loc.lat.toFixed(6),
              lng: +loc.lng.toFixed(6),
              city: comp('locality') || comp('postal_town') || comp('administrative_area_level_2'),
              state: comp('administrative_area_level_1'),
              address: place.formattedAddress ?? place.displayName ?? undefined,
              exact: true,
            })
            instance.setCenter(place.location)
            instance.setZoom(17)
            setSearchError('')
          } catch {
            if (active && id === selectionSeq.current) {
              setSearchError('Address lookup failed. Click the plant location on the map.')
            }
          }
        })
        widget.addEventListener('gmp-error', () => {
          if (active) setSearchError('Address search is unavailable. Click the map to drop a pin.')
        })
      } catch {
        if (active) latest.current.onFallback()
      }
    }

    void load()
    return () => {
      active = false
      clickListener?.remove()
      dragListener?.remove()
      widget?.remove()
      markerRef.current?.setMap(null)
      markerRef.current = undefined
      mapRef.current = undefined
      auth.gm_authFailure = previousAuth
      host.replaceChildren()
    }
  }, [])

  useEffect(() => {
    if (!ready || !mapRef.current || !searchCentre) return
    mapRef.current.setCenter(searchCentre)
    mapRef.current.setZoom(13)
  }, [ready, searchCentre?.lat, searchCentre?.lng])

  useEffect(() => {
    if (!ready || !mapRef.current || !markerRef.current) return
    if (point) {
      markerRef.current.setPosition(point)
      markerRef.current.setMap(mapRef.current)
      mapRef.current.panTo(point)
    } else {
      markerRef.current.setMap(null)
    }
  }, [ready, point?.lat, point?.lng])

  return (
    <section className="plant-loc-picker" aria-label="Exact plant location">
      <div className="plant-loc-head">
        <div className="title-with-info">
          <strong>Exact plant location (Google Maps)</strong>
          <InfoTooltip
            title="Exact plant location"
            description="Search for the plant address or click and drag the pin on Google Maps to automatically populate exact latitude and longitude."
          />
        </div>
        <a className="plant-gmaps-link" href={mapsHref} target="_blank" rel="noreferrer">
          Open in Google Maps <ExternalLink size={12} aria-hidden="true" />
        </a>
      </div>
      <div ref={searchHost} className="plant-google-search" />
      {searchError && <small className="atlas-cart-error" role="status">{searchError}</small>}
      <div ref={container} className="plant-picker-canvas" aria-label="Google map for exact plant location" />
      <div className="plant-loc-actions">
        <button
          className="btn ghost"
          type="button"
          onClick={() => {
            const c = mapRef.current?.getCenter()
            if (c) {
              const coords = c.toJSON()
              onSelectLocation({ lat: +coords.lat.toFixed(6), lng: +coords.lng.toFixed(6), exact: true })
            }
          }}
        >
          <Crosshair size={13} aria-hidden="true" /> Use map centre
        </button>
        {!ready && <small role="status">Loading Google Maps…</small>}
      </div>
    </section>
  )
}

function InteractiveLeafletPicker({
  searchCentre,
  point,
  mapsHref,
  onSelectLocation,
}: {
  searchCentre?: { lat: number; lng: number }
  point?: { lat: number; lng: number }
  mapsHref: string
  onSelectLocation: (selection: LocationSelection) => void
}) {
  const mapHost = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map>()
  const markerRef = useRef<L.Marker>()
  const streetLayerRef = useRef<L.TileLayer>()
  const satelliteLayerRef = useRef<L.TileLayer>()
  const latest = useRef({ onSelectLocation, layerMode: 'street' as 'street' | 'satellite' })

  const [layerMode, setLayerMode] = useState<'street' | 'satellite'>('street')
  latest.current = { onSelectLocation, layerMode }
  const [offlineSvg, setOfflineSvg] = useState(false)
  const [query, setQuery] = useState('')
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([])
  const [searching, setSearching] = useState(false)
  const [searchStatus, setSearchStatus] = useState('')
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const reverseAbort = useRef<AbortController>()
  const skipNextAutoSearch = useRef(false)
  const draggingMarker = useRef(false)

  const reverseFill = (lat: number, lng: number) => {
    const roundedLat = +lat.toFixed(6)
    const roundedLng = +lng.toFixed(6)
    latest.current.onSelectLocation({ lat: roundedLat, lng: roundedLng, exact: true })
    reverseAbort.current?.abort()
    const ctrl = new AbortController()
    reverseAbort.current = ctrl
    void reverseGeocodeOnline(roundedLat, roundedLng, ctrl.signal).then(geo => {
      if (!geo || ctrl.signal.aborted) return
      latest.current.onSelectLocation({
        lat: roundedLat,
        lng: roundedLng,
        city: geo.city || undefined,
        state: geo.state || undefined,
        address: geo.address || undefined,
        exact: true,
      })
    })
  }

  // Initialize Leaflet interactive map
  useEffect(() => {
    if (offlineSvg || !mapHost.current) return
    const host = mapHost.current
    const initial = point ?? searchCentre
    const map = L.map(host, {
      center: initial ? [initial.lat, initial.lng] : INDIA_CENTER,
      zoom: initial ? (point ? 15 : 12) : 5,
      zoomControl: true,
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

    const loaded = { street: 0, satellite: 0 }
    const errors = { street: 0, satellite: 0 }
    let switchedLayer = false

    street.on('tileload', () => {
      loaded.street++
    })
    satellite.on('tileload', () => {
      loaded.satellite++
    })

    const makeErrorHandler = (mode: 'street' | 'satellite') => () => {
      if (latest.current.layerMode !== mode) return
      errors[mode]++
      if (loaded[mode] > 0 || errors[mode] < 4) return
      if (!switchedLayer) {
        switchedLayer = true
        setLayerMode(mode === 'street' ? 'satellite' : 'street')
      } else {
        setOfflineSvg(true)
      }
    }
    street.on('tileerror', makeErrorHandler('street'))
    satellite.on('tileerror', makeErrorHandler('satellite'))

    if (latest.current.layerMode === 'satellite') satellite.addTo(map)
    else street.addTo(map)

    map.on('click', (event: L.LeafletMouseEvent) => {
      setDropdownOpen(false)
      reverseFill(event.latlng.lat, event.latlng.lng)
    })

    if (point) {
      const marker = L.marker([point.lat, point.lng], {
        draggable: true,
        icon: createPinIcon(),
      }).addTo(map)
      marker.on('dragstart', () => {
        draggingMarker.current = true
      })
      marker.on('dragend', () => {
        draggingMarker.current = false
        const ll = marker.getLatLng()
        reverseFill(ll.lat, ll.lng)
      })
      markerRef.current = marker
    }

    // Dialog opens and animates asynchronously relative to child mount; keep Leaflet size synced.
    const syncSize = () => map.invalidateSize({ animate: false })
    const raf = window.requestAnimationFrame(syncSize)
    const timer = window.setTimeout(syncSize, 220)
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncSize) : undefined
    observer?.observe(host)

    return () => {
      window.cancelAnimationFrame(raf)
      window.clearTimeout(timer)
      observer?.disconnect()
      reverseAbort.current?.abort()
      map.remove()
      mapRef.current = undefined
      markerRef.current = undefined
      streetLayerRef.current = undefined
      satelliteLayerRef.current = undefined
    }
  }, [offlineSvg])

  // Switch between Street and Satellite tile layers cleanly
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

  // Pan/zoom when a city is selected externally
  useEffect(() => {
    if (!mapRef.current || !searchCentre) return
    mapRef.current.setView([searchCentre.lat, searchCentre.lng], 13, { animate: true })
  }, [searchCentre?.lat, searchCentre?.lng])

  // Sync marker with current point
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (!point) {
      if (markerRef.current) {
        markerRef.current.remove()
        markerRef.current = undefined
      }
      return
    }

    if (!markerRef.current) {
      const marker = L.marker([point.lat, point.lng], {
        draggable: true,
        icon: createPinIcon(),
      }).addTo(map)
      marker.on('dragstart', () => {
        draggingMarker.current = true
      })
      marker.on('dragend', () => {
        draggingMarker.current = false
        const ll = marker.getLatLng()
        reverseFill(ll.lat, ll.lng)
      })
      markerRef.current = marker
    } else {
      markerRef.current.setLatLng([point.lat, point.lng])
    }

    if (!draggingMarker.current) {
      if (map.getZoom() < 12) {
        map.setView([point.lat, point.lng], 14, { animate: true })
      } else {
        map.panTo([point.lat, point.lng], { animate: true })
      }
    }
  }, [point?.lat, point?.lng])

  const commitLocation = (item: PlaceSuggestion, closeDropdown: boolean) => {
    latest.current.onSelectLocation({
      lat: item.lat,
      lng: item.lng,
      city: item.city || undefined,
      state: item.state || undefined,
      address: item.address ?? item.label,
      exact: item.exact,
    })
    if (mapRef.current) {
      mapRef.current.setView([item.lat, item.lng], item.exact ? 16 : 13, { animate: true })
    }
    setSearchStatus(`Location set: ${item.lat.toFixed(5)}, ${item.lng.toFixed(5)}`)
    if (closeDropdown) setDropdownOpen(false)
  }

  // Live merged search + automatic pinning for the best match
  useEffect(() => {
    if (skipNextAutoSearch.current) {
      skipNextAutoSearch.current = false
      return
    }
    const trimmed = query.trim()
    if (!trimmed) {
      setSuggestions([])
      setSearching(false)
      setSearchStatus('')
      return
    }
    const parsed = parseCoordinatesInput(trimmed)
    if (parsed) {
      setSuggestions([])
      setSearching(false)
      return
    }

    const offline = searchIndianCities(trimmed, 5)
    setSuggestions(offline)

    if (trimmed.length < 3) {
      setSearching(false)
      setSearchStatus('')
      return
    }

    if (!navigator.onLine) {
      setSearching(false)
      const timer = window.setTimeout(() => {
        if (offline[0]) commitLocation(offline[0], false)
        else setSearchStatus('No offline city match — click the map to pin coordinates')
      }, 320)
      return () => window.clearTimeout(timer)
    }

    const ctrl = new AbortController()
    setSearching(true)
    setSearchStatus('')
    const timer = window.setTimeout(async () => {
      const online = await searchPlacesOnline(trimmed, ctrl.signal)
      if (ctrl.signal.aborted) return
      setSearching(false)
      const merged = [...online]
      for (const fallback of offline) {
        if (!merged.some(m => m.city.toLowerCase() === fallback.city.toLowerCase() && m.state.toLowerCase() === fallback.state.toLowerCase())) {
          merged.push(fallback)
        }
      }
      const next = merged.slice(0, 8)
      setSuggestions(next)
      if (next[0]) {
        commitLocation(next[0], false)
      } else {
        setSearchStatus('No matching location found — click the map or adjust your search')
      }
    }, 320)

    return () => {
      window.clearTimeout(timer)
      ctrl.abort()
    }
  }, [query])

  const applySuggestion = (item: PlaceSuggestion) => {
    skipNextAutoSearch.current = true
    setQuery(item.label)
    commitLocation(item, true)
  }

  return (
    <section className="plant-loc-picker" aria-label="Exact plant location">
      <div className="plant-loc-head">
        <div className="title-with-info">
          <strong>Exact plant location map</strong>
          <InfoTooltip
            title="Exact plant location map"
            description="Enter any plant address, industrial area, landmark or city, paste a Google Maps URL/coordinates, or click/drag the pin on the map to automatically set the location and fill latitude and longitude."
          />
        </div>
        <div className="plant-loc-head-tools">
          {!offlineSvg && (
            <button
              type="button"
              className="plant-layer-btn"
              onClick={() => setLayerMode(m => (m === 'satellite' ? 'street' : 'satellite'))}
            >
              <Layers size={12} aria-hidden="true" /> {layerMode === 'satellite' ? 'Street view' : 'Satellite view'}
            </button>
          )}
          <button
            type="button"
            className="plant-layer-btn"
            onClick={() => setOfflineSvg(v => !v)}
          >
            {offlineSvg ? 'Interactive map' : 'Offline outline'}
          </button>
          <a className="plant-gmaps-link" href={mapsHref} target="_blank" rel="noreferrer">
            Open in Google Maps <ExternalLink size={12} aria-hidden="true" />
          </a>
        </div>
      </div>

      <div className="plant-loc-search-wrap">
        <div className="plant-loc-search">
          <Search size={14} aria-hidden="true" />
          <input
            type="text"
            name="locationSearch"
            value={query}
            autoComplete="off"
            placeholder="Enter plant address, MIDC, landmark, city, or paste Google Maps link"
            aria-label="Search exact plant address or paste Google Maps link"
            onFocus={() => setDropdownOpen(true)}
            onChange={e => {
              const val = e.target.value
              setQuery(val)
              setDropdownOpen(true)
              const coords = parseCoordinatesInput(val)
              if (coords) {
                setDropdownOpen(false)
                const lat = +coords.lat.toFixed(6)
                const lng = +coords.lng.toFixed(6)
                reverseFill(lat, lng)
                if (mapRef.current) mapRef.current.setView([lat, lng], 16, { animate: true })
                setSearchStatus(`Location set: ${lat.toFixed(5)}, ${lng.toFixed(5)}`)
              }
            }}
            onKeyDown={e => {
              if (e.key === 'Escape') setDropdownOpen(false)
              if (e.key === 'Enter' && suggestions.length > 0) {
                e.preventDefault()
                applySuggestion(suggestions[0])
              }
            }}
          />
          {searching && <small className="plant-loc-searching">Locating…</small>}
        </div>

        {searchStatus && !searching && (
          <small className="plant-loc-status" role="status">
            {searchStatus}
          </small>
        )}

        {dropdownOpen && suggestions.length > 0 && (
          <div className="plant-place-results" role="listbox" aria-label="Matching plant locations">
            {suggestions.map(item => (
              <button
                key={item.id}
                type="button"
                role="option"
                onClick={() => applySuggestion(item)}
              >
                <span className="plant-place-main">
                  <MapPin size={12} aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                <small>
                  {item.lat.toFixed(5)}, {item.lng.toFixed(5)} · {item.exact ? 'Exact place' : 'City centre'}
                </small>
              </button>
            ))}
          </div>
        )}
      </div>

      {!offlineSvg ? (
        <div ref={mapHost} className="plant-picker-canvas" aria-label="Interactive map to pick exact plant coordinates" />
      ) : (
        <IndiaMap
          label="Offline India outline map for selecting plant coordinates"
          initialPoint={point ? { lat: point.lat, lon: point.lng } : searchCentre ? { lat: searchCentre.lat, lon: searchCentre.lng } : undefined}
          onPick={(coords, pickedState) =>
            onSelectLocation({ lat: coords.lat, lng: coords.lon, state: pickedState || undefined, exact: true })
          }
        >
          {zoom =>
            point ? (
              <g className="pin pin-ok" transform={`translate(${((point.lng - 67) * 772 / 31.5).toFixed(1)} ${((37.6 - point.lat) * 860 / 31.4).toFixed(1)}) scale(${1 / zoom})`}>
                <circle className="pin-halo" r={12} />
                <circle className="pin-core" r={7} />
              </g>
            ) : null
          }
        </IndiaMap>
      )}

      <div className="plant-loc-actions">
        {!offlineSvg && (
          <button
            className="btn ghost"
            type="button"
            onClick={() => {
              const c = mapRef.current?.getCenter()
              if (c) {
                reverseFill(c.lat, c.lng)
              }
            }}
          >
            <Crosshair size={13} aria-hidden="true" /> Pin map centre
          </button>
        )}
        <span className="plant-pin-readout">
          {point
            ? `Pinned: ${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`
            : 'Enter a location above or click the map to set coordinates'}
        </span>
      </div>
    </section>
  )
}
