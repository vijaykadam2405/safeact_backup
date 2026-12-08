import { readJson, writeJson } from '@/lib/storage'

const key = 'safeact:real:local-credential:v1'
interface Verifier { salt: string; digest: string }

export function needsLocalPassword() {
  try { return localStorage.getItem(key) === null } catch { return false }
}

async function digest(password: string, salt: string) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-256', iterations: 600000,
    salt: Uint8Array.from(atob(salt), c => c.charCodeAt(0)),
  }, material, 256)
  return btoa(String.fromCharCode(...new Uint8Array(bits)))
}

// Only used in browser-local mode. Server accounts always authenticate via the API.
export async function authenticateLocalAdmin(password: string, enroll: boolean) {
  if (!crypto.subtle) throw new Error('Open SafeAct on localhost or HTTPS to sign in to the operational workspace.')
  const verify = async () => {
    if (needsLocalPassword()) {
      if (!enroll || password.length < 12) return false
      const salt = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))))
      const record = { salt, digest: await digest(password, salt) }
      if (!writeJson(key, record)) throw new Error('Browser storage is unavailable. The password could not be saved.')
      return true
    }
    const saved = readJson<Verifier | null>(key, null)
    return Boolean(saved && await digest(password, saved.salt) === saved.digest)
  }
  return navigator.locks ? navigator.locks.request(key, verify) : verify()
}
