import { realWorkspace } from '@/auth/workspace'
import { OperationalGate } from './components/OperationalGate'
import { lazy, Suspense, type ReactNode } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useSession } from '@/auth/SessionProvider'
import { anprTabs } from './navigationTabs'
import { RequireAccess } from '@/auth/RequireAccess'
import { InfoTooltip } from '@/components/InfoTooltip'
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
const Transactions = lazy(() => import('./pages/Transactions'))
const TransactionDetail = lazy(() => import('./pages/TransactionDetail'))
const GateCameras = lazy(() => import('./pages/GateCameras'))
const Login = lazy(() => import('./pages/Login'))
import { AnprProvider } from './state/AnprProvider'
import '@/styles/anpr-native.css'

function SubModels() {
  return <ModuleView moduleId="access" showAssignedCameras={false} showBuiltInModels={false} />
}

function AccessAnprContent({ siteId }: { siteId: string }) {
  const { can, isAdmin } = useSession(), location = useLocation()
  const base = `/site/${siteId}/module/access`
  const path = location.pathname.slice(base.length).replace(/^\/+|\/+$/g, '') || 'dashboard'
  const admin = isAdmin(siteId)

  const operational = (page: ReactNode) => <RequireAccess permission="operations.manage">{page}</RequireAccess>
  const visibleNav = anprTabs.filter(item => can(siteId, item.permission))

  return (
    <section className="anpr-module" aria-label="Access & ANPR workspace">
      {/* Header */}
      <div className="shead anpr-module-heading">
        <div className="ttl title-with-info">
          <h1>Access & ANPR</h1>
          <InfoTooltip title="Access & ANPR" description="Vehicle access, gate operations, verification and material movement." />
        </div>
      </div>

      {/* Tabs */}
      <nav className="anpr-tabs" aria-label="ANPR sections">
        {visibleNav.map(item => (
          <NavLink
            key={item.target}
            to={`${base}/${item.target}`}
            className={() => `anpr-tab ${
              path === item.target ||
              (item.target === 'dashboard' && path === 'dashboard') ||
              (item.target === 'transactions' && (path === 'transactions' || path.startsWith('transaction/'))) ||
              (item.target !== 'dashboard' && item.target !== 'transactions' && path.startsWith(item.target.split('/')[0]))
                ? 'active'
                : ''
            }`}
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      {/* Routes */}
      <Suspense fallback={<p className="note" role="status">Loading ANPR page…</p>}>
        <Routes>
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="login" element={<Login />} />
          <Route
            path="dashboard"
            element={
              <RequireAccess permission="anpr.analytics.view">
                <Dashboard shared={!admin} />
              </RequireAccess>
            }
          />
          <Route path="inbound/capture" element={operational(realWorkspace ? <OperationalGate /> : <Capture />)} />
          <Route path="inbound/captured" element={operational(realWorkspace ? <OperationalGate /> : <Capture captured />)} />
          <Route path="inbound/verify" element={operational(realWorkspace ? <OperationalGate /> : <IdentifyVerify />)} />
          <Route path="inbound/material" element={operational(realWorkspace ? <OperationalGate /> : <MaterialWeight />)} />
          <Route path="inbound/review" element={operational(realWorkspace ? <OperationalGate /> : <ReviewConfirm />)} />
          <Route path="outbound/capture" element={operational(realWorkspace ? <OperationalGate /> : <MatchTransaction />)} />
          <Route path="outbound/captured" element={operational(realWorkspace ? <OperationalGate /> : <MatchTransaction captured />)} />
          <Route path="outbound/documents" element={operational(realWorkspace ? <OperationalGate /> : <ExitDriver />)} />
          <Route path="outbound/weight" element={operational(realWorkspace ? <OperationalGate /> : <WeightComparison />)} />
          <Route path="outbound/match" element={operational(realWorkspace ? <OperationalGate /> : <ExitReview />)} />
          <Route path="outbound/review" element={operational(realWorkspace ? <OperationalGate /> : <ExitSuccess />)} />
          <Route path="outbound/success" element={operational(realWorkspace ? <OperationalGate /> : <ExitSuccess />)} />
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
          <Route
            path="reports/*"
            element={
              <RequireAccess permission="reports.view">
                <Reports />
              </RequireAccess>
            }
          />
          <Route path="audit" element={operational(<AuditLogs />)} />
          <Route path="users" element={operational(<Users />)} />
          <Route path="transactions" element={operational(<Transactions />)} />
          <Route path="transaction/:id?" element={operational(<TransactionDetail />)} />
          <Route path="sub-models" element={operational(<SubModels />)} />
          <Route path="settings" element={operational(<SubModels />)} />
          <Route
            path="*"
            element={
              <div className="access-message">
                <h2>ANPR page not found</h2>
                <Link to={`${base}/dashboard`}>Return to overview</Link>
              </div>
            }
          />
        </Routes>
      </Suspense>
    </section>
  )
}

export function AccessAnpr({ siteId }: { siteId: string }) {
  return (
    <AnprProvider key={siteId} siteId={siteId}>
      <AccessAnprContent siteId={siteId} />
    </AnprProvider>
  )
}
