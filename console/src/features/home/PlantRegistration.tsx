import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Check, Circle, MapPin } from 'lucide-react'
import { addPlant, plantNameTaken } from '@/data/plantDirectory'
import { usePlants } from '@/hooks/data'
import { parseCoordinatesInput, searchIndianCities, searchPlacesOnline } from '@/lib/locationSearch'
import type { PlantSummary } from '@/registry/fleet'
import { GooglePlantLocation, type LocationSelection } from './GooglePlantLocation'

export function PlantRegistration({
  onSaved,
  onBusy,
  onDirtyChange,
}: {
  onSaved: (plant: PlantSummary) => void
  onBusy: (value: boolean) => void
  onDirtyChange?: (dirty: boolean) => void
}) {
  const plants = usePlants()
  const [name, setName] = useState('')
  const [city, setCity] = useState('')
  const [state, setState] = useState('')
  const [address, setAddress] = useState('')
  const [lat, setLat] = useState('')
  const [lon, setLon] = useState('')
  const [focus, setFocus] = useState<{ lat: number; lng: number }>()
  const [citySearchOpen, setCitySearchOpen] = useState(false)
  const [fieldEditTick, setFieldEditTick] = useState(0)
  const [locatingText, setLocatingText] = useState<'idle' | 'searching' | 'resolved' | 'not-found'>('idle')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const pinnedFromMap = useRef(false)

  const dirty = Boolean(
    name.trim() ||
      city.trim() ||
      state.trim() ||
      address.trim() ||
      lat.trim() ||
      lon.trim(),
  )
  useEffect(() => {
    onDirtyChange?.(dirty)
    return () => onDirtyChange?.(false)
  }, [dirty, onDirtyChange])

  const cityMatches = citySearchOpen && city.trim() ? searchIndianCities(city, 6) : []
  const duplicate = Boolean(name.trim()) && plantNameTaken(name, plants)
  const validPoint =
    lat.trim() !== '' &&
    lon.trim() !== '' &&
    Number.isFinite(+lat) &&
    Number.isFinite(+lon) &&
    Math.abs(+lat) <= 90 &&
    Math.abs(+lon) <= 180

  const checklist = [
    { label: 'Unique plant name', done: Boolean(name.trim()) && !duplicate },
    { label: 'City & state', done: Boolean(city.trim() && state.trim()) },
    { label: 'Map location & coordinates', done: validPoint },
  ]
  const ready = checklist.every(item => item.done)

  const applyLocationSelection = (sel: LocationSelection) => {
    pinnedFromMap.current = true
    setLat(String(sel.lat))
    setLon(String(sel.lng))
    if (sel.city) setCity(sel.city)
    if (sel.state) setState(sel.state)
    if (sel.address) setAddress(sel.address)
    setCitySearchOpen(false)
    setLocatingText('resolved')
    setError('')
  }

  const resolveFromFields = async (signal?: AbortSignal) => {
    const cityTrim = city.trim()
    const stateTrim = state.trim()
    const addrTrim = address.trim()
    const combined = [addrTrim, cityTrim, stateTrim].filter(Boolean).join(', ')
    if (combined.length < 2) {
      setLocatingText('idle')
      return
    }

    const offlinePool = cityTrim ? searchIndianCities(cityTrim, 8) : addrTrim ? searchIndianCities(addrTrim, 5) : []
    const offlineExact = offlinePool.find(
      item =>
        item.city.toLowerCase() === cityTrim.toLowerCase() &&
        (!stateTrim || item.state.toLowerCase().includes(stateTrim.toLowerCase())),
    )

    if (!navigator.onLine || combined.length < 3) {
      const match = offlineExact ?? offlinePool[0]
      if (!match) {
        if (combined.length >= 3) setLocatingText('not-found')
        return
      }
      setLat(String(match.lat))
      setLon(String(match.lng))
      if (!stateTrim && match.state) setState(match.state)
      if (!cityTrim && match.city) setCity(match.city)
      setFocus({ lat: match.lat, lng: match.lng })
      setLocatingText('resolved')
      return
    }

    setLocatingText('searching')
    const online = await searchPlacesOnline(combined, signal)
    if (signal?.aborted) return

    const best =
      addrTrim && online[0]
        ? online[0]
        : offlineExact ?? online[0] ?? offlinePool[0]

    if (!best) {
      setLocatingText('not-found')
      return
    }
    setLat(String(best.lat))
    setLon(String(best.lng))
    if (!stateTrim && best.state) setState(best.state)
    if (!cityTrim && best.city) setCity(best.city)
    setFocus({ lat: best.lat, lng: best.lng })
    setLocatingText('resolved')
    setError('')
  }

  useEffect(() => {
    if (fieldEditTick === 0 || pinnedFromMap.current) return
    const ctrl = new AbortController()
    const timer = window.setTimeout(() => {
      void resolveFromFields(ctrl.signal)
    }, 450)
    return () => {
      window.clearTimeout(timer)
      ctrl.abort()
    }
  }, [fieldEditTick])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    if (!name.trim()) {
      setError('Enter a plant name before saving.')
      return
    }
    if (duplicate) {
      setError('A plant with this name already exists. Choose a unique plant name.')
      return
    }
    if (!city.trim() || !state.trim()) {
      setError('Enter the plant city and state before saving.')
      return
    }
    if (!validPoint) {
      setError('Select a location on the map or enter valid latitude and longitude coordinates.')
      return
    }

    setSaving(true)
    onBusy(true)
    setError('')
    try {
      const plant = await addPlant({
        name,
        city,
        state,
        address,
        lat: +lat,
        lon: +lon,
      })
      onSaved(plant)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save this plant.')
    } finally {
      setSaving(false)
      onBusy(false)
    }
  }

  return (
    <form className="atlas-add-form" onSubmit={submit} noValidate>
      <fieldset className="plant-reg-section">
        <legend>1. Plant identity</legend>
        <label>
          Plant name
          <input
            name="name"
            required
            maxLength={90}
            placeholder="e.g. Precast Plant — Pune North"
            value={name}
            onChange={e => {
              setName(e.target.value)
              setError('')
            }}
            aria-invalid={duplicate}
          />
        </label>
        {duplicate && (
          <p className="atlas-cart-error" role="alert">
            A plant with this name already exists. Choose a unique plant name.
          </p>
        )}
      </fieldset>

      <fieldset className="plant-reg-section">
        <legend>2. Exact plant location</legend>
        <GooglePlantLocation
          city={city}
          state={state}
          searchCentre={focus}
          point={validPoint ? { lat: +lat, lng: +lon } : undefined}
          onSelectLocation={applyLocationSelection}
        />

        <div className="atlas-config-fields">
          <label>
            City or town
            <input
              name="city"
              required
              maxLength={100}
              autoComplete="off"
              placeholder="Search an Indian city"
              value={city}
              onChange={e => {
                const nextCity = e.target.value
                pinnedFromMap.current = false
                setCity(nextCity)
                setCitySearchOpen(true)
                if (!nextCity.trim()) {
                  setFocus(undefined)
                }
                setFieldEditTick(t => t + 1)
                setError('')
              }}
            />
          </label>
          <label>
            State or union territory
            <input
              name="state"
              required
              maxLength={100}
              placeholder="e.g. Maharashtra"
              value={state}
              onChange={e => {
                setState(e.target.value)
                setFieldEditTick(t => t + 1)
                setError('')
              }}
            />
          </label>
        </div>

        {cityMatches.length > 0 && (
          <div className="plant-place-results" aria-label="Matching cities">
            {cityMatches.map(item => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  pinnedFromMap.current = false
                  setCity(item.city)
                  setState(item.state)
                  setLat(String(item.lat))
                  setLon(String(item.lng))
                  setFocus({ lat: item.lat, lng: item.lng })
                  setCitySearchOpen(false)
                  setLocatingText('resolved')
                  setError('')
                }}
              >
                {item.city}, {item.state}{' '}
                <small>
                  {item.lat.toFixed(4)}, {item.lng.toFixed(4)}
                </small>
              </button>
            ))}
          </div>
        )}

        <label>
          Exact site address / industrial area
          <div className="plant-address-row">
            <input
              name="address"
              maxLength={180}
              placeholder="Auto-filled from map search or enter plot / MIDC / street"
              value={address}
              onChange={e => {
                setAddress(e.target.value)
                setFieldEditTick(t => t + 1)
              }}
            />
            <button
              type="button"
              className="plant-layer-btn"
              disabled={!(address.trim() || city.trim()) || locatingText === 'searching'}
              onClick={() => {
                pinnedFromMap.current = false
                void resolveFromFields()
              }}
            >
              <MapPin size={12} aria-hidden="true" />
              {locatingText === 'searching' ? 'Locating…' : 'Set on map'}
            </button>
          </div>
        </label>

        {locatingText !== 'idle' && (
          <small className="plant-loc-status" role="status">
            {locatingText === 'searching' && 'Finding location and coordinates on map…'}
            {locatingText === 'resolved' && validPoint && `Location & coordinates set (${(+lat).toFixed(5)}, ${(+lon).toFixed(5)})`}
            {locatingText === 'not-found' && 'Could not auto-locate that text — pick a result above or click the map'}
          </small>
        )}

        <div className="atlas-config-fields">
          <label>
            Latitude
            <input
              name="lat"
              type="number"
              step="any"
              min="-90"
              max="90"
              required
              placeholder="Auto-filled or paste lat, lon"
              value={lat}
              onPaste={event => {
                const coords = parseCoordinatesInput(event.clipboardData.getData('text'))
                if (!coords) return
                event.preventDefault()
                pinnedFromMap.current = true
                setLat(String(coords.lat))
                setLon(String(coords.lng))
                setFocus(coords)
                setLocatingText('resolved')
                setError('')
              }}
              onChange={e => {
                const val = e.target.value
                pinnedFromMap.current = true
                setLat(val)
                if (val.trim() !== '' && lon.trim() !== '' && Number.isFinite(+val) && Number.isFinite(+lon)) {
                  setFocus({ lat: +val, lng: +lon })
                }
                setError('')
              }}
            />
          </label>
          <label>
            Longitude
            <input
              name="lon"
              type="number"
              step="any"
              min="-180"
              max="180"
              required
              placeholder="Auto-filled from map"
              value={lon}
              onChange={e => {
                const val = e.target.value
                pinnedFromMap.current = true
                setLon(val)
                if (lat.trim() !== '' && val.trim() !== '' && Number.isFinite(+lat) && Number.isFinite(+val)) {
                  setFocus({ lat: +lat, lng: +val })
                }
                setError('')
              }}
            />
          </label>
        </div>
      </fieldset>

      <div className="plant-ready-bar" aria-label="Configuration completion status">
        {checklist.map(item => (
          <span key={item.label} className={`plant-ready-chip ${item.done ? 'done' : ''}`}>
            {item.done ? <Check size={12} aria-hidden="true" /> : <Circle size={10} aria-hidden="true" />}
            {item.label}
          </span>
        ))}
      </div>

      {error && (
        <p role="alert" className="atlas-cart-error">
          {error}
        </p>
      )}
      <button className="atlas-modal-route-link" type="submit" disabled={!ready || saving}>
        {saving ? 'Saving…' : 'Save plant'}
      </button>
    </form>
  )
}
