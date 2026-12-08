import type { Session } from '@/auth/types'
import type { PlantSummary } from '@/registry/fleet'
import { apiRequest, clearAuthToken, getAuthToken, setAuthToken } from './http'

const BACKEND_SESSION_CACHE_KEY = 'safeact:api:session:v1'

export interface BackendSessionBundle {
  session: Session
  sites: PlantSummary[]
}

interface LoginResponse {
  access_token: string
  token_type?: string
}

interface MeMembership {
  site_id?: number | string
  site_slug?: string
  slug?: string
  role?: string
  permissions?: string[]
}

interface MeResponse {
  id: number | string
  email: string
  full_name?: string
  memberships?: MeMembership[]
}

interface ApiSite {
  id: number | string
  slug: string
  name: string
  city?: string
  state?: string
  lat?: number
  lon?: number
  shift?: string
  appliance?: string
  cameras?: number
  camera_count?: number
  cameras_armed?: number
  gpu_pct?: number
  open_alarms?: number
  critical_alarms?: number
  status?: 'online' | 'degraded' | 'offline'
  permissions?: string[]
}

function normalizeSitesPayload(payload: ApiSite[] | { items?: ApiSite[] }): ApiSite[] {
  if (Array.isArray(payload)) return payload
  if (payload && Array.isArray(payload.items)) return payload.items
  return []
}

function mapApiSite(site: ApiSite): PlantSummary {
  return {
    id: site.slug || String(site.id),
    name: site.name || site.slug,
    city: site.city || site.name || site.slug,
    state: site.state || '',
    lat: typeof site.lat === 'number' ? site.lat : NaN,
    lon: typeof site.lon === 'number' ? site.lon : NaN,
    cameras: site.cameras ?? site.camera_count ?? 0,
    camerasArmed: site.cameras_armed ?? 0,
    gpuPct: site.gpu_pct ?? 0,
    appliance: site.appliance || 'Backend API',
    openAlarms: site.open_alarms ?? 0,
    criticalAlarms: site.critical_alarms ?? 0,
    status: site.status ?? 'offline',
    shift: site.shift || '',
  }
}

function saveBackendSessionCache(bundle: BackendSessionBundle) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(BACKEND_SESSION_CACHE_KEY, JSON.stringify(bundle))
  } catch {
    // Ignore storage restrictions
  }
}

function clearBackendSessionCache() {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(BACKEND_SESSION_CACHE_KEY)
  } catch {
    // Ignore storage restrictions
  }
}

export function loadCachedBackendSession(): BackendSessionBundle | null {
  if (typeof window === 'undefined' || !getAuthToken()) return null
  try {
    const raw = window.localStorage.getItem(BACKEND_SESSION_CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<BackendSessionBundle>
    if (!parsed?.session?.userId || !Array.isArray(parsed.sites)) return null
    return { session: parsed.session, sites: parsed.sites }
  } catch {
    return null
  }
}

async function fetchBackendSession(): Promise<BackendSessionBundle> {
  const [meRes, sitesRes] = await Promise.all([
    apiRequest<MeResponse>('/api/auth/me'),
    apiRequest<ApiSite[] | { items?: ApiSite[] }>('/api/sites'),
  ])

  const me = meRes.data
  const rawSites = normalizeSitesPayload(sitesRes.data)
  const sitePermissions: Record<string, string[]> = {}
  const sites: PlantSummary[] = []

  for (const rawSite of rawSites) {
    const slug = rawSite.slug || String(rawSite.id)
    const membership = me.memberships?.find(m => (m.site_slug ?? m.slug) === slug || String(m.site_id) === String(rawSite.id))
    const perms = rawSite.permissions ?? membership?.permissions ?? []
    sitePermissions[slug] = perms
    sites.push(mapApiSite(rawSite))
  }

  const canManageAny = Object.values(sitePermissions).some(perms =>
    perms.some(p => p === 'camera:manage' || p === 'operations:manage' || p === 'admin' || p === '*'),
  )
  const homePlantId =
    sites.find(s => s.id === 'chakan')?.id ??
    sites[0]?.id ?? ''

  const session: Session = {
    userId: String(me.id),
    name: me.full_name?.trim() || me.email,
    email: me.email,
    role: canManageAny ? 'Admin' : 'User',
    homePlantId,
    authSource: 'api',
    sitePermissions,
  }
  const bundle = { session, sites }
  saveBackendSessionCache(bundle)
  return bundle
}

export async function loginWithBackend(
  email: string,
  password: string,
): Promise<BackendSessionBundle> {
  const cleanEmail = email.trim()
  if (!cleanEmail || !password) {
    throw new Error('Enter your email and password.')
  }

  const loginRes = await apiRequest<LoginResponse>('/api/auth/login', {
    method: 'POST',
    auth: false,
    body: { email: cleanEmail, password },
  })

  if (!loginRes.data?.access_token) {
    throw new Error('Authentication response did not include an access token.')
  }

  setAuthToken(loginRes.data.access_token)
  try {
    return await fetchBackendSession()
  } catch (err) {
    clearAuthToken()
    clearBackendSessionCache()
    throw err
  }
}

export async function restoreBackendSession(): Promise<BackendSessionBundle | null> {
  if (!getAuthToken()) {
    clearBackendSessionCache()
    return null
  }
  return fetchBackendSession()
}

export function logoutBackendSession() {
  clearAuthToken()
  clearBackendSessionCache()
}
