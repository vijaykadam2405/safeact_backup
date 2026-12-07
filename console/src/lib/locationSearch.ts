import cities from '@/data/indiaCities.json'
import { PLANTS } from '@/registry/fleet'

export interface PlaceSuggestion {
  id: string
  label: string
  city: string
  state: string
  address?: string
  lat: number
  lng: number
  exact: boolean
  source: 'nominatim' | 'offline'
}

export const OFFLINE_PLACES: PlaceSuggestion[] = (() => {
  const list: PlaceSuggestion[] = Object.entries(cities).flatMap(([state, rows]) =>
    rows.map(([city, lat, lon]) => ({
      id: `offline:${city}:${state}:${lat}:${lon}`,
      label: `${city}, ${state}`,
      city: String(city),
      state,
      lat: Number(lat),
      lng: Number(lon),
      exact: false,
      source: 'offline' as const,
    })),
  )
  for (const site of PLANTS) {
    if (!list.some(p => p.city === site.city && p.state === site.state)) {
      list.push({
        id: `offline:${site.id}`,
        label: `${site.city}, ${site.state}`,
        city: site.city,
        state: site.state,
        lat: site.lat,
        lng: site.lon,
        exact: false,
        source: 'offline',
      })
    }
  }
  return list
})()

const isValidCoords = (lat: number, lng: number) =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180

/**
 * Parse a "lat, lng" coordinate pair or a Google Maps URL containing coordinates.
 */
export function parseCoordinatesInput(raw: string): { lat: number; lng: number } | null {
  const text = raw.trim()
  if (!text) return null

  const pair = text.match(/^([+-]?\d+(?:\.\d+)?)\s*[,;\s]\s*([+-]?\d+(?:\.\d+)?)$/)
  if (pair) {
    const lat = Number(pair[1])
    const lng = Number(pair[2])
    return isValidCoords(lat, lng) ? { lat, lng } : null
  }

  const atMatch = text.match(/@([+-]?\d+(?:\.\d+)?),\s*([+-]?\d+(?:\.\d+)?)/)
  if (atMatch) {
    const lat = Number(atMatch[1])
    const lng = Number(atMatch[2])
    return isValidCoords(lat, lng) ? { lat, lng } : null
  }

  const bangMatch = text.match(/!3d([+-]?\d+(?:\.\d+)?)!4d([+-]?\d+(?:\.\d+)?)/)
  if (bangMatch) {
    const lat = Number(bangMatch[1])
    const lng = Number(bangMatch[2])
    return isValidCoords(lat, lng) ? { lat, lng } : null
  }

  const queryMatch = text.match(/[?&](?:q|query|ll)=([+-]?\d+(?:\.\d+)?),\s*([+-]?\d+(?:\.\d+)?)/)
  if (queryMatch) {
    const lat = Number(queryMatch[1])
    const lng = Number(queryMatch[2])
    return isValidCoords(lat, lng) ? { lat, lng } : null
  }

  return null
}

/**
 * Search bundled Indian cities offline (prefix matches ranked before substring matches).
 */
export function searchIndianCities(query: string, limit = 8): PlaceSuggestion[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const seen = new Set<string>()
  const scored: { rank: number; item: PlaceSuggestion }[] = []

  for (const item of OFFLINE_PLACES) {
    const cityLower = item.city.toLowerCase()
    const fullLower = `${item.city}, ${item.state}`.toLowerCase()
    let rank = -1
    if (cityLower.startsWith(q)) rank = 0
    else if (fullLower.includes(q)) rank = 1
    if (rank < 0) continue

    const key = `${item.city}|${item.state}`
    if (seen.has(key)) continue
    seen.add(key)
    scored.push({ rank, item })
  }

  scored.sort(
    (a, b) =>
      a.rank - b.rank ||
      a.item.city.length - b.item.city.length ||
      a.item.city.localeCompare(b.item.city),
  )
  return scored.slice(0, limit).map(entry => entry.item)
}

interface NominatimAddress {
  city?: string
  town?: string
  village?: string
  suburb?: string
  municipality?: string
  county?: string
  state_district?: string
  state?: string
  road?: string
  industrial?: string
  neighbourhood?: string
}

interface NominatimItem {
  place_id: number
  display_name: string
  lat: string
  lon: string
  type?: string
  class?: string
  address?: NominatimAddress
}

function extractCity(addr?: NominatimAddress): string {
  if (!addr) return ''
  return (
    addr.city ||
    addr.town ||
    addr.village ||
    addr.municipality ||
    addr.state_district ||
    addr.county ||
    addr.suburb ||
    ''
  )
}

function isExactPlace(item: NominatimItem): boolean {
  const broad = new Set(['city', 'town', 'state', 'administrative', 'county', 'district'])
  return !broad.has(item.type ?? '')
}

/**
 * Query OpenStreetMap Nominatim for exact Indian plant addresses, industrial parks, and landmarks.
 */
export async function searchPlacesOnline(query: string, signal?: AbortSignal): Promise<PlaceSuggestion[]> {
  const q = query.trim()
  if (q.length < 3) return []
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=in&limit=6&q=${encodeURIComponent(q)}`
    const response = await fetch(url, { signal, headers: { Accept: 'application/json' } })
    if (!response.ok) return []
    const items = (await response.json()) as NominatimItem[]
    return items
      .map((item): PlaceSuggestion | null => {
        const lat = Number(item.lat)
        const lng = Number(item.lon)
        if (!isValidCoords(lat, lng)) return null
        const city = extractCity(item.address)
        const state = item.address?.state ?? ''
        const parts = item.display_name.split(',').map(p => p.trim())
        const conciseAddress = parts.slice(0, Math.min(4, parts.length)).join(', ')
        return {
          id: `nom:${item.place_id}`,
          label: item.display_name,
          city,
          state,
          address: conciseAddress,
          lat: +lat.toFixed(6),
          lng: +lng.toFixed(6),
          exact: isExactPlace(item),
          source: 'nominatim',
        }
      })
      .filter((item): item is PlaceSuggestion => item !== null)
  } catch {
    return []
  }
}

/**
 * Reverse-geocode exact map click/drag coordinates to city, state, and street/site address.
 */
export async function reverseGeocodeOnline(
  lat: number,
  lng: number,
  signal?: AbortSignal,
): Promise<{ city: string; state: string; address: string } | null> {
  if (!isValidCoords(lat, lng)) return null
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`
    const response = await fetch(url, { signal, headers: { Accept: 'application/json' } })
    if (!response.ok) return null
    const data = (await response.json()) as NominatimItem
    if (!data?.display_name) return null
    const parts = data.display_name.split(',').map(p => p.trim())
    return {
      city: extractCity(data.address),
      state: data.address?.state ?? '',
      address: parts.slice(0, Math.min(4, parts.length)).join(', '),
    }
  } catch {
    return null
  }
}

export function googleMapsLink(lat?: number, lng?: number, fallbackQuery?: string): string {
  const q =
    lat !== undefined && lng !== undefined && isValidCoords(lat, lng)
      ? `${lat},${lng}`
      : fallbackQuery?.trim() || 'India'
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`
}
