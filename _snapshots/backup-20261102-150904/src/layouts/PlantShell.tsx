import { useRef, useState, type ReactNode } from 'react'
import { Menu } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { ModuleRail } from '@/components/ModuleRail'
import { Inspector } from '@/components/Inspector'
import { useSession } from '@/auth/SessionProvider'
import { AccessDenied } from '@/auth/RequireAccess'
import { useConsole } from '@/state/console'
import { RequestAccess } from '@/features/administration/RequestAccess'
import { Breadcrumbs } from './Breadcrumbs'

export function PlantShell({ children, tail, wide, collapsibleInspector = true }: { children: ReactNode; tail?: string; wide?: boolean; collapsibleInspector?: boolean }) {
  const [inspectorOpen, setInspectorOpen] = useState(false)
  const inspectorToggle = useRef<HTMLButtonElement>(null)
  const { siteId } = useParams()
  const { can, isAdmin, storageError } = useSession()
  const { plant, storageError: configurationError } = useConsole()
  if (!plant) return <main className="stage stage-wide"><h1>Plant not found</h1><Link to="/">Return home</Link></main>
  if (!siteId || !can(siteId, 'plant.view')) return <main className="stage stage-wide"><AccessDenied />{siteId && <RequestAccess siteId={siteId} />}</main>
  const admin = isAdmin(siteId)
  const canInspect = !wide && admin
  const showInspector = canInspect && (!collapsibleInspector || inspectorOpen)
  const closeInspector = () => { setInspectorOpen(false); inspectorToggle.current?.focus() }
  return <>
    <ModuleRail />
    <main className={showInspector ? 'stage' : 'stage stage-norail'}>
      <div className="plant-toolbar">
        <Breadcrumbs siteId={siteId} tail={tail} />
        {canInspect && collapsibleInspector && <button ref={inspectorToggle} type="button" className="inspector-toggle" aria-expanded={inspectorOpen} aria-controls="plant-information" onClick={() => setInspectorOpen(open => !open)}><Menu size={18} aria-hidden="true" />Plant information</button>}
      </div>
      {!admin && <div className="scope-banner">{plant.city} · User · Read-only<span>Shared insights</span></div>}
      {(storageError || configurationError) && <p role="alert" className="note warn">{storageError || configurationError}</p>}
      {children}
    </main>
    {showInspector && <Inspector id={collapsibleInspector ? 'plant-information' : undefined} onClose={collapsibleInspector ? closeInspector : undefined} />}
  </>
}
