import type { ReactNode } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import { useSession } from './SessionProvider'
import type { Permission } from './types'

export function RequireSession({ children }: { children: ReactNode }) {
  const { session, restoring } = useSession()
  const location = useLocation()
  if (restoring) return <main className="access-message" role="status">Restoring session…</main>
  return session ? children : <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
}

export function AccessDenied() {
  return <section className="access-message" role="alert"><h1>Access not granted</h1><p>This plant’s admin has not granted your account access to this page.</p><Link className="btn" to="/">Return home</Link></section>
}

export function RequireAccess({ permission, children }: { permission: Permission; children: ReactNode }) {
  const { siteId } = useParams()
  const { can } = useSession()
  return siteId && can(siteId, permission) ? children : <AccessDenied />
}
