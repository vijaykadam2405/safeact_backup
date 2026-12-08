import { DEMO_ADMIN_EMAIL, REAL_ADMIN_EMAIL, realWorkspace, selectWorkspace, workspace, workspaceKey, type Workspace } from './workspace'
import { DEMO_ONLY } from '@/config/env'
import { authenticateLocalAdmin } from './localAdmin'
import { clearNotices } from '@/lib/notifications'
import { getPlant } from '@/data/plants'
import { setBackendSites } from '@/data/plantDirectory'
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { PLANTS } from '@/registry/fleet'
import { readJson, writeJson } from '@/lib/storage'
import { API_BASE_URL, IS_BACKEND_ENABLED } from '@/services/api/config'
import {
  loadCachedBackendSession,
  loginWithBackend,
  logoutBackendSession,
  restoreBackendSession,
} from '@/services/api/auth'
import { AUTH_TOKEN_KEY, getAuthToken, registerUnauthorizedHandler } from '@/services/api/http'
import { canAccess, isPlantAdmin } from './permissions'
import { authenticateDemo } from './demoCredentials'
import { findExternalUser, loadExternalUsers } from './externalUsers'
import type { AccessActivity, AccessGrant, Permission, Session, SharedPermission } from './types'

const sessionKey = 'safeact:session:v1'
const SESSION_KEY = workspaceKey(sessionKey)
const realAdmin: Session = { userId: 'real-admin', name: 'Operations admin', email: REAL_ADMIN_EMAIL, role: 'Admin', homePlantId: '' }
const SESSION_DURATION = 8 * 60 * 60 * 1000
const ACCESS_KEY = workspaceKey('safeact:access:v1')
export const DEMO_ACCOUNTS: Session[] = [
  { userId: 'admin', name: 'Demo admin', email: DEMO_ADMIN_EMAIL, role: 'Admin', homePlantId: PLANTS[0].id },
  ...PLANTS.map(plant => ({ userId: `user:${plant.id}`, name: `${plant.city} User`, role: 'User' as const, homePlantId: plant.id })),
]
interface AccessState { grants: AccessGrant[]; activity: AccessActivity[] }
interface SignInResult { ok: boolean; error?: string }
interface SessionContext {
  session: Session | null
  restoring: boolean
  grants: AccessGrant[]
  activity: AccessActivity[]
  sessionExpired: boolean
  storageError: string
  signIn: (username: string, password: string, enroll?: boolean) => Promise<SignInResult>
  signOut: () => void
  can: (siteId: string, permission: Permission) => boolean
  isAdmin: (siteId: string) => boolean
  grantAccess: (siteId: string, recipientId: string, permissions: SharedPermission[], expiresAt?: string) => string | null
  revokeAccess: (id: string) => void
}
const Context = createContext<SessionContext | null>(null)
function loadSession(): Session | null {
  if (IS_BACKEND_ENABLED && typeof window !== 'undefined') {
    const cached = loadCachedBackendSession()
    if (cached) {
      setBackendSites(cached.sites)
      return cached.session
    }
    return null
  }
  const saved = readJson<Partial<Session> | null>(SESSION_KEY, null)
  if (saved?.expiresAt && saved.expiresAt <= Date.now()) return null
  if (DEMO_ONLY) return saved?.userId === 'admin' && saved.expiresAt
    ? { ...DEMO_ACCOUNTS[0], expiresAt: saved.expiresAt } : null
  if (realWorkspace) return saved?.userId === realAdmin.userId && saved.expiresAt ? { ...realAdmin, expiresAt: saved.expiresAt } : null
  const account = saved?.userId?.startsWith('admin:') ? DEMO_ACCOUNTS[0] : [...DEMO_ACCOUNTS, ...loadExternalUsers()].find(account => account.userId === saved?.userId)
  return account ? { ...account, expiresAt: saved?.expiresAt ?? Date.now() + SESSION_DURATION } : null
}
function loadAccess(): AccessState {
  const saved = readJson<Partial<AccessState>>(ACCESS_KEY, {})
  return { grants: Array.isArray(saved.grants) ? saved.grants : [], activity: Array.isArray(saved.activity) ? saved.activity : [] }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(loadSession)
  const [restoring, setRestoring] = useState(() => IS_BACKEND_ENABLED && typeof window !== 'undefined' && Boolean(getAuthToken()) && !loadCachedBackendSession())
  const [sessionExpired, setSessionExpired] = useState(() => {
    if (IS_BACKEND_ENABLED) return false
    const saved = readJson<Session | null>(SESSION_KEY, null)
    return Boolean(saved?.expiresAt && saved.expiresAt <= Date.now())
  })
  const [access, setAccess] = useState<AccessState>(loadAccess)
  const [storageError, setStorageError] = useState('')
  const [now, setNow] = useState(Date.now)

  const handleUnauthorized = useCallback(() => {
    logoutBackendSession()
    setBackendSites(null)
    clearNotices()
    setSessionExpired(true)
    setRestoring(false)
    setSession(null)
  }, [])

  useEffect(() => {
    registerUnauthorizedHandler(handleUnauthorized)
    return () => registerUnauthorizedHandler(null)
  }, [handleUnauthorized])

  useEffect(() => {
    if (!IS_BACKEND_ENABLED) return
    if (!getAuthToken()) {
      setRestoring(false)
      return
    }
    let cancelled = false
    void restoreBackendSession()
      .then(restored => {
        if (cancelled) return
        if (restored) {
          setBackendSites(restored.sites)
          setSession(restored.session)
          setSessionExpired(false)
        } else {
          setBackendSites(null)
          setSession(null)
        }
      })
      .catch(() => {
        if (cancelled) return
        if (!getAuthToken()) {
          setBackendSites(null)
          setSession(null)
        }
      })
      .finally(() => {
        if (!cancelled) setRestoring(false)
      })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    const refresh = () => setNow(Date.now())
    const timer = window.setInterval(refresh, 1000)
    window.addEventListener('focus', refresh)
    return () => { clearInterval(timer); window.removeEventListener('focus', refresh) }
  }, [])

  useEffect(() => {
    if (IS_BACKEND_ENABLED) {
      setStorageError('')
      return
    }
    const ok = writeJson(SESSION_KEY, session) && writeJson(ACCESS_KEY, access)
    setStorageError(ok ? '' : 'Browser storage is unavailable. Changes last only for this session.')
  }, [session, access])

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (IS_BACKEND_ENABLED) {
        if (event.key === AUTH_TOKEN_KEY || event.key === null) {
          if (!getAuthToken()) {
            setBackendSites(null)
            setSession(null)
            setSessionExpired(false)
            setRestoring(false)
          } else {
            const cached = loadCachedBackendSession()
            if (cached) {
              setBackendSites(cached.sites)
              setSession(cached.session)
            }
          }
        }
        return
      }
      if (event.key === ACCESS_KEY || event.key === null) setAccess(loadAccess())
      if (event.key === SESSION_KEY || event.key === null) setSession(loadSession())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  useEffect(() => {
    if (session?.expiresAt && now >= session.expiresAt) {
      setSessionExpired(true)
      setSession(null)
    }
  }, [now, session])

  const isAdmin = (siteId: string) => isPlantAdmin(session, siteId)
  const can = (siteId: string, permission: Permission) => canAccess(session, access.grants, siteId, permission, now)

  const grantAccess: SessionContext['grantAccess'] = (siteId, recipientId, permissions, expiresAt) => {
    const recipient = [...DEMO_ACCOUNTS, ...loadExternalUsers()].find(account => account.userId === recipientId)
    const allowed: SharedPermission[] = ['analytics.view', 'anpr.analytics.view', 'reports.view']
    if (!isAdmin(siteId) || !getPlant(siteId) || !recipient || recipient.role !== 'User' || recipient.homePlantId === siteId || !permissions.length
      || permissions.some(value => !allowed.includes(value))
      || expiresAt && (!Number.isFinite(Date.parse(expiresAt)) || Date.parse(expiresAt) <= Date.now())) return null
    const at = new Date().toISOString()
    const grant: AccessGrant = { id: crypto.randomUUID(), sourcePlantId: siteId, recipientId, recipientPlantId: recipient.homePlantId, permissions: [...new Set(permissions)], createdAt: at, ...(expiresAt ? { expiresAt } : {}) }
    setAccess(previous => ({ grants: [...previous.grants, grant], activity: [{ id: crypto.randomUUID(), siteId, at, actorId: session!.userId, action: 'Shared access granted', reference: recipient.name }, ...previous.activity] }))
    return grant.id
  }

  const revokeAccess = (id: string) => {
    const grant = access.grants.find(item => item.id === id)
    if (!grant || grant.revokedAt || !isAdmin(grant.sourcePlantId)) return
    const at = new Date().toISOString()
    setAccess(previous => ({ grants: previous.grants.map(item => item.id === id ? { ...item, revokedAt: at } : item), activity: [{ id: crypto.randomUUID(), siteId: grant.sourcePlantId, at, actorId: session!.userId, action: 'Shared access revoked', reference: grant.recipientId }, ...previous.activity] }))
  }

  return <Context.Provider value={{ session, restoring, sessionExpired, ...access, storageError, can, isAdmin, grantAccess, revokeAccess,
    signIn: async (username, password, enroll = false) => {
      const email = username.trim().toLowerCase()
      const enter = (account: Session, mode: Workspace) => {
        const next = { ...account, expiresAt: Date.now() + SESSION_DURATION }
        if (!writeJson(workspaceKey(sessionKey, mode), next)) return { ok: false, error: 'Browser storage is unavailable.' }
        selectWorkspace(mode)
        if (mode !== workspace) {
          window.location.replace('/')
        } else {
          setSessionExpired(false)
          setSession(next)
        }
        return { ok: true }
      }
      if (email === DEMO_ADMIN_EMAIL) {
        return authenticateDemo(email, password) ? enter(DEMO_ACCOUNTS[0], 'demo') : { ok: false, error: 'Incorrect email or password.' }
      }
      if (DEMO_ONLY) return { ok: false, error: 'Use the demo administrator email and password.' }
      if (API_BASE_URL) {
        try {
          const { session: nextSession, sites } = await loginWithBackend(username, password)
          if (workspace !== 'real') { selectWorkspace('real'); window.location.replace('/'); return { ok: true } }
          setBackendSites(sites)
          setSessionExpired(false)
          setSession(nextSession)
          return { ok: true }
        } catch (err) {
          setBackendSites(null)
          return { ok: false, error: err instanceof Error ? err.message : 'Unable to sign in.' }
        }
      }

      if (email === REAL_ADMIN_EMAIL) {
        return await authenticateLocalAdmin(password, enroll) ? enter(realAdmin, 'real') : { ok: false, error: 'Unable to sign in with this password.' }
      }
      const userId = authenticateDemo(username, password)
      if (userId) {
        const account = DEMO_ACCOUNTS.find(item => item.userId === userId)
        if (!account) return { ok: false, error: 'Incorrect username or password.' }
        return enter(account, 'demo')
      }
      const external = findExternalUser(username, password)
      if (!external) return { ok: false, error: 'Incorrect username or password.' }
      return enter({ userId: external.userId, name: external.name, role: 'User', homePlantId: external.homePlantId }, 'demo')
    },
    signOut: () => {
      if (IS_BACKEND_ENABLED) logoutBackendSession()
      setBackendSites(null)
      clearNotices()
      setSessionExpired(false)
      setSession(null)
    },
  }}>{children}</Context.Provider>
}

export function useSession(): SessionContext {
  const context = useContext(Context)
  if (!context) throw new Error('useSession must be used within SessionProvider')
  return context
}
