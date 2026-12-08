import { realWorkspace } from '@/auth/workspace'
import { useAnpr, useAnprCollection } from '../state/AnprProvider';
import { useEffect, useState } from 'react';
import { Search, Plus, X, ChevronDown, Filter, Edit2, UserX, UserCheck, Shield, Eye, EyeOff } from 'lucide-react';

const ROLES = ['Admin', 'User'];
const DEPARTMENTS = ['Gate Operations', 'Weighbridge', 'Administration', 'Security', 'Management', 'IT'];
const GATES = realWorkspace ? ['All Gates', 'N/A (Admin)'] : ['Gate-01', 'Gate-02', 'Gate-03', 'Gate-04', 'All Gates', 'N/A (Admin)'];

const ROLE_CFG: Record<string, string> = {
  Admin:                  'bg-amber-50 text-amber-700 border-amber-200',
  'Security Guard':       'bg-green-50 text-green-700 border-green-200',
  'Gate Operator':        'bg-blue-50 text-blue-700 border-blue-200',
  'Weighbridge Operator': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Supervisor:             'bg-violet-50 text-violet-700 border-violet-200',
  Manager:                'bg-rose-50 text-rose-700 border-rose-200',
  Viewer:                 'bg-slate-100 text-slate-600 border-slate-200',
};

const STATUS_CFG: Record<string, string> = {
  Active:   'bg-green-50 text-green-700 border-green-200',
  Inactive: 'bg-slate-100 text-slate-500 border-slate-200',
  Suspended:'bg-red-50 text-red-700 border-red-200',
};

const COLORS = ['bg-blue-600', 'bg-indigo-600', 'bg-violet-600', 'bg-emerald-600', 'bg-amber-600', 'bg-rose-600', 'bg-teal-600', 'bg-cyan-600'];

interface User {
  name: string;
  email: string;
  mobile: string;
  role: string;
  dept: string;
  gate: string;
  status: string;
  lastLogin: string;
}

const INITIAL_USERS: User[] = [
  { name: 'A. K. Sharma',  email: 'ak.sharma@gatetrack.in',  mobile: '+91 98765 11111', role: 'Admin',                  dept: 'Administration',  gate: 'N/A (Admin)',  status: 'Active',   lastLogin: '1 hour ago'  },
  { name: 'R. Prasad',     email: 'r.prasad@gatetrack.in',   mobile: '+91 98765 22222', role: 'Security Guard',         dept: 'Security',        gate: 'Gate-01',      status: 'Active',   lastLogin: '2 mins ago'  },
  { name: 'P. Murugan',    email: 'p.murugan@gatetrack.in',  mobile: '+91 98765 33333', role: 'Gate Operator',          dept: 'Gate Operations', gate: 'Gate-02',      status: 'Active',   lastLogin: '3 hours ago' },
  { name: 'A. K. Sinha',   email: 'ak.sinha@gatetrack.in',   mobile: '+91 98765 44444', role: 'Gate Operator',          dept: 'Gate Operations', gate: 'Gate-03',      status: 'Active',   lastLogin: 'Yesterday'   },
  { name: 'V. Krishnan',   email: 'v.krishnan@gatetrack.in', mobile: '+91 98765 55555', role: 'Weighbridge Operator',   dept: 'Weighbridge',     gate: 'Gate-01',      status: 'Active',   lastLogin: '5 hours ago' },
  { name: 'K. Das',        email: 'k.das@gatetrack.in',      mobile: '+91 98765 66666', role: 'Security Guard',         dept: 'Security',        gate: 'Gate-04',      status: 'Inactive', lastLogin: '5 days ago'  },
  { name: 'S. Mehta',      email: 's.mehta@gatetrack.in',    mobile: '+91 98765 77777', role: 'Viewer',                 dept: 'Management',      gate: 'N/A (Admin)',  status: 'Active',   lastLogin: '2 days ago'  },
  { name: 'M. Gupta',      email: 'm.gupta@gatetrack.in',    mobile: '+91 98765 88888', role: 'Supervisor',             dept: 'Gate Operations', gate: 'All Gates',    status: 'Active',   lastLogin: 'Today'       },
];

const PAGES = ['Dashboard', 'Inbound', 'Outbound', 'Vehicle Mgmt', 'Driver Mgmt', 'Security', 'Reports', 'Audit', 'User Mgmt'];
const ACTIONS = ['View', 'Add', 'Edit', 'Delete', 'Approve', 'Reject', 'Export', 'Verify Documents', 'Generate Gate Pass'];

function Lbl({ t, req }: { t: string; req?: boolean }) {
  return <label className="block text-[10px] font-bold text-slate-500 tracking-widest uppercase mb-1.5">{t}{req && <span className="text-red-400 ml-0.5">*</span>}</label>;
}
function Inp({ placeholder, value, onChange, type = 'text', mono }: { placeholder?: string; value: string; onChange: (v: string) => void; type?: string; mono?: boolean }) {
  return <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
    className={`w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[12px] text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition ${mono ? 'font-mono' : ''}`} />;
}
function Sel({ options, value, onChange, placeholder }: { options: string[]; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative">
      <select value={value} onChange={e => onChange(e.target.value)}
        className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[12px] text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition appearance-none pr-8">
        <option value="">{placeholder || '— Select —'}</option>
        {options.map(o => <option key={o}>{o}</option>)}
      </select>
      <ChevronDown size={11} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
    </div>
  );
}

export default function Users() {
  const { notify } = useAnpr();
  const [users, setUsers]           = useAnprCollection<User>('users', INITIAL_USERS.map(user => ({ ...user, role: user.role === 'Admin' ? 'Admin' : 'User' })));
  const [search, setSearch]         = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [showModal, setShowModal]   = useState(false);
  const [editingEmail, setEditingEmail] = useState<string | null>(null);
  const [showPwd, setShowPwd]       = useState(false);

  // Form
  const [fName, setFName]       = useState('');
  const [fEmail, setFEmail]     = useState('');
  const [fMobile, setFMobile]   = useState('');
  const [fUsername, setFUsername] = useState('');
  const [fPwd, setFPwd]         = useState('');
  const [fRole, setFRole]       = useState('');
  const [fDept, setFDept]       = useState('');
  const [fGate, setFGate]       = useState('');
  const [fStatus, setFStatus]   = useState('Active');
  const [pagePerms, setPagePerms]     = useState<Record<string, boolean>>({});
  const [actionPerms, setActionPerms] = useState<Record<string, boolean>>({});

  const resetForm = () => {
    setEditingEmail(null);
    setFName(''); setFEmail(''); setFMobile(''); setFUsername(''); setFPwd('');
    setFRole(''); setFDept(''); setFGate(''); setFStatus('Active');
    setPagePerms({}); setActionPerms({});
  };

  useEffect(() => {
    if (!showModal) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowModal(false);
        resetForm();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showModal]);

  const openCreate = () => {
    resetForm();
    setShowModal(true);
  };

  const openEdit = (user: User) => {
    setEditingEmail(user.email);
    setFName(user.name);
    setFEmail(user.email);
    setFMobile(user.mobile);
    setFUsername('');
    setFPwd('');
    setFRole(user.role);
    setFDept(user.dept);
    setFGate(user.gate);
    setFStatus(user.status);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    resetForm();
  };

  const filtered = users.filter(u => {
    const q = search.toLowerCase();
    const ms = !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.role.toLowerCase().includes(q);
    const mr = roleFilter === 'All' || u.role === roleFilter;
    const mst = statusFilter === 'All' || u.status === statusFilter;
    return ms && mr && mst;
  });

  function handleSave() {
    if (!fName.trim() || !fEmail.trim() || !fRole) return;
    const normalizedEmail = fEmail.trim().toLowerCase();
    if (editingEmail) {
      if (normalizedEmail !== editingEmail.toLowerCase() && users.some(u => u.email.toLowerCase() === normalizedEmail)) {
        notify('Another account already uses this email address.', 'warning');
        return;
      }
      setUsers(list => list.map(item => item.email === editingEmail ? {
        ...item,
        name: fName.trim(),
        email: fEmail.trim(),
        mobile: fMobile.trim(),
        role: fRole,
        dept: fDept || 'Administration',
        gate: fGate || 'N/A (Admin)',
        status: fStatus,
      } : item));
      notify(`Updated access profile for ${fName.trim()}.`);
    } else {
      if (users.some(u => u.email.toLowerCase() === normalizedEmail)) {
        notify('A user with this email already exists.', 'warning');
        return;
      }
      setUsers(u => [{
        name: fName.trim(), email: fEmail.trim(), mobile: fMobile.trim(), role: fRole,
        dept: fDept || 'Administration', gate: fGate || 'N/A (Admin)',
        status: fStatus, lastLogin: 'Never',
      }, ...u]);
      notify(`Added user ${fName.trim()}.`);
    }
    closeModal();
  }

  function toggleStatus(email: string) {
    setUsers(u => u.map(x => x.email === email ? { ...x, status: x.status === 'Active' ? 'Inactive' : 'Active' } : x));
  }

  const canAdd = Boolean(fName.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fEmail) && fRole);

  return (
    <div className="p-6 space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[22px] font-display font-bold text-slate-900">Users & Access Management</h2>
          <p className="text-[12px] text-slate-500 mt-0.5">{users.filter(u => u.status === 'Active').length} active users · {users.length} total</p>
        </div>
        <button type="button" onClick={openCreate}
          className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-display font-semibold text-[13px] rounded-xl transition shadow-sm">
          <Plus size={15} /> Add User
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-100">
          <div className="relative flex-1 max-w-sm">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, email, role…"
              className="w-full pl-9 pr-3 py-2.5 border border-slate-200 rounded-xl text-[12px] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 bg-slate-50 transition" />
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <Filter size={13} className="text-slate-400" />
            <div className="relative">
              <select value={roleFilter} onChange={e => setRoleFilter(e.target.value)}
                className="appearance-none pl-3 pr-7 py-2.5 border border-slate-200 rounded-xl text-[12px] text-slate-600 bg-white focus:outline-none transition">
                <option value="All">All Roles</option>
                {ROLES.map(r => <option key={r}>{r}</option>)}
              </select>
              <ChevronDown size={11} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
            <div className="relative">
              <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
                className="appearance-none pl-3 pr-7 py-2.5 border border-slate-200 rounded-xl text-[12px] text-slate-600 bg-white focus:outline-none transition">
                <option>All</option><option>Active</option><option>Inactive</option><option>Suspended</option>
              </select>
              <ChevronDown size={11} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
            <span className="text-[11px] font-mono text-slate-400 pl-1">{filtered.length}/{users.length}</span>
          </div>
        </div>

        <div className="overflow-x-auto">
        <table className="w-full min-w-[780px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              {['#', 'User', 'Email / Mobile', 'Role', 'Dept / Gate', 'Status', 'Last Login', 'Action'].map(h => (
                <th key={h} className="px-3 py-3 text-left text-[10px] font-bold text-slate-500 tracking-widest uppercase whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((u, i) => (
              <tr key={u.email} className="hover:bg-slate-50/60 transition-colors">
                <td className="px-3 py-3 text-[11px] text-slate-400 font-mono w-8">{i + 1}</td>
                <td className="px-3 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-8 h-8 rounded-xl ${COLORS[i % COLORS.length]} flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0`}>
                      {u.name.split(' ').map(n => n[0]).join('').replace(/[^A-Z]/g, '').slice(0, 2)}
                    </div>
                    <span className="text-[12px] font-semibold text-slate-800 whitespace-nowrap">{u.name}</span>
                  </div>
                </td>
                <td className="px-3 py-3 min-w-[160px]">
                  <p className="text-[11px] text-slate-700 truncate max-w-[160px]">{u.email}</p>
                  <p className="text-[10px] font-mono text-slate-400">{u.mobile}</p>
                </td>
                <td className="px-3 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border whitespace-nowrap ${ROLE_CFG[u.role] || 'bg-slate-100 text-slate-600 border-slate-200'}`}>{u.role}</span>
                </td>
                <td className="px-3 py-3">
                  <p className="text-[11px] text-slate-700 whitespace-nowrap">{u.dept}</p>
                  <p className="text-[10px] text-slate-400 whitespace-nowrap">{u.gate}</p>
                </td>
                <td className="px-3 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${STATUS_CFG[u.status]}`}>{u.status}</span>
                </td>
                <td className="px-3 py-3 text-[11px] text-slate-500 whitespace-nowrap">{u.lastLogin}</td>
                <td className="px-3 py-3">
                  <div className="flex items-center gap-1.5">
                    <button type="button" onClick={() => openEdit(u)} className="p-1.5 border border-slate-200 rounded-lg text-slate-500 hover:bg-slate-50 transition" title={`Edit ${u.name}`} aria-label={`Edit ${u.name}`}>
                      <Edit2 size={11} />
                    </button>
                    <button onClick={() => toggleStatus(u.email)}
                      className="p-1.5 border border-slate-200 rounded-lg text-slate-500 hover:bg-slate-50 transition"
                      title={u.status === 'Active' ? 'Deactivate' : 'Activate'}>
                      {u.status === 'Active' ? <UserX size={11} /> : <UserCheck size={11} />}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={8} className="px-5 py-12 text-center text-[13px] text-slate-400">No users match your filters</td></tr>
            )}
          </tbody>
        </table>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/60">
          <p className="text-[11px] text-slate-500">Showing <span className="font-semibold text-slate-700">{filtered.length}</span> of <span className="font-semibold text-slate-700">{users.length}</span> users</p>
        </div>
      </div>

      {/* Add / Edit User Modal */}
      {showModal && (
        <div
          className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-start justify-center p-6 overflow-y-auto"
          onClick={e => { if (e.target === e.currentTarget) closeModal(); }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="anpr-user-dialog-title"
            className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl my-4"
          >

            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white rounded-t-2xl z-10">
              <div className="flex items-center gap-2">
                <Shield size={16} className="text-blue-600" />
                <h2 id="anpr-user-dialog-title" className="text-[15px] font-display font-bold text-slate-900">
                  {editingEmail ? 'Edit User' : 'Add New User'}
                </h2>
              </div>
              <button type="button" onClick={closeModal} aria-label="Close user modal" className="text-slate-400 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>

            <div className="px-6 py-5 space-y-5">

              {/* Account Details */}
              <div>
                <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-3 flex items-center gap-3">Account Details <span className="flex-1 h-px bg-slate-100" /></p>
                <div className="grid grid-cols-2 gap-4">
                  <div><Lbl t="Full Name" req /><Inp value={fName} onChange={setFName} placeholder="Full name" /></div>
                  <div><Lbl t="Email Address" req /><Inp value={fEmail} onChange={setFEmail} placeholder="user@gatetrack.in" /></div>
                </div>
                <div className="grid grid-cols-2 gap-4 mt-4">
                  <div><Lbl t="Mobile Number" /><Inp value={fMobile} onChange={setFMobile} placeholder="+91 XXXXX XXXXX" mono /></div>
                  <div><Lbl t="Username" /><Inp value={fUsername} onChange={setFUsername} placeholder="login username" mono /></div>
                </div>
                <div className="mt-4">
                  <Lbl t="Password" />
                  <div className="relative">
                    <input type={showPwd ? 'text' : 'password'} value={fPwd} onChange={e => setFPwd(e.target.value)} placeholder="Set initial password"
                      className="w-full border border-slate-200 rounded-xl px-3 py-2.5 pr-10 text-[12px] text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition font-mono" />
                    <button type="button" onClick={() => setShowPwd(p => !p)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                      {showPwd ? <EyeOff size={13} /> : <Eye size={13} />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Role & Assignment */}
              <div>
                <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-3 flex items-center gap-3">Role & Assignment <span className="flex-1 h-px bg-slate-100" /></p>
                <div className="grid grid-cols-3 gap-4">
                  <div><Lbl t="Role" req /><Sel options={ROLES} value={fRole} onChange={setFRole} placeholder="Select role" /></div>
                  <div><Lbl t="Department" /><Sel options={DEPARTMENTS} value={fDept} onChange={setFDept} placeholder="Department" /></div>
                  <div><Lbl t="Assigned Gate" /><Sel options={GATES} value={fGate} onChange={setFGate} placeholder="Gate" /></div>
                </div>
                <div className="mt-4 max-w-[200px]">
                  <Lbl t="Account Status" />
                  <Sel options={['Active', 'Inactive']} value={fStatus} onChange={setFStatus} />
                </div>
              </div>

              {/* Role badge preview */}
              {fRole && (
                <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-xl border border-slate-200">
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${ROLE_CFG[fRole] || 'bg-slate-100 text-slate-600 border-slate-200'}`}>{fRole}</span>
                  <span className="text-[11px] text-slate-500">Role selected — configure page access and action permissions below</span>
                </div>
              )}

              {/* Page Permissions */}
              <div>
                <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-3 flex items-center gap-3">Page Access Permissions <span className="flex-1 h-px bg-slate-100" /></p>
                <div className="grid grid-cols-3 gap-2">
                  {PAGES.map(p => {
                    const on = !!pagePerms[p];
                    return (
                      <label key={p} className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border cursor-pointer transition ${on ? 'bg-blue-50 border-blue-300' : 'border-slate-200 hover:border-blue-200'}`}>
                        <input type="checkbox" checked={on} onChange={e => setPagePerms(pp => ({ ...pp, [p]: e.target.checked }))}
                          className="w-3.5 h-3.5 rounded accent-blue-600 flex-shrink-0" />
                        <span className="text-[11px] font-semibold text-slate-700">{p}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Action Permissions */}
              <div>
                <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-3 flex items-center gap-3">Action Permissions <span className="flex-1 h-px bg-slate-100" /></p>
                <div className="grid grid-cols-3 gap-2">
                  {ACTIONS.map(a => {
                    const on = !!actionPerms[a];
                    return (
                      <label key={a} className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border cursor-pointer transition ${on ? 'bg-green-50 border-green-300' : 'border-slate-200 hover:border-green-200'}`}>
                        <input type="checkbox" checked={on} onChange={e => setActionPerms(ap => ({ ...ap, [a]: e.target.checked }))}
                          className="w-3.5 h-3.5 rounded accent-green-600 flex-shrink-0" />
                        <span className="text-[11px] font-semibold text-slate-700">{a}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

            </div>

            <div className="flex items-center gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50/60 sticky bottom-0 rounded-b-2xl">
              <button type="button" onClick={closeModal}
                className="px-5 py-2.5 border border-slate-300 rounded-xl text-[13px] font-medium text-slate-600 hover:bg-white transition">
                Cancel
              </button>
              <button type="button" onClick={handleSave} disabled={!canAdd}
                className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-display font-semibold text-[13px] rounded-xl transition">
                {editingEmail ? 'Save User Changes' : 'Create User Account'}
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
