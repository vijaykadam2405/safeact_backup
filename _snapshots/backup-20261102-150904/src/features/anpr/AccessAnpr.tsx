import { lazy, Suspense, type ReactNode } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useSession } from '@/auth/SessionProvider'
import { RequireAccess } from '@/auth/RequireAccess'
import { Panel } from '@/components/primitives'
import { ModuleView } from '@/features/modules/ModuleView'
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Capture = lazy(() => import('./pages/gate/entry/Capture'))
const IdentifyVerify = lazy(() => import('./pages/gate/entry/IdentifyVerify'))
const MaterialWeight = lazy(() => import('./pages/gate/entry/MaterialWeight'))
const ReviewConfirm = lazy(() => import('./pages/gate/entry/ReviewConfirm'))
const MatchTransaction = lazy(() => import('./pages/gate/exit/MatchTransaction'))
const ExitDriver = lazy(() => import('./pages/gate/exit/ExitDriver'))
const WeightComparison = lazy(() => import('./pages/gate/exit/WeightComparison'))
const ExitReview = lazy(() => import('./pages/gate/exit/ExitReview'))
const ExitSuccess = lazy(() => import('./pages/gate/exit/ExitSuccess'))
const VehiclesList = lazy(() => import('./pages/vehicles/VehiclesList'))
const VehicleDetails = lazy(() => import('./pages/vehicles/VehicleDetails'))
const AddVehicle = lazy(() => import('./pages/vehicles/AddVehicle'))
const DriversList = lazy(() => import('./pages/drivers/DriversList'))
const DriverDetails = lazy(() => import('./pages/drivers/DriverDetails'))
const AddDriver = lazy(() => import('./pages/drivers/AddDriver'))
const Security = lazy(() => import('./pages/Security'))
const Reports = lazy(() => import('./pages/Reports'))
const AuditLogs = lazy(() => import('./pages/AuditLogs'))
const Users = lazy(() => import('./pages/Users'))
const TransactionDetail = lazy(() => import('./pages/TransactionDetail'))
const GateCameras = lazy(() => import('./pages/GateCameras'))
import { AnprProvider } from './state/AnprProvider'
import { SavedRecords } from './components/SavedRecords'
import '@/styles/anpr-native.css'

const NAV = [
  ['dashboard', 'Overview', 'anpr.analytics.view'],
  ['inbound/capture', 'Inbound', 'operations.manage'],
  ['outbound/capture', 'Outbound', 'operations.manage'],
  ['cameras', 'Gate cameras', 'operations.manage'],
  ['vehicles', 'Vehicles', 'operations.manage'],
  ['drivers', 'Drivers', 'operations.manage'],
  ['security', 'Security', 'operations.manage'],
  ['reports', 'Reports', 'reports.view'],
  ['audit', 'Activity', 'operations.manage'],
  ['users', 'Users', 'operations.manage'],
  ['settings', 'Configuration', 'operations.manage'],
] as const

function Configuration({ siteId }: { siteId: string }) {
  return <><Panel title="ANPR integrations" hint="frontend demonstration"><p className="anpr-description">Camera recognition, document verification and weighbridge readings use the supplied demo data. Local edits remain in this browser.</p><div className="workspace-links"><Link className="btn ghost" to={`/site/${siteId}/access`}>Manage shared access</Link><Link className="btn ghost" to={`/site/${siteId}/registry`}>Model registry</Link></div></Panel><ModuleView moduleId="access" /></>
}

export function AccessAnpr({ siteId }: { siteId: string }) {
  const { can, isAdmin } = useSession(), location = useLocation()
  const base = `/site/${siteId}/module/access`
  const path = location.pathname.slice(base.length).replace(/^\/+|\/+$/g, '') || 'dashboard'
  const admin = isAdmin(siteId)
  const operational = (page: ReactNode) => <RequireAccess permission="operations.manage">{page}</RequireAccess>
  return <AnprProvider key={siteId} siteId={siteId}><section className="anpr-module" aria-label="Access & ANPR workspace">
    <div className="shead anpr-module-heading"><div className="ttl"><h1>Access & ANPR</h1><p>Vehicle access, gate operations, verification and material movement.</p></div><span className="tag">Demo data</span></div>
    <nav className="anpr-tabs" aria-label="ANPR sections">{NAV.filter(([, , permission]) => can(siteId, permission)).map(([target, label]) => <NavLink key={target} to={`${base}/${target}`} className={() => `anpr-tab ${path === target || target === 'dashboard' && path === 'dashboard' || target !== 'dashboard' && path.startsWith(target.split('/')[0]) ? 'active' : ''}`}>{label}</NavLink>)}</nav>
    <Suspense fallback={<p className="note" role="status">Loading ANPR page…</p>}><Routes>
      <Route index element={<Navigate to="dashboard" replace />} />
      <Route path="dashboard" element={<RequireAccess permission="anpr.analytics.view"><Dashboard shared={!admin} /></RequireAccess>} />
      <Route path="inbound/capture" element={operational(<Capture />)} />
      <Route path="inbound/captured" element={operational(<Capture captured />)} />
      <Route path="inbound/verify" element={operational(<IdentifyVerify />)} />
      <Route path="inbound/material" element={operational(<MaterialWeight />)} />
      <Route path="inbound/review" element={operational(<ReviewConfirm />)} />
      <Route path="outbound/capture" element={operational(<MatchTransaction />)} />
      <Route path="outbound/captured" element={operational(<MatchTransaction captured />)} />
      <Route path="outbound/documents" element={operational(<ExitDriver />)} />
      <Route path="outbound/weight" element={operational(<WeightComparison />)} />
      <Route path="outbound/match" element={operational(<ExitReview />)} />
      <Route path="outbound/review" element={operational(<ExitSuccess />)} />
      <Route path="outbound/success" element={operational(<ExitSuccess />)} />
      <Route path="cameras" element={operational(<GateCameras />)} />
      <Route path="vehicles" element={operational(<VehiclesList />)} />
      <Route path="vehicles/new" element={operational(<AddVehicle />)} />
      <Route path="vehicles/detail/:id?" element={operational(<VehicleDetails />)} />
      <Route path="vehicles/:id" element={operational(<VehicleDetails />)} />
      <Route path="drivers" element={operational(<DriversList />)} />
      <Route path="drivers/new" element={operational(<AddDriver />)} />
      <Route path="drivers/detail/:id?" element={operational(<DriverDetails />)} />
      <Route path="drivers/:id" element={operational(<DriverDetails />)} />
      <Route path="security" element={operational(<Security />)} />
      <Route path="reports/*" element={<RequireAccess permission="reports.view"><Reports /></RequireAccess>} />
      <Route path="audit" element={operational(<AuditLogs />)} />
      <Route path="users" element={operational(<Users />)} />
      <Route path="transaction/:id?" element={operational(<TransactionDetail />)} />
      <Route path="settings" element={operational(<Configuration siteId={siteId} />)} />
      <Route path="*" element={<div className="access-message"><h2>ANPR page not found</h2><Link to={`${base}/dashboard`}>Return to overview</Link></div>} />
    </Routes></Suspense>
    {admin && <SavedRecords page={path} />}
  </section></AnprProvider>
}
