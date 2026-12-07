import { clearNotices } from '@/lib/notifications'
import { getPlant } from '@/data/plants'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { PLANTS } from '@/registry/fleet'
import { readJson, writeJson } from '@/lib/storage'
import { canAccess, isPlantAdmin } from './permissions'
import { authenticateDemo } from './demoCredentials'
import { findExternalUser, loadExternalUsers } from './externalUsers'
import type { AccessActivity, AccessGrant, Permission, Session, SharedPermission } from './types'

const SESSION_KEY = 'safeact:session:v1'
const SESSION_DURATION = 8 * 60 * 60 * 1000
const ACCESS_KEY = 'safeact:access:v1'
export const DEMO_ACCOUNTS: Session[] = [
  { userId: 'admin', name: 'Admin', role: 'Admin', homePlantId: PLANTS[0].id },
  ...PLANTS.map(plant => ({ userId: `user:${plant.id}`, name: `${plant.city} User`, role: 'User' as const, homePlantId: plant.id })),
]
interface AccessState { grants: AccessGrant[]; activity: AccessActivity[] }
interface SessionContext {
  session: Session | null
  grants: AccessGrant[]
  activity: AccessActivity[]
  sessionExpired: boolean
  storageError: string
  signIn: (username: string, password: string) => boolean
  signOut: () => void
  can: (siteId: string, permission: Permission) => boolean
  isAdmin: (siteId: string) => boolean
  grantAccess: (siteId: string, recipientId: string, permissions: SharedPermission[], expiresAt?: string) => string | null
  revokeAccess: (id: string) => void
}
const Context = createContext<SessionContext | null>(null)
function loadSession(): Session | null {
  const saved = readJson<Partial<Session> | null>(SESSION_KEY, null)
  if (saved?.expiresAt && saved.expiresAt <= Date.now()) return null
  const account = saved?.userId?.startsWith('admin:') ? DEMO_ACCOUNTS[0] : [...DEMO_ACCOUNTS, ...loadExternalUsers()].find(account => account.userId === saved?.userId)
  return account ? { ...account, expiresAt: saved?.expiresAt ?? Date.now() + SESSION_DURATION } : null
}
function loadAccess(): AccessState {
  const saved = readJson<Partial<AccessState>>(ACCESS_KEY, {})
  return { grants: Array.isArray(saved.grants) ? saved.grants : [], activity: Array.isArray(saved.activity) ? saved.activity : [] }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(loadSession)
  const [sessionExpired, setSessionExpired] = useState(() => {
    const saved = readJson<Session | null>(SESSION_KEY, null)
    return Boolean(saved?.expiresAt && saved.expiresAt <= Date.now())
  })
  const [access, setAccess] = useState<AccessState>(loadAccess)
  const [storageError, setStorageError] = useState('')
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const refresh = () => setNow(Date.now())
    const timer = window.setInterval(refresh, 1000)
    window.addEventListener('focus', refresh)
    return () => { clearInterval(timer); window.removeEventListener('focus', refresh) }
  }, [])
  useEffect(() => {
    const ok = writeJson(SESSION_KEY, session) && writeJson(ACCESS_KEY, access)
    setStorageError(ok ? '' : 'Browser storage is unavailable. Changes last only for this session.')
  }, [session, access])
  useEffect(() => {
    const sync = (event: StorageEvent) => {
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
  return <Context.Provider value={{ session, sessionExpired, ...access, storageError, can, isAdmin, grantAccess, revokeAccess,
    signIn: (username, password) => {
      const userId = authenticateDemo(username, password)
      if (userId) {
        const account = DEMO_ACCOUNTS.find(item => item.userId === userId)
        if (!account) return false
        setSessionExpired(false)
        setSession({ ...account, expiresAt: Date.now() + SESSION_DURATION })
        return true
      }
      const external = findExternalUser(username, password)
      if (!external) return false
      setSessionExpired(false)
      setSession({ expiresAt: Date.now() + SESSION_DURATION, userId: external.userId, name: external.name, role: 'User', homePlantId: external.homePlantId })
      return true
    },
    signOut: () => { clearNotices(); setSession(null) },
  }}>{children}</Context.Provider>
}

export function useSession(): SessionContext {
  const context = useContext(Context)
  if (!context) throw new Error('useSession must be used within SessionProvider')
  return context
}
