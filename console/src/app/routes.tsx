import { usePlants } from '@/hooks/data'
import { realWorkspace } from '@/auth/workspace'
import { lazy, Suspense, useEffect, useRef } from 'react'
import { Link, Navigate, Outlet, Route, Routes, useLocation, useMatch, useNavigationType, useParams } from 'react-router-dom'
import { Login } from '@/auth/Login'
import { RequireAccess, RequireSession } from '@/auth/RequireAccess'
import { useSession } from '@/auth/SessionProvider'
import { StatusBar } from '@/components/StatusBar'
import { ConsoleProvider } from '@/state/console'
import { FleetShell } from '@/layouts/FleetShell'
import { PlantShell } from '@/layouts/PlantShell'
import { FleetOverview } from '@/features/home/FleetOverview'
import { PlantOverview } from '@/features/plants/PlantOverview'
import { ModelDetail } from '@/features/model-registry/ModelDetail'
import { AddModel } from '@/features/model-registry/AddModel'
import { ControlRoom } from '@/features/control-room/ControlRoomShell'
import { CameraForm } from '@/features/control-room/CameraForm'
import { EvidenceLibrary } from '@/features/evidence/EvidenceLibrary'
import { ReviewQueue } from '@/features/discovery/ReviewQueue'
import { ModelRegistry } from '@/features/model-registry/ModelRegistry'
import { OperationsWorkspace } from '@/features/modules/OperationsWorkspace'
import { isOperationsModule } from '@/features/modules/workspaceSections'
import { moduleById } from '@/registry'
import { SharedAccess } from '@/features/administration/SharedAccess'
import { SystemMapPage } from '@/features/home/SystemMapPage'

const AccessAnpr = lazy(() => import('@/features/anpr/AccessAnpr').then(module => ({ default: module.AccessAnpr })))
const PpeWorkspace = lazy(() => import('@/features/ppe/PpeWorkspace').then(module => ({ default: module.PpeWorkspace })))
const VehiclesWorkspace = lazy(() => import('@/features/vehicles/VehiclesWorkspace').then(module => ({ default: module.VehiclesWorkspace })))
const DefectsWorkspace = lazy(() => import('@/features/defects/DefectsWorkspace').then(module => ({ default: module.DefectsWorkspace })))
const InstrumentsWorkspace = lazy(() => import('@/features/instruments/InstrumentsWorkspace').then(module => ({ default: module.InstrumentsWorkspace })))
const MetrologyWorkspace = lazy(() => import('@/features/metrology/MetrologyWorkspace').then(module => ({ default: module.MetrologyWorkspace })))

function ScopedApplication() {
  const siteId = useMatch('/site/:siteId/*')?.params.siteId
  const { pathname } = useLocation()
  const navigation = useNavigationType()
  const previousPath = useRef(pathname)
  const { session } = useSession()
  const directory = usePlants()
  const plantId = siteId ?? session!.homePlantId
  useEffect(() => {
    if (previousPath.current === pathname) return
    previousPath.current = pathname
    const main = document.querySelector<HTMLElement>('.app > main')
    if (!main) return
    main.setAttribute('tabindex', '-1')
    main.focus({ preventScroll: true })
    if (navigation !== 'POP') window.scrollTo({ top: 0, behavior: 'instant' })
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const animation = main.animate([{ opacity: .76 }, { opacity: 1 }], { duration: 170, easing: 'ease-out' })
      return () => animation.cancel()
    }
  }, [pathname, navigation])
  if (realWorkspace && siteId && !directory.some(plant => plant.id === siteId)) {
    return <div className="app"><StatusBar /><main className="stage stage-wide"><h1>Plant not found</h1><Link to="/">Return home</Link></main></div>
  }
  return <ConsoleProvider key={`${session!.userId}:${plantId}`} siteId={plantId}><div className="app"><StatusBar /><Outlet /></div></ConsoleProvider>
}

function AnprRoute() {
  const { siteId } = useParams()
  const location = useLocation()
  if (location.pathname.endsWith('/login')) return <Navigate to={`/site/${siteId}/module/access/dashboard`} replace />
  const page = location.pathname.slice(`/site/${siteId}/module/access`.length).replace(/^\/+/, '')
  const permission = !page || page === 'dashboard' ? 'anpr.analytics.view' : page === 'reports' || page.startsWith('reports/') ? 'reports.view' : 'operations.manage'
  return <RequireAccess permission={permission}><Suspense fallback={<main className="access-message" role="status">Loading Access & ANPR…</main>}><AccessAnpr key={siteId} siteId={siteId!} /></Suspense></RequireAccess>
}

function LegacyRoute({ page }: { page: string }) {
  const { session } = useSession(), location = useLocation()
  return <Navigate to={session?.homePlantId ? `/site/${session.homePlantId}/${page}${location.search}` : '/'} replace />
}

function DiscoveryRoute() {
  const { siteId } = useParams()
  // The supplied proposal run is associated with the original Chakan fixture.
  if (!realWorkspace && siteId === 'chakan') return <ReviewQueue />
  return <section className="review">
    <header className="rv-head workspace-heading"><h1>Discovery review</h1><span>0 proposals</span></header>
    <div className="rv-body">
      <section className="rv-stage" aria-label="Frame preview"><span>—</span></section>
      <section className="panel"><h2>Proposal queue</h2>
        <table><thead><tr><th>Frame</th><th>Detection</th><th>Verdict</th></tr></thead><tbody /></table>
      </section>
    </div>
  </section>
}

function OperationsRoute() {
  const { moduleId = '', siteId } = useParams()
  if (!isOperationsModule(moduleId)) return <PlantShell tail="Module"><h1>Module not found</h1><Link to={`/site/${siteId}`}>Return to Plant overview</Link></PlantShell>
  return <PlantShell tail={moduleById(moduleId)?.name}><RequireAccess permission="operations.manage"><OperationsWorkspace key={`${siteId}:${moduleId}`} moduleId={moduleId} /></RequireAccess></PlantShell>
}

export function AppRoutes() {
  return <Routes><Route path="/login" element={<Login />} /><Route element={<RequireSession><ScopedApplication /></RequireSession>}>
    <Route path="/" element={<FleetShell><FleetOverview /></FleetShell>} />
    <Route path="/system-map" element={<FleetShell><SystemMapPage /></FleetShell>} />
    <Route path="/site/:siteId" element={<PlantShell><PlantOverview /></PlantShell>} />
    <Route path="/site/:siteId/registry/models/:modelId" element={<PlantShell tail="Model" wide><RequireAccess permission="operations.manage"><ModelDetail /></RequireAccess></PlantShell>} />
    <Route path="/site/:siteId/registry/new" element={<PlantShell tail="Add model" wide><RequireAccess permission="operations.manage"><AddModel /></RequireAccess></PlantShell>} />
    <Route path="/site/:siteId/live/camera/:cameraId" element={<PlantShell tail="Camera"><RequireAccess permission="operations.manage"><CameraForm /></RequireAccess></PlantShell>} />
    <Route path="/site/:siteId/live" element={<PlantShell tail="Control room"><RequireAccess permission="operations.manage"><ControlRoom /></RequireAccess></PlantShell>} />
    <Route path="/site/:siteId/evidence" element={<PlantShell tail="Evidence" wide><RequireAccess permission="evidence.view"><EvidenceLibrary /></RequireAccess></PlantShell>} />
    <Route path="/site/:siteId/review" element={<PlantShell tail="Discovery review" wide><RequireAccess permission="discovery.review"><DiscoveryRoute /></RequireAccess></PlantShell>} />
    <Route path="/site/:siteId/registry" element={<PlantShell tail="Model registry" wide><RequireAccess permission="registry.view"><ModelRegistry /></RequireAccess></PlantShell>} />
    <Route path="/site/:siteId/access" element={<PlantShell tail="Shared and User Management" wide><RequireAccess permission="access.manage"><SharedAccess /></RequireAccess></PlantShell>} />
    <Route path="/site/:siteId/module/access/*" element={<PlantShell tail="Access & ANPR" wide><AnprRoute /></PlantShell>} />
    <Route path="/site/:siteId/module/ppe/*" element={<PlantShell tail="PPE & Personnel" wide><RequireAccess permission="operations.manage"><Suspense fallback={<p role="status">Loading PPE &amp; Personnel…</p>}><PpeWorkspace /></Suspense></RequireAccess></PlantShell>} />
    <Route path="/site/:siteId/module/vehicles/*" element={<PlantShell tail="Industrial Vehicles" wide><RequireAccess permission="operations.manage"><Suspense fallback={<p role="status">Loading Industrial Vehicles…</p>}><VehiclesWorkspace /></Suspense></RequireAccess></PlantShell>} />
    <Route path="/site/:siteId/module/defects/*" element={<PlantShell tail="Surface & Weld Defects" wide><RequireAccess permission="operations.manage"><Suspense fallback={<p role="status">Loading Surface &amp; Weld Defects…</p>}><DefectsWorkspace /></Suspense></RequireAccess></PlantShell>} />
    <Route path="/site/:siteId/module/instruments/*" element={<PlantShell tail="Instrument Reading" wide><RequireAccess permission="operations.manage"><Suspense fallback={<p role="status">Loading Instrument Reading…</p>}><InstrumentsWorkspace /></Suspense></RequireAccess></PlantShell>} />
    <Route path="/site/:siteId/module/metrology/*" element={<PlantShell tail="Metrology" wide><RequireAccess permission="operations.manage"><Suspense fallback={<p role="status">Loading Metrology…</p>}><MetrologyWorkspace /></Suspense></RequireAccess></PlantShell>} />
    <Route path="/site/:siteId/module/:moduleId/*" element={<OperationsRoute />} />
    <Route path="/evidence" element={<LegacyRoute page="evidence" />} /><Route path="/review" element={<LegacyRoute page="review" />} /><Route path="/registry" element={<LegacyRoute page="registry" />} />
    <Route path="*" element={<FleetShell><h1>Page not found</h1><Link to="/">Return home</Link></FleetShell>} />
  </Route></Routes>
}
