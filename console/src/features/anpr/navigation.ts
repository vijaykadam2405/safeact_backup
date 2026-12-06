import { useCallback } from 'react'
import { useLocation, useNavigate as useAppNavigate, useParams, type NavigateOptions } from 'react-router-dom'
export { useParams } from 'react-router-dom'

const ROUTE_ALIASES: Record<string, string> = {
  '/dashboard': 'dashboard',
  '/gate/entry/capture': 'inbound/capture',
  '/gate/entry/verify': 'inbound/verify',
  '/gate/entry/material': 'inbound/material',
  '/gate/entry/review': 'inbound/review',
  '/gate/exit/match': 'outbound/capture',
  '/gate/exit/driver': 'outbound/documents',
  '/gate/exit/weight': 'outbound/weight',
  '/gate/exit/review': 'outbound/match',
  '/gate/exit/success': 'outbound/review',
  '/vehicles/add': 'vehicles/new',
  '/drivers/add': 'drivers/new',
}

export function anprPath(siteId: string, target: string): string {
  if (target.startsWith('/site/') || target === '/login') return target
  const path = ROUTE_ALIASES[target] ?? target.replace(/^\/+/, '')
  return `/site/${encodeURIComponent(siteId)}/module/access/${path}`
}

// Reuses SafeAct's router. Supplied page navigation remains within this module
// and carries the selected plant through every entry, exit and directory step.
export function useNavigate() {
  const navigate = useAppNavigate(), { siteId = '' } = useParams()
  const { state } = useLocation()
  return useCallback((target: string | number, options?: NavigateOptions) => {
    if (typeof target === 'number') navigate(target)
    else navigate(anprPath(siteId, target), { state, ...options })
  }, [navigate, siteId, state])
}
