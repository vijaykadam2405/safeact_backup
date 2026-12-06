import { type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ModuleRail } from '@/components/ModuleRail'
import { useSession } from '@/auth/SessionProvider'
import { AccessDenied } from '@/auth/RequireAccess'
import { useConsole } from '@/state/console'
import { RequestAccess } from '@/features/administration/RequestAccess'

export function PlantShell({ children }: {
  children: ReactNode
  tail?: string
  wide?: boolean
}) {
  const { siteId } = useParams()
  const { can, isAdmin, storageError } = useSession()
  const { plant, storageError: configurationError } = useConsole()
  if (!plant) return <main className="stage stage-wide"><h1>Plant not found</h1><Link to="/">Return home</Link></main>
  if (!siteId || !can(siteId, 'plant.view')) return <main className="stage stage-wide"><AccessDenied />{siteId && <RequestAccess siteId={siteId} />}</main>
  const admin = isAdmin(siteId)
  return <>
    <ModuleRail />
    <main className="stage stage-norail">
      {!admin && <div className="scope-banner">{plant.city} · User · Read-only<span>Plant Overview only</span></div>}
      {(storageError || configurationError) && <p role="alert" className="note warn">{storageError || configurationError}</p>}
      {children}
    </main>
  </>
}
