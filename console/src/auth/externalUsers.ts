import { reservedAdminName } from '@/auth/workspace'
import { readJson, writeJson } from '@/lib/storage'
import type { Session } from './types'

export interface ExternalUserAccount extends Session {
  username: string
}

const EXTERNAL_USERS_KEY = 'safeact:external-users:v1'
export const EXTERNAL_USER_PASSWORD = 'user123'

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase()
}

export function externalUserId(username: string): string {
  return `ext:${normalizeUsername(username)}`
}

export function loadExternalUsers(): ExternalUserAccount[] {
  const saved = readJson<unknown>(EXTERNAL_USERS_KEY, [])
  if (!Array.isArray(saved)) return []
  return saved.filter(
    (item): item is ExternalUserAccount =>
      Boolean(item && typeof item === 'object' && 'userId' in item && 'username' in item && 'name' in item),
  )
}

export function upsertExternalUser(rawUsername: string, homePlantId = 'external'): ExternalUserAccount | null {
  const username = normalizeUsername(rawUsername)
  if (!username || reservedAdminName(username)) return null
  const display = rawUsername.trim()
  const existing = loadExternalUsers()
  const match = existing.find(item => item.username === username || item.userId === externalUserId(username))
  if (match) return match
  const created: ExternalUserAccount = {
    userId: externalUserId(username),
    username,
    name: display,
    role: 'User',
    homePlantId,
  }
  writeJson(EXTERNAL_USERS_KEY, [...existing, created])
  return created
}

export function findExternalUser(username: string, password: string): ExternalUserAccount | null {
  if (password !== EXTERNAL_USER_PASSWORD) return null
  const clean = normalizeUsername(username)
  if (!clean) return null
  return loadExternalUsers().find(item => item.username === clean) ?? null
}
