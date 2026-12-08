import { API_BASE_URL, DEMO_ONLY } from '@/config/env'

export const DEMO_ADMIN_EMAIL = 'admindemo@actin.co.in'
export const REAL_ADMIN_EMAIL = 'admin@actin.co.in'
export type Workspace = 'demo' | 'real'
const modeKey = 'safeact:workspace'

// Bind adapters and caches to the document. Switching accounts reloads the
// document so even pending requests and unsaved React state stay in their workspace.
function currentWorkspace(): Workspace | null {
  try {
    if (typeof window === 'undefined') return null
    const mode = window.sessionStorage?.getItem(modeKey) ?? window.localStorage?.getItem(modeKey)
    if (mode !== 'demo' && mode !== 'real') return null
    window.sessionStorage.setItem(modeKey, mode)
    return mode
  } catch {
    return null
  }
}
export const workspace = DEMO_ONLY ? 'demo' : currentWorkspace()
export const realWorkspace = workspace === 'real' || Boolean(API_BASE_URL && workspace !== 'demo')
export function reservedAdminName(username: string) {
  return username === 'admin' || username === DEMO_ADMIN_EMAIL || username === REAL_ADMIN_EMAIL
}

export function selectWorkspace(next: Workspace) {
  window.sessionStorage.setItem(modeKey, next)
  window.localStorage.setItem(modeKey, next)
}
export function workspaceKey(key: string, mode = realWorkspace ? 'real' : workspace) {
  return mode === 'real' ? key.replace(/^safeact:/, 'safeact:real:') : key
}
