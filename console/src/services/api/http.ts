import { API_BASE_URL } from './config'

export const AUTH_TOKEN_KEY = 'safeact:auth:token:v1'

function readStoredToken(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage.getItem(AUTH_TOKEN_KEY) || null
  } catch {
    return null
  }
}

function writeStoredToken(token: string | null) {
  if (typeof window === 'undefined') return
  try {
    if (token) window.localStorage.setItem(AUTH_TOKEN_KEY, token)
    else window.localStorage.removeItem(AUTH_TOKEN_KEY)
  } catch {
    // Ignore storage quota or privacy-mode restrictions
  }
}

let authToken: string | null = readStoredToken()
let unauthorizedListener: (() => void) | null = null

export function setAuthToken(token: string | null) {
  authToken = token
  writeStoredToken(token)
}

export function getAuthToken(): string | null {
  if (typeof window !== 'undefined') {
    try {
      const stored = window.localStorage.getItem(AUTH_TOKEN_KEY)
      authToken = stored || null
    } catch {
      // Keep in-memory fallback when localStorage is inaccessible
    }
  }
  return authToken
}

export function clearAuthToken() {
  setAuthToken(null)
}

export function registerUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedListener = handler
}

export interface ApiFieldError {
  field: string
  message: string
}

export class ApiError extends Error {
  status: number
  code?: string
  requestId?: string
  fieldErrors?: ApiFieldError[]

  constructor(
    message: string,
    options: { status: number; code?: string; requestId?: string; fieldErrors?: ApiFieldError[] },
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = options.status
    this.code = options.code
    this.requestId = options.requestId
    this.fieldErrors = options.fieldErrors
  }
}

export function resolveBackendUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl
  if (!API_BASE_URL) {
    throw new ApiError('Backend URL (VITE_SAFEACT_API_URL) is not configured.', { status: 0 })
  }
  const path = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`
  return `${API_BASE_URL}${path}`
}

function parseFieldErrors(raw: unknown): ApiFieldError[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out: ApiFieldError[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const rec = item as Record<string, unknown>
    const field = typeof rec.field === 'string'
      ? rec.field
      : Array.isArray(rec.loc)
        ? rec.loc.filter(part => part !== 'body').join('.')
        : ''
    const message = typeof rec.message === 'string'
      ? rec.message
      : typeof rec.msg === 'string'
        ? rec.msg
        : ''
    if (message) out.push({ field, message })
  }
  return out.length ? out : undefined
}

function formatErrorMessage(
  status: number,
  body: Record<string, unknown> | null,
  requestId?: string,
  fieldErrors?: ApiFieldError[],
): string {
  let base = ''
  if (body) {
    if (typeof body.detail === 'string' && body.detail.trim()) base = body.detail.trim()
    else if (typeof body.message === 'string' && body.message.trim()) base = body.message.trim()
    else if (Array.isArray(body.detail)) {
      const parsed = parseFieldErrors(body.detail)
      if (parsed?.length) {
        base = parsed.map(err => (err.field ? `${err.field}: ${err.message}` : err.message)).join('; ')
      }
    }
  }
  if (!base && fieldErrors?.length) {
    base = fieldErrors.map(err => (err.field ? `${err.field}: ${err.message}` : err.message)).join('; ')
  }
  if (!base) {
    if (status === 401) base = 'Session expired or invalid credentials. Sign in again.'
    else if (status === 403) base = 'You do not have permission for this action.'
    else if (status === 412) base = 'Camera record changed elsewhere (stale revision). Reload and try again.'
    else if (status === 428) base = 'Missing revision header (If-Match). Reload the camera and retry.'
    else base = `Request failed (HTTP ${status}).`
  }
  return requestId && !base.includes(requestId) ? `${base} (Request ID: ${requestId})` : base
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  auth?: boolean
  ifMatch?: string
  idempotencyKey?: string
  timeoutMs?: number
  signal?: AbortSignal
}

export interface ApiResponse<T> {
  data: T
  status: number
  headers: Headers
  etag?: string
  location?: string
  requestId?: string
}

export async function apiRequest<T>(pathOrUrl: string, options: ApiRequestOptions = {}): Promise<ApiResponse<T>> {
  const {
    method = 'GET',
    body,
    auth = true,
    ifMatch,
    idempotencyKey,
    timeoutMs = 15000,
    signal,
  } = options

  const url = resolveBackendUrl(pathOrUrl)
  const headers = new Headers({ Accept: 'application/json' })
  if (body !== undefined) headers.set('Content-Type', 'application/json')
  if (ifMatch) headers.set('If-Match', ifMatch)
  if (idempotencyKey) headers.set('Idempotency-Key', idempotencyKey)

  if (auth) {
    const token = getAuthToken()
    if (!token) {
      unauthorizedListener?.()
      throw new ApiError('Authentication required. Please sign in.', { status: 401 })
    }
    headers.set('Authorization', `Bearer ${token}`)
  }

  const controller = new AbortController()
  const onExternalAbort = () => controller.abort()
  signal?.addEventListener('abort', onExternalAbort, { once: true })
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)

  let response: Response
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    })
  } catch (err) {
    const aborted = controller.signal.aborted && !signal?.aborted
    throw new ApiError(
      aborted
        ? `Request timed out after ${Math.round(timeoutMs / 1000)}s calling ${url}.`
        : `Unable to reach SafeAct backend at ${API_BASE_URL || url}. Check network, server, and CORS settings.`,
      { status: 0, code: err instanceof Error ? err.name : 'NETWORK_ERROR' },
    )
  } finally {
    window.clearTimeout(timer)
    signal?.removeEventListener('abort', onExternalAbort)
  }

  const headerRequestId = response.headers.get('X-Request-ID') ?? undefined
  const etag = response.headers.get('ETag') ?? undefined
  const location = response.headers.get('Location') ?? undefined

  let parsedBody: unknown = null
  const text = await response.text()
  if (text) {
    try {
      parsedBody = JSON.parse(text)
    } catch {
      parsedBody = { detail: text }
    }
  }

  if (!response.ok) {
    const bodyObj = parsedBody && typeof parsedBody === 'object' ? (parsedBody as Record<string, unknown>) : null
    const requestId = (typeof bodyObj?.requestId === 'string' ? bodyObj.requestId : undefined) ?? headerRequestId
    const code = typeof bodyObj?.code === 'string' ? bodyObj.code : undefined
    const fieldErrors = parseFieldErrors(bodyObj?.fieldErrors) ?? (Array.isArray(bodyObj?.detail) ? parseFieldErrors(bodyObj?.detail) : undefined)
    if (response.status === 401 && auth) {
      clearAuthToken()
      unauthorizedListener?.()
    }
    throw new ApiError(formatErrorMessage(response.status, bodyObj, requestId, fieldErrors), {
      status: response.status,
      code,
      requestId,
      fieldErrors,
    })
  }

  return {
    data: parsedBody as T,
    status: response.status,
    headers: response.headers,
    etag,
    location,
    requestId: headerRequestId,
  }
}
