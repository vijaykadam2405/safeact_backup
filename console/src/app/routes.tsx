import { lazy, Suspense } from 'react'
import { Link, Navigate, Outlet, Route, Routes, useLocation, useMatch, useParams } from 'react-router-dom'
import { Login } from '@/auth/Login'
import { RequireAccess, RequireSession } from '@/auth/RequireAccess'
import { useSession } from '@/auth/SessionProvider'
import { StatusBar } from '@/components/StatusBar'
import { ConsoleProvider } from '@/state/console'
import { FleetShell } from '@/layouts/FleetShell'
import { PlantShell } from '@/layouts/PlantShell'
import { FleetOverview } from '@/features/home/FleetOverview'
import { PlantOverview } from '@/features/plants/PlantOverview'
import { CommandDeck } from '@/features/command-deck/CommandDeck'
import { ModelDetail } from '@/features/command-deck/ModelDetail'
import { AddModel } from '@/features/command-deck/AddModel'
import { ControlRoom } from '@/features/control-room/ControlRoomShell'
import { CameraForm } from '@/features/control-room/CameraForm'
import { EvidenceLibrary } from '@/features/evidence/EvidenceLibrary'
import { ReviewQueue } from '@/features/discovery/ReviewQueue'
import { ModelRegistry } from '@/features/model-registry/ModelRegistry'
import { ModuleView } from '@/features/modules/ModuleView'
import { SharedAccess } from '@/features/administration/SharedAccess'

const AccessAnpr = lazy(() => import('@/features/anpr/AccessAnpr').then(module => ({ default: module.AccessAnpr })))
const PpeWorkspace = lazy(() => import('@/features/ppe/PpeWorkspace').then(module => ({ default: module.PpeWorkspace })))

function ScopedApplication() {
  const siteId = useMatch('/site/:siteId/*')?.params.siteId
  const { session } = useSession()
  const plantId = siteId ?? session!.homePlantId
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
  return <Navigate to={`/site/${session!.homePlantId}/${page}${location.search}`} replace />
}

function DiscoveryRoute() {
  const { siteId } = useParams()
  // The supplied proposal run is associated with the original Chakan fixture.
  return siteId === 'chakan' ? <ReviewQueue /> : <section className="access-message"><h1>No review run supplied</h1><p>This plant has no discovery proposal run yet. Existing Chakan review data remains available in its own workspace.</p></section>
}

export function AppRoutes() {
  return <Routes><Route path="/login" element={<Login />} /><Route element={<RequireSession><ScopedApplication /></RequireSession>}>
    <Route path="/" element={<FleetShell><FleetOverview /></FleetShell>} />
    <Route path="/site/:siteId" element={<PlantShell><PlantOverview /></PlantShell>} />
    <Route path="/site/:siteId/command" element={<PlantShell tail="Command deck" collapsibleInspector><RequireAccess permission="operations.manage"><CommandDeck /></RequireAccess></PlantShell>} />
    <Route path="/site/:siteId/command/models/:modelId" element={<PlantShell tail="Model" wide><RequireAccess permission="operations.manage"><ModelDetail /></RequireAccess></PlantShell>} />
    <Route path="/site/:siteId/command/new" element={<PlantShell tail="Add model" wide><RequireAccess permission="operations.manage"><AddModel /></RequireAccess></PlantShell>} />
    <Route path="/site/:siteId/live/camera/:cameraId" element={<PlantShell tail="Camera" wide><RequireAccess permission="operations.manage"><CameraForm /></RequireAccess></PlantShell>} />
    <Route path="/site/:siteId/live" element={<PlantShell tail="Control room" wide><RequireAccess permission="operations.manage"><ControlRoom /></RequireAccess></PlantShell>} />
    <Route path="/site/:siteId/evidence" element={<PlantShell tail="Evidence" wide><RequireAccess permission="evidence.view"><EvidenceLibrary /></RequireAccess></PlantShell>} />
    <Route path="/site/:siteId/review" element={<PlantShell tail="Discovery review" wide><RequireAccess permission="discovery.review"><DiscoveryRoute /></RequireAccess></PlantShell>} />
    <Route path="/site/:siteId/registry" element={<PlantShell tail="Model registry" wide><RequireAccess permission="registry.view"><ModelRegistry /></RequireAccess></PlantShell>} />
    <Route path="/site/:siteId/access" element={<PlantShell tail="Shared access" wide><RequireAccess permission="access.manage"><SharedAccess /></RequireAccess></PlantShell>} />
    <Route path="/site/:siteId/module/access/*" element={<PlantShell tail="Access & ANPR" wide><AnprRoute /></PlantShell>} />
    <Route path="/site/:siteId/module/ppe/*" element={<PlantShell tail="PPE & Personnel" wide><RequireAccess permission="operations.manage"><Suspense fallback={<p role="status">Loading PPE &amp; Personnel…</p>}><PpeWorkspace /></Suspense></RequireAccess></PlantShell>} />
    <Route path="/site/:siteId/module/:moduleId" element={<PlantShell tail="Module"><RequireAccess permission="operations.manage"><ModuleView /></RequireAccess></PlantShell>} />
    <Route path="/evidence" element={<LegacyRoute page="evidence" />} /><Route path="/review" element={<LegacyRoute page="review" />} /><Route path="/registry" element={<LegacyRoute page="registry" />} />
    <Route path="*" element={<FleetShell><h1>Page not found</h1><Link to="/">Return home</Link></FleetShell>} />
  </Route></Routes>
}
