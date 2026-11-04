import { lazy, Suspense, type ReactNode } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useSession } from '@/auth/SessionProvider'
import type { Permission } from '@/auth/types'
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
const Login = lazy(() => import('./pages/Login'))
const DesignGallery = lazy(() => import('./pages/DesignGallery'))
import { AnprProvider, useAnprRole } from './state/AnprProvider'
import { SavedRecords } from './components/SavedRecords'
import '@/styles/anpr-native.css'

interface NavItem {
  target: string
  label: string
  permission: Permission
  adminOnly: boolean
}

const ALL_NAV: readonly NavItem[] = [
  { target: 'dashboard', label: 'Overview', permission: 'anpr.analytics.view', adminOnly: true },
  { target: 'inbound/capture', label: 'Inbound', permission: 'operations.manage', adminOnly: false },
  { target: 'outbound/capture', label: 'Outbound', permission: 'operations.manage', adminOnly: false },
  { target: 'cameras', label: 'Gate cameras', permission: 'operations.manage', adminOnly: false },
  { target: 'vehicles', label: 'Vehicles', permission: 'operations.manage', adminOnly: true },
  { target: 'drivers', label: 'Drivers', permission: 'operations.manage', adminOnly: true },
  { target: 'security', label: 'Security', permission: 'operations.manage', adminOnly: true },
  { target: 'reports', label: 'Reports', permission: 'reports.view', adminOnly: true },
  { target: 'audit', label: 'Activity', permission: 'operations.manage', adminOnly: true },
  { target: 'users', label: 'Users', permission: 'operations.manage', adminOnly: true },
  { target: 'settings', label: 'Configuration', permission: 'operations.manage', adminOnly: true },
  { target: 'design', label: 'Design Specs (56)', permission: 'operations.manage', adminOnly: true },
]

function Configuration({ siteId }: { siteId: string }) {
  return (
    <>
      <Panel title="ANPR integrations" hint="frontend demonstration">
        <p className="anpr-description">
          Camera recognition, document verification and weighbridge readings use the supplied demo data. Local edits remain in this browser.
        </p>
        <div className="workspace-links">
          <Link className="btn ghost" to={`/site/${siteId}/access`}>Manage shared access</Link>
          <Link className="btn ghost" to={`/site/${siteId}/registry`}>Model registry</Link>
        </div>
      </Panel>
      <ModuleView moduleId="access" />
    </>
  )
}

function AdminGuard({ title, onSwitchAdmin, base }: { title: string; onSwitchAdmin: () => void; base: string }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-8 text-center max-w-lg mx-auto my-12 shadow-sm">
      <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-amber-50 text-amber-600 mb-3 border border-amber-200 font-bold text-lg">
        !
      </div>
      <h3 className="text-base font-bold text-slate-900 mb-1">{title} — Restricted Area</h3>
      <p className="text-xs text-slate-500 mb-4">
        This view is restricted to plant administrators. You are viewing SafeAct under the <strong>Security Guard POV</strong> (Gate-04 North Entry).
      </p>
      <div className="flex items-center justify-center gap-2">
        <button
          onClick={onSwitchAdmin}
          className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs"
        >
          Switch to Admin POV
        </button>
        <Link
          to={`${base}/cameras`}
          className="px-3.5 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold"
        >
          Return to Live Cameras
        </Link>
      </div>
    </div>
  )
}

function AccessAnprContent({ siteId }: { siteId: string }) {
  const { can, isAdmin } = useSession(), location = useLocation()
  const { role, setRole, operator, isSecurityPov } = useAnprRole()
  const base = `/site/${siteId}/module/access`
  const path = location.pathname.slice(base.length).replace(/^\/+|\/+$/g, '') || 'dashboard'
  const admin = isAdmin(siteId)

  const operational = (page: ReactNode) => <RequireAccess permission="operations.manage">{page}</RequireAccess>
  const adminRestricted = (page: ReactNode, title: string) => {
    if (isSecurityPov) {
      return <AdminGuard title={title} onSwitchAdmin={() => setRole('admin')} base={base} />
    }
    return operational(page)
  }

  // Filter navigation tabs depending on active perspective
  const visibleNav = ALL_NAV.filter(item => {
    if (isSecurityPov && item.adminOnly) return false
    return can(siteId, item.permission)
  })

  return (
    <section className="anpr-module" aria-label="Access & ANPR workspace">
      {/* Header */}
      <div className="shead anpr-module-heading">
        <div className="ttl">
          <h1>Access & ANPR</h1>
          <p>Vehicle access, gate operations, verification and material movement.</p>
        </div>
        <span className="tag">Demo data</span>
      </div>

      {/* Role / Perspective Switcher */}
      <div className="anpr-pov-bar flex items-center justify-between flex-wrap gap-3 bg-white border border-slate-200 rounded-xl px-4 py-2.5 mb-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => setRole('admin')}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition ${
                role === 'admin'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Admin POV
            </button>
            <button
              type="button"
              onClick={() => setRole('security')}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition ${
                role === 'security'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Security Guard POV
            </button>
          </div>
          <span className="text-slate-300">|</span>
          <div className="flex items-center gap-2">
            <div className={`w-7 h-7 rounded-full ${operator.avatarBg} text-white text-xs font-bold flex items-center justify-center flex-shrink-0`}>
              {operator.initials}
            </div>
            <div className="anpr-operator leading-tight">
              <span className="text-xs font-semibold text-slate-800">{operator.name}</span>
              <span className="text-[10px] text-slate-400 ml-1.5">
                <span className={`font-bold ${role === 'admin' ? 'text-blue-600' : 'text-slate-600'}`}>{operator.badge}</span> · {operator.gate}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
            </span>
            <span className="text-[11px] font-mono font-semibold text-slate-600">SYS ONLINE</span>
          </div>
          <Link
            to={`${base}/login`}
            className="text-xs font-medium text-slate-500 hover:text-blue-600 transition"
          >
            Sign In / Switch Operator
          </Link>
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
              (item.target !== 'dashboard' && path.startsWith(item.target.split('/')[0]))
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
          <Route index element={<Navigate to={isSecurityPov ? 'cameras' : 'dashboard'} replace />} />
          <Route path="login" element={<Login />} />
          <Route
            path="dashboard"
            element={
              <RequireAccess permission="anpr.analytics.view">
                {isSecurityPov ? (
                  <AdminGuard title="Analytics Overview" onSwitchAdmin={() => setRole('admin')} base={base} />
                ) : (
                  <Dashboard shared={!admin} />
                )}
              </RequireAccess>
            }
          />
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
          <Route path="vehicles" element={adminRestricted(<VehiclesList />, 'Vehicle Registry')} />
          <Route path="vehicles/new" element={adminRestricted(<AddVehicle />, 'Add Vehicle')} />
          <Route path="vehicles/detail/:id?" element={adminRestricted(<VehicleDetails />, 'Vehicle Profile')} />
          <Route path="vehicles/:id" element={adminRestricted(<VehicleDetails />, 'Vehicle Profile')} />
          <Route path="drivers" element={adminRestricted(<DriversList />, 'Drivers Directory')} />
          <Route path="drivers/new" element={adminRestricted(<AddDriver />, 'Add Driver')} />
          <Route path="drivers/detail/:id?" element={adminRestricted(<DriverDetails />, 'Driver Profile')} />
          <Route path="drivers/:id" element={adminRestricted(<DriverDetails />, 'Driver Profile')} />
          <Route path="security" element={adminRestricted(<Security />, 'Security & Blacklist')} />
          <Route
            path="reports/*"
            element={
              <RequireAccess permission="reports.view">
                {isSecurityPov ? (
                  <AdminGuard title="Intelligence Reporting" onSwitchAdmin={() => setRole('admin')} base={base} />
                ) : (
                  <Reports />
                )}
              </RequireAccess>
            }
          />
          <Route path="audit" element={adminRestricted(<AuditLogs />, 'Audit Logs')} />
          <Route path="users" element={adminRestricted(<Users />, 'User Management')} />
          <Route path="transaction/:id?" element={operational(<TransactionDetail />)} />
          <Route path="settings" element={adminRestricted(<Configuration siteId={siteId} />, 'Configuration')} />
          <Route path="design/*" element={adminRestricted(<DesignGallery siteId={siteId} />, 'Design Specifications')} />
          <Route
            path="*"
            element={
              <div className="access-message">
                <h2>ANPR page not found</h2>
                <Link to={`${base}/${isSecurityPov ? 'cameras' : 'dashboard'}`}>Return to overview</Link>
              </div>
            }
          />
        </Routes>
      </Suspense>

      {admin && !isSecurityPov && <SavedRecords page={path} />}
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
