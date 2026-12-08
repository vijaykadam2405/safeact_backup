import { realWorkspace, workspaceKey } from '@/auth/workspace'
import { notify as showNotice, type NoticeTone } from '@/lib/notifications'
import { createContext, useContext, useEffect, useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { readJson, writeJson } from '@/lib/storage'
import { useSession } from '@/auth/SessionProvider'
import { getRole, setRole as persistRole, getOperatorInfo, type Role, type OperatorInfo } from '../role'

export type { Role, OperatorInfo }

interface Activity { id: string; at: string; action: string; reference: string }
interface AnprState { version: 2; values: Record<string, unknown>; collections: Record<string, unknown[]>; activity: Activity[] }
interface AnprContext {
  state: AnprState
  update: Dispatch<SetStateAction<AnprState>>
  log: (action: string, reference: string) => void
  legacy: Record<string, unknown[]>
  pickFile: () => Promise<File | null>
  pickFiles: () => Promise<File[]>
  notify: (message: string, tone?: NoticeTone) => void
  role: Role
  setRole: (role: Role) => void
  toggleRole: () => void
  operator: OperatorInfo
  isSecurityPov: boolean
  isAdminPov: boolean
}

const Context = createContext<AnprContext | null>(null)

export function AnprProvider({ siteId, children }: { siteId: string; children: ReactNode }) {
  const { isAdmin, session } = useSession(), admin = isAdmin(siteId)
  const [role, setRoleState] = useState<Role>(() => getRole())
  const [state, setState] = useState<AnprState>(() => {
    const saved = readJson<Partial<AnprState>>(workspaceKey(`safeact:anpr:v2:${siteId}`), {})
    return { version: 2, values: saved.values ?? {}, collections: saved.collections ?? {}, activity: Array.isArray(saved.activity) ? saved.activity : [] }
  })
  const [legacy] = useState(() => readJson<Record<string, unknown[]>>(workspaceKey(`safeact:anpr:v1:${siteId}`), {}))
  const [error, setError] = useState('')
  const notify = (message: string, tone: NoticeTone = 'success') => showNotice(tone, message)
  const input = useRef<HTMLInputElement>(null)
  const multiInput = useRef<HTMLInputElement>(null)
  const pending = useRef<((file: File | null) => void) | null>(null)
  const pendingMany = useRef<((files: File[]) => void) | null>(null)

  const setRole = (newRole: Role) => {
    setRoleState(newRole)
    persistRole(newRole)
  }

  const toggleRole = () => {
    setRole(role === 'admin' ? 'security' : 'admin')
  }

  const operator = useMemo(() => {
    const info = getOperatorInfo(role)
    if (!realWorkspace) return info
    const name = session?.name ?? ''
    return { ...info, name, initials: name.slice(0, 1), gate: '' }
  }, [role, session?.name])
  const isSecurityPov = role === 'security'
  const isAdminPov = role === 'admin'

  useEffect(() => {
    const element = input.current
    const multi = multiInput.current
    const cancel = () => { pending.current?.(null); pending.current = null }
    const cancelMany = () => { pendingMany.current?.([]); pendingMany.current = null }
    element?.addEventListener('cancel', cancel)
    multi?.addEventListener('cancel', cancelMany)
    return () => {
      element?.removeEventListener('cancel', cancel)
      multi?.removeEventListener('cancel', cancelMany)
      cancel()
      cancelMany()
    }
  }, [])

  const pickFile = () => new Promise<File | null>(resolve => {
    if (!admin || !input.current) { resolve(null); return }
    pending.current?.(null)
    pending.current = resolve
    input.current.value = ''
    input.current.click()
  })

  const pickFiles = () => new Promise<File[]>(resolve => {
    if (!admin || !multiInput.current) { resolve([]); return }
    pendingMany.current?.([])
    pendingMany.current = resolve
    multiInput.current.value = ''
    multiInput.current.click()
  })

  useEffect(() => {
    if (admin) setError(writeJson(workspaceKey(`safeact:anpr:v2:${siteId}`), state) ? '' : 'Changes remain in this session because browser storage is unavailable.')
  }, [state, siteId, admin])

  const update: Dispatch<SetStateAction<AnprState>> = next => { if (admin) setState(next) }
  const log = (action: string, reference: string) => update(previous => ({ ...previous, activity: [{ id: crypto.randomUUID(), at: new Date().toISOString(), action, reference }, ...previous.activity] }))

  return (
    <Context.Provider value={{ state, update, log, legacy, pickFile, pickFiles, notify, role, setRole, toggleRole, operator, isSecurityPov, isAdminPov }}>
      <input
        ref={input}
        type="file"
        hidden
        accept=".pdf,.png,.jpg,.jpeg,.webp"
        onChange={event => {
          const file = event.target.files?.[0]
          const valid = file && file.size <= 20 * 1024 * 1024 && /\.(pdf|png|jpe?g|webp)$/i.test(file.name)
          if (file && !valid) notify('Choose a PDF or supported image up to 20 MB.', 'warning')
          pending.current?.(valid ? file : null); pending.current = null
          if (valid) { notify(`${file.name} attached locally. Document verification is not connected.`); log('Local document attached', file.name) }
        }}
      />
      <input
        ref={multiInput}
        type="file"
        multiple
        hidden
        accept=".pdf,.png,.jpg,.jpeg,.webp"
        onChange={event => {
          const selected = [...(event.target.files ?? [])]
          const validFiles = selected.filter(file => file.size <= 20 * 1024 * 1024 && /\.(pdf|png|jpe?g|webp)$/i.test(file.name))
          const skipped = selected.length - validFiles.length
          if (skipped) notify(`${skipped} file(s) skipped. Choose PDF, PNG, JPG or WebP files up to 20 MB.`, 'warning')
          pendingMany.current?.(validFiles); pendingMany.current = null
          if (validFiles.length > 0) {
            notify(`${validFiles.length} document${validFiles.length === 1 ? '' : 's'} attached locally.`)
            log('Bulk documents attached', `${validFiles.length} file(s)`)
          }
        }}
      />
      {error && <p role="alert" className="note warn">{error}</p>}
      {children}
    </Context.Provider>
  )
}

export function useAnpr() {
  const context = useContext(Context)
  if (!context) throw new Error('ANPR page must be inside AnprProvider')
  return context
}

export function useAnprRole() {
  const { role, setRole, toggleRole, operator, isSecurityPov, isAdminPov } = useAnpr()
  return { role, setRole, toggleRole, operator, isSecurityPov, isAdminPov }
}

export function useAnprField<T>(key: string, initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const { state, update } = useAnpr()
  const fallback = useRef<{ value: T }>()
  if (!fallback.current) fallback.current = { value: typeof initial === 'function' ? (initial as () => T)() : initial }
  const value = Object.hasOwn(state.values, key) ? state.values[key] as T : fallback.current.value
  const setValue: Dispatch<SetStateAction<T>> = next => update(previous => {
    const current = Object.hasOwn(previous.values, key) ? previous.values[key] as T : fallback.current!.value
    return { ...previous, values: { ...previous.values, [key]: typeof next === 'function' ? (next as (value: T) => T)(current) : next } }
  })
  return [value, setValue]
}

export function useAnprCollection<T>(key: string, initial: T[]): [T[], Dispatch<SetStateAction<T[]>>] {
  const { state, update } = useAnpr()
  const baseline = realWorkspace ? [] : initial
  const value = (state.collections[key] as T[] | undefined) ?? baseline
  const setValue: Dispatch<SetStateAction<T[]>> = next => update(previous => {
    const current = (previous.collections[key] as T[] | undefined) ?? baseline
    return { ...previous, collections: { ...previous.collections, [key]: typeof next === 'function' ? next(current) : next } }
  })
  return [value, setValue]
}
