import { Outlet, NavLink, useLocation, useNavigate } from 'react-router';
import {
  LayoutDashboard, ArrowRightLeft, Truck, Users, Shield,
  BarChart2, ScrollText, UserCog, Settings, LogIn, LogOut,
  ChevronDown, Search, Cctv, Menu, DoorOpen,
} from 'lucide-react';
import { useState } from 'react';
import { getRole, clearRole } from '../lib/role';

const ROUTE_META: Record<string, { crumb: string; title: string; search?: string }> = {
  '/dashboard': { crumb: 'Iron Ore / GateTrack', title: 'Admin Operator Console', search: 'Search transactions...' },
  '/gate/entry/capture': { crumb: 'Gate Ops / Entry Gate / Step 1', title: 'New Vehicle Entry Registration', search: 'Search transactions...' },
  '/gate/entry/verify': { crumb: 'Gate Ops / Entry Gate / Step 2', title: 'Identify & Verify', search: 'Search transactions...' },
  '/gate/entry/material': { crumb: 'Gate Ops / Entry Gate / Step 3', title: 'Weighbridge & Cargo Registration', search: 'Search entries...' },
  '/gate/entry/review': { crumb: 'Gate Ops / Entry Gate / Step 4', title: 'Weighbridge & Cargo Registration', search: 'Search entries...' },
  '/gate/exit/match': { crumb: 'Gate Ops / Exit Gate / Step 1', title: 'Vehicle Exit — Plate Capture', search: 'Search transactions...' },
  '/gate/exit/driver': { crumb: 'Gate Ops / Exit Gate / Step 2', title: 'Driver Selection & Document Upload', search: 'Search transactions...' },
  '/gate/exit/weight': { crumb: 'Gate Ops / Exit Gate / Step 3', title: 'Exit Weighbridge', search: 'Search transactions...' },
  '/gate/exit/review': { crumb: 'Gate Ops / Exit Gate / Step 4', title: 'Match Transaction Details', search: 'Search transactions...' },
  '/gate/exit/success': { crumb: 'Gate Ops / Exit Gate / Step 5', title: 'Review & Confirm Exit', search: 'Search transactions...' },
  '/vehicles': { crumb: 'Admin / Vehicles', title: 'Vehicle Registry', search: 'Search entries...' },
  '/vehicles/add': { crumb: 'Admin / Vehicles / New', title: 'Create New Vehicle Profile', search: 'Search database...' },
  '/drivers': { crumb: 'Admin / Drivers', title: 'Personnel & Drivers Management', search: 'Search database...' },
  '/drivers/add': { crumb: 'Admin / Drivers / New', title: 'Register New Driver Profile', search: 'Search database...' },
  '/security': { crumb: 'Security / Dashboard', title: 'Security Management', search: 'Search blacklist...' },
  '/reports': { crumb: 'Reports / Dashboard', title: 'System Intelligence Reporting', search: 'Search transactions...' },
  '/audit': { crumb: 'Administration / Dashboard', title: 'Audit Log Registry', search: 'Search transactions...' },
  '/users': { crumb: 'Admin / Users', title: 'Users & Access Management', search: 'Search database...' },
  '/cameras': { crumb: 'Security / Live Feed', title: 'Gate Camera Monitoring', search: 'Search cameras...' },
};

function getRouteMeta(pathname: string) {
  if (ROUTE_META[pathname]) return ROUTE_META[pathname];
  if (pathname.startsWith('/vehicles/')) return { crumb: 'Admin / Vehicles / Detail', title: 'Vehicle Profile', search: 'Search database...' };
  if (pathname.startsWith('/drivers/')) return { crumb: 'Admin / Drivers / Detail', title: 'Driver Credentials & Logs', search: 'Search database...' };
  if (pathname.startsWith('/transaction/')) return { crumb: 'Operations / Dashboard', title: 'Transaction Ledger Detail', search: 'Search transactions...' };
  return { crumb: 'Security / Dashboard', title: 'GateTrack', search: 'Search...' };
}

export default function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [gateOpen, setGateOpen] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const meta = getRouteMeta(location.pathname);
  const role = getRole();
  const isAdmin = role === 'admin';

  const isVehiclesActive = location.pathname.startsWith('/vehicles');
  const isDriversActive = location.pathname.startsWith('/drivers');
  const isGateActive = location.pathname.startsWith('/gate');

  function handleLogout() {
    clearRole();
    navigate('/login');
  }

  const userInfo = isAdmin
    ? { name: 'A. K. Sharma', badge: 'ADMIN', initials: 'AK', avatarBg: 'bg-blue-600', badgeColor: 'text-blue-600' }
    : { name: 'Security Officer R. Prasad', badge: 'DUTY GUARD', initials: 'RP', avatarBg: 'bg-slate-700', badgeColor: 'text-slate-500' };

  return (
    <div className="flex h-full overflow-hidden font-sans">
      {/* Sidebar */}
      <aside className={`gt-sidebar flex flex-col flex-shrink-0 h-full overflow-y-auto transition-all duration-300 ${sidebarOpen ? 'w-[220px]' : 'w-0 overflow-hidden'}`}>
        {/* Logo */}
        <div className="px-5 pt-6 pb-5 border-b border-white/10">
          <div className="text-white font-display font-bold text-xl tracking-tight leading-none">GateTrack</div>
          <div className="text-[10px] tracking-widest uppercase mt-1 text-slate-500">Secure Access Control</div>
        </div>

        {/* Nav */}
        <nav className="flex-1 py-4 px-3 space-y-0.5">
          {isAdmin && <SideNavItem to="/dashboard" icon={<LayoutDashboard size={16} />} label="Dashboard" />}

          <div>
            <button
              onClick={() => setGateOpen(o => !o)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-colors ${
                isGateActive ? 'text-white' : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <ArrowRightLeft size={16} className={isGateActive ? 'text-blue-400' : ''} />
              <span className="flex-1 text-left">Gate Operations</span>
              <ChevronDown size={13} className={`transition-transform ${gateOpen ? 'rotate-180' : ''}`} />
            </button>
            {gateOpen && (
              <div className="ml-4 mt-0.5 pl-3 border-l border-white/10 space-y-0.5">
                <SideNavItem to="/gate/entry/capture" icon={<LogIn size={14} />} label="Inbound" small />
                <SideNavItem to="/gate/exit/match" icon={<LogOut size={14} />} label="Outbound" small />
              </div>
            )}
          </div>

          <SideNavItem to="/cameras" icon={<Cctv size={16} />} label="Live Feed" />

          {isAdmin && (
            <>
              <SideNavItem to="/vehicles" icon={<Truck size={16} />} label="Vehicles" active={isVehiclesActive} />
              <SideNavItem to="/drivers" icon={<Users size={16} />} label="Drivers" active={isDriversActive} />
              <SideNavItem to="/security" icon={<Shield size={16} />} label="Security" />
              <SideNavItem to="/reports" icon={<BarChart2 size={16} />} label="Reports" />
              <SideNavItem to="/audit" icon={<ScrollText size={16} />} label="Audit Logs" />
              <SideNavItem to="/users" icon={<UserCog size={16} />} label="Users" />
              <div className="pt-2 border-t border-white/10 mt-2">
                <SideNavItem to="/settings" icon={<Settings size={16} />} label="Settings" />
              </div>
            </>
          )}
        </nav>

        {/* Bottom: logout + SYS ONLINE */}
        <div className="px-3 pb-3 space-y-2">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
          >
            <DoorOpen size={16} />
            <span>Sign Out</span>
          </button>
          <div className="px-2 py-2 flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
            </span>
            <span className="text-[11px] font-medium text-slate-500">SYS ONLINE</span>
          </div>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        {/* Topbar */}
        <header className="relative flex-shrink-0 h-[60px] bg-white border-b border-slate-200 flex items-center px-6 gap-4 z-10">
          <button
            onClick={() => setSidebarOpen(o => !o)}
            className="flex-shrink-0 p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition"
          >
            <Menu size={20} />
          </button>
          <div className="flex-1 min-w-0">
            <div className="text-[11px] text-slate-400 font-medium tracking-wide leading-none mb-0.5">{meta.crumb}</div>
            <div className="text-[15px] font-display font-semibold text-slate-900 leading-none truncate">{meta.title}</div>
          </div>

          <div className="absolute left-1/2 -translate-x-1/2 hidden md:block">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder={meta.search || 'Search...'}
                className="w-[380px] pl-8 pr-3 py-2 text-[13px] bg-slate-50 border border-slate-200 rounded-lg text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition"
              />
            </div>
          </div>

          <div className="flex-shrink-0">
            <span className="gt-gate-badge inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-mono font-semibold tracking-wider text-white">
              GATE-04 (NORTH ENTRY)
            </span>
          </div>

          <div className="flex items-center gap-3 flex-shrink-0">
            <div className="text-right leading-none">
              <div className="text-[13px] font-semibold text-slate-800">{userInfo.name}</div>
              <div className={`text-[10px] font-bold tracking-widest mt-0.5 ${userInfo.badgeColor}`}>{userInfo.badge}</div>
            </div>
            <div className={`w-9 h-9 rounded-full ${userInfo.avatarBg} flex items-center justify-center text-white text-[13px] font-bold flex-shrink-0`}>
              {userInfo.initials}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto bg-slate-100">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function SideNavItem({
  to, icon, label, small, active,
}: {
  to: string; icon: React.ReactNode; label: string; small?: boolean; active?: boolean;
}) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) => {
        const act = isActive || active;
        return `flex items-center gap-3 px-3 rounded-lg transition-colors ${small ? 'py-2 text-[12px]' : 'py-2.5 text-[13px]'} font-medium ${
          act ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white hover:bg-white/5'
        }`;
      }}
    >
      <span className={small ? 'opacity-80' : ''}>{icon}</span>
      {label}
    </NavLink>
  );
}
