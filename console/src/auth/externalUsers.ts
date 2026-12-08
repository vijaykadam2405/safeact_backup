import { reservedAdminName } from '@/auth/workspace'
import { readJson, writeJson } from '@/lib/storage'
import type { Role, Session } from './types'

export interface ExternalUserAccount extends Session {
  username: string
  email: string
  isActive: boolean
  createdAt: string
  /** Browser-local password for offline/local-DB mode only; unused when backend API is connected. */
  localPassword?: string
}

export interface CreateLocalUserInput {
  fullName: string
  email: string
  password: string
  role: Role
  homePlantId: string
  isActive?: boolean
}

const EXTERNAL_USERS_KEY = 'safeact:external-users:v1'
export const EXTERNAL_USER_PASSWORD = 'user123'

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase()
}

export function externalUserId(emailOrUsername: string): string {
  return `ext:${normalizeUsername(emailOrUsername)}`
}

export function loadExternalUsers(): ExternalUserAccount[] {
  const saved = readJson<unknown>(EXTERNAL_USERS_KEY, [])
  if (!Array.isArray(saved)) return []
  return saved
    .filter(
      (item): item is Partial<ExternalUserAccount> & Pick<ExternalUserAccount, 'userId' | 'username' | 'name'> =>
        Boolean(item && typeof item === 'object' && 'userId' in item && 'username' in item && 'name' in item),
    )
    .map(item => ({
      userId: item.userId,
      username: normalizeUsername(item.username),
      email: normalizeUsername(item.email || item.username),
      name: item.name,
      role: item.role === 'Admin' ? 'Admin' : 'User',
      homePlantId: item.homePlantId || 'wada',
      isActive: item.isActive !== false,
      createdAt: item.createdAt || new Date(0).toISOString(),
      localPassword: item.localPassword,
    }))
}

export function createLocalUser(input: CreateLocalUserInput): { user: ExternalUserAccount | null; error?: string } {
  const email = normalizeUsername(input.email)
  const fullName = input.fullName.trim()
  if (!fullName || !email) {
    return { user: null, error: 'Enter full name and email.' }
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { user: null, error: 'Enter a valid email address (for example, name@gmail.com).' }
  }
  if (reservedAdminName(email) || email === 'user' || email.startsWith('user:')) {
    return { user: null, error: 'That email is reserved.' }
  }
  if (input.password.length < 6) {
    return { user: null, error: 'Password must be at least 6 characters.' }
  }
  const existing = loadExternalUsers()
  if (existing.some(item => item.email === email || item.username === email || item.userId === externalUserId(email))) {
    return { user: null, error: 'A user with this email already exists.' }
  }
  const created: ExternalUserAccount = {
    userId: externalUserId(email),
    username: email,
    email,
    name: fullName,
    role: input.role,
    homePlantId: input.homePlantId,
    isActive: input.isActive !== false,
    createdAt: new Date().toISOString(),
    localPassword: input.password,
  }
  if (!writeJson(EXTERNAL_USERS_KEY, [created, ...existing])) {
    return { user: null, error: 'Could not save this user in browser storage.' }
  }
  return { user: created }
}

export function upsertExternalUser(rawUsername: string, homePlantId = 'external', displayName?: string): ExternalUserAccount | null {
  const username = normalizeUsername(rawUsername)
  if (!username || reservedAdminName(username)) return null
  const display = rawUsername.trim()
  const existing = loadExternalUsers()
  const match = existing.find(item => item.username === username || item.email === username || item.userId === externalUserId(username))
  if (match) return match
  const created: ExternalUserAccount = {
    userId: externalUserId(username),
    username,
    email: username,
    name: displayName?.trim() || display,
    role: 'User',
    homePlantId,
    isActive: true,
    createdAt: new Date().toISOString(),
  }
  return writeJson(EXTERNAL_USERS_KEY, [created, ...existing]) ? created : null
}

export function setExternalUserActive(userId: string, isActive: boolean): boolean {
  const existing = loadExternalUsers()
  const next = existing.map(item => (item.userId === userId ? { ...item, isActive } : item))
  return writeJson(EXTERNAL_USERS_KEY, next)
}

export function removeExternalUser(userId: string): boolean {
  const existing = loadExternalUsers()
  const next = existing.filter(item => item.userId !== userId)
  if (next.length === existing.length) return true
  return writeJson(EXTERNAL_USERS_KEY, next)
}

export function findExternalUser(username: string, password: string): ExternalUserAccount | null {
  const clean = normalizeUsername(username)
  if (!clean) return null
  const match = loadExternalUsers().find(item => item.email === clean || item.username === clean)
  if (!match || !match.isActive) return null
  const expected = match.localPassword ?? EXTERNAL_USER_PASSWORD
  return password === expected ? match : null
}
