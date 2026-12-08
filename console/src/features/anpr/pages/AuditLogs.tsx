import { realWorkspace } from '@/auth/workspace'
import { useState } from 'react';
import { useAnpr } from '../state/AnprProvider';
import { Search, ChevronDown, Filter, CheckCircle, AlertTriangle, XCircle } from 'lucide-react';

type LogCategory = 'Entry' | 'Exit' | 'Inbound' | 'Outbound' | 'Vehicle Added' | 'Driver Added' | 'User Activity' | 'Document Verification' | 'Blocked Vehicle' | 'Security Action';

interface LogEntry {
  id: string;
  datetime: string;
  category: LogCategory;
  action: string;
  ref: string;
  performedBy: string;
  status: 'Success' | 'Failed' | 'Pending';
  details: string;
}

const ALL_LOGS: LogEntry[] = realWorkspace ? [] : [
  { id: 'LOG-001', datetime: '31 Aug 2026, 11:30 AM', category: 'Inbound',              action: 'Inbound Completed',         ref: 'MH 12 AB 1234 · GT-2026-00481', performedBy: 'Security Guard 01', status: 'Success', details: 'Iron Ore 12T · INB-20260831-0001' },
  { id: 'LOG-002', datetime: '31 Aug 2026, 11:28 AM', category: 'Document Verification', action: 'Documents Verified',        ref: 'RJ 14 CV 0002 · Rajesh Kumar',   performedBy: 'Gate Operator 02',  status: 'Success', details: '6/6 documents valid' },
  { id: 'LOG-003', datetime: '31 Aug 2026, 11:15 AM', category: 'Entry',                action: 'Vehicle Entry Recorded',    ref: 'DL 03 XY 8847',                  performedBy: 'Gate Operator 01',  status: 'Success', details: 'ANPR confidence 96%' },
  { id: 'LOG-004', datetime: '31 Aug 2026, 11:10 AM', category: 'Blocked Vehicle',      action: 'Blacklist Match Detected',  ref: 'GJ 01 ZZ 9090',                  performedBy: 'System (Auto)',     status: 'Failed',  details: 'Expired RC · Entry denied' },
  { id: 'LOG-005', datetime: '31 Aug 2026, 10:58 AM', category: 'Outbound',             action: 'Outbound Exit Authorized',  ref: 'HR 26 BC 9901 · GT-2026-00475', performedBy: 'Gate Operator 03',  status: 'Success', details: 'Tare 8,450 kg · Exit gate opened' },
  { id: 'LOG-006', datetime: '31 Aug 2026, 10:45 AM', category: 'Driver Added',         action: 'New Driver Registered',     ref: 'DRV-000009 · Suresh Patel',      performedBy: 'Admin Prasad',      status: 'Success', details: 'DL: MH-2420-2030-1122' },
  { id: 'LOG-007', datetime: '31 Aug 2026, 10:30 AM', category: 'Vehicle Added',        action: 'New Vehicle Registered',    ref: 'TN 22 BK 6612',                  performedBy: 'Admin Prasad',      status: 'Success', details: 'Container Truck · Tamil Nadu Freight' },
  { id: 'LOG-008', datetime: '31 Aug 2026, 10:15 AM', category: 'Security Action',      action: 'Vehicle Blacklisted',       ref: 'UP 16 Z 8888',                   performedBy: 'Officer R. Prasad', status: 'Success', details: 'Reason: Unauthorized vehicle' },
  { id: 'LOG-009', datetime: '31 Aug 2026, 09:55 AM', category: 'User Activity',        action: 'User Login',                ref: 'Gate Operator 02',               performedBy: 'System',            status: 'Success', details: 'Login from Gate-04 terminal' },
  { id: 'LOG-010', datetime: '31 Aug 2026, 09:40 AM', category: 'Exit',                 action: 'Vehicle Exit Recorded',     ref: 'UP 16 AT 7732 · GT-2026-00466', performedBy: 'Gate Operator 01',  status: 'Success', details: 'Exit gate closed after 3.5h' },
  { id: 'LOG-011', datetime: '31 Aug 2026, 09:20 AM', category: 'Document Verification', action: 'Document Rejected',        ref: 'WB 06 CR 3311',                  performedBy: 'Gate Operator 03',  status: 'Failed',  details: 'Expired fitness certificate' },
  { id: 'LOG-012', datetime: '31 Aug 2026, 09:10 AM', category: 'Inbound',              action: 'Inbound Started',           ref: 'MP 09 SD 7700 · GT-2026-00477', performedBy: 'Gate Operator 01',  status: 'Pending', details: 'Step 2 — Identity verification' },
  { id: 'LOG-013', datetime: '31 Aug 2026, 08:55 AM', category: 'Entry',                action: 'ANPR Plate Captured',       ref: 'KA 51 MM 3020',                  performedBy: 'System (ANPR)',     status: 'Success', details: 'Confidence 94% · Camera ANPR-1' },
  { id: 'LOG-014', datetime: '31 Aug 2026, 08:30 AM', category: 'User Activity',        action: 'Password Changed',          ref: 'Admin Prasad',                   performedBy: 'Admin Prasad',      status: 'Success', details: 'Self-initiated via settings' },
  { id: 'LOG-015', datetime: '31 Aug 2026, 08:10 AM', category: 'Security Action',      action: 'Blacklist Entry Deactivated', ref: 'MH 04 GH 1120',               performedBy: 'Admin K. Rao',      status: 'Success', details: 'Moved to Inactive status' },
];

const CATEGORIES: LogCategory[] = ['Entry', 'Exit', 'Inbound', 'Outbound', 'Vehicle Added', 'Driver Added', 'User Activity', 'Document Verification', 'Blocked Vehicle', 'Security Action'];

const CAT_COLOR: Record<LogCategory, string> = {
  'Entry':                 'bg-blue-50 text-blue-700 border-blue-200',
  'Exit':                  'bg-slate-100 text-slate-600 border-slate-200',
  'Inbound':               'bg-green-50 text-green-700 border-green-200',
  'Outbound':              'bg-orange-50 text-orange-700 border-orange-200',
  'Vehicle Added':         'bg-indigo-50 text-indigo-700 border-indigo-200',
  'Driver Added':          'bg-violet-50 text-violet-700 border-violet-200',
  'User Activity':         'bg-cyan-50 text-cyan-700 border-cyan-200',
  'Document Verification': 'bg-amber-50 text-amber-700 border-amber-200',
  'Blocked Vehicle':       'bg-red-50 text-red-700 border-red-200',
  'Security Action':       'bg-rose-50 text-rose-700 border-rose-200',
};

const STATUS_ICON: Record<string, React.ReactNode> = {
  Success: <CheckCircle size={13} className="text-green-600" />,
  Failed:  <XCircle    size={13} className="text-red-500" />,
  Pending: <AlertTriangle size={13} className="text-amber-500" />,
};

export default function AuditLogs() {
  const { state } = useAnpr();
  const recent: LogEntry[] = state.activity.map(entry => ({ id: entry.id, datetime: new Date(entry.at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }), category: 'User Activity', action: entry.action, ref: entry.reference, performedBy: 'Admin', status: 'Success', details: 'Local frontend action' }));
  const [search, setSearch]           = useState('');
  const [catFilter, setCatFilter]     = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const filtered = [...recent, ...ALL_LOGS].filter(l => {
    const q = search.toLowerCase();
    const ms = !q || l.action.toLowerCase().includes(q) || l.ref.toLowerCase().includes(q) || l.performedBy.toLowerCase().includes(q) || l.id.toLowerCase().includes(q);
    const mc = catFilter === 'All' || l.category === catFilter;
    const mst = statusFilter === 'All' || l.status === statusFilter;
    return ms && mc && mst;
  });

  return (
    <div className="p-6 space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[22px] font-display font-bold text-slate-900">Audit Log Registry</h2>
          <p className="text-[12px] text-slate-500 mt-0.5">Complete system activity organized by category</p>
        </div>
      </div>

      {/* Category pills */}
      <div className="flex items-center gap-2 flex-wrap">
        <button onClick={() => setCatFilter('All')}
          className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition ${catFilter === 'All' ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'}`}>
          All ({ALL_LOGS.length})
        </button>
        {CATEGORIES.map(c => {
          const count = [...recent, ...ALL_LOGS].filter(l => l.category === c).length;
          const active = catFilter === c;
          return (
            <button key={c} onClick={() => setCatFilter(active ? 'All' : c)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition ${active ? 'bg-slate-800 text-white border-slate-800' : `${CAT_COLOR[c]} hover:opacity-80`}`}>
              {c} ({count})
            </button>
          );
        })}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">

        {/* Toolbar */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-100">
          <div className="relative flex-1 max-w-sm">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search action, reference, performed by…"
              className="w-full pl-9 pr-3 py-2.5 border border-slate-200 rounded-xl text-[12px] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 bg-slate-50 transition" />
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <Filter size={13} className="text-slate-400" />
            <div className="relative">
              <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
                className="appearance-none pl-3 pr-7 py-2.5 border border-slate-200 rounded-xl text-[12px] text-slate-600 bg-white focus:outline-none transition">
                <option>All</option><option>Success</option><option>Failed</option><option>Pending</option>
              </select>
              <ChevronDown size={11} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            </div>
            <span className="text-[11px] font-mono text-slate-400 pl-1">{filtered.length}/{ALL_LOGS.length}</span>
          </div>
        </div>

        <div className="overflow-x-auto">
        <table className="w-full min-w-[860px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              {['Date & Time', 'Category', 'Action', 'Reference', 'Performed By', 'Status', 'Details'].map(h => (
                <th key={h} className="px-3 py-3 text-left text-[10px] font-bold text-slate-500 tracking-widest uppercase whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map(log => (
              <tr key={log.id} className="hover:bg-slate-50/60 transition-colors">
                <td className="px-3 py-3 min-w-[110px]">
                  <p className="text-[10px] font-mono text-slate-700 whitespace-nowrap">{log.datetime.split(',')[0]}</p>
                  <p className="text-[9px] text-slate-400 mt-0.5">{log.datetime.split(',')[1]?.trim()}</p>
                </td>
                <td className="px-3 py-3 min-w-[130px]">
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border whitespace-nowrap ${CAT_COLOR[log.category]}`}>{log.category}</span>
                </td>
                <td className="px-3 py-3 text-[11px] font-semibold text-slate-800 whitespace-nowrap">{log.action}</td>
                <td className="px-3 py-3 text-[10px] font-mono text-slate-600 max-w-[160px] truncate">{log.ref}</td>
                <td className="px-3 py-3 text-[11px] text-slate-600 whitespace-nowrap">{log.performedBy}</td>
                <td className="px-3 py-3">
                  <div className="flex items-center gap-1">
                    {STATUS_ICON[log.status]}
                    <span className={`text-[10px] font-bold ${log.status === 'Success' ? 'text-green-700' : log.status === 'Failed' ? 'text-red-600' : 'text-amber-600'}`}>{log.status}</span>
                  </div>
                </td>
                <td className="px-3 py-3 text-[10px] text-slate-500 max-w-[180px] truncate">{log.details}</td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={7} className="px-5 py-12 text-center text-[13px] text-slate-400">No logs match your filters</td></tr>
            )}
          </tbody>
        </table>
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 border-t border-slate-100 bg-slate-50/60">
          <p className="text-[11px] text-slate-500">Showing <span className="font-semibold text-slate-700">{filtered.length}</span> of <span className="font-semibold text-slate-700">{ALL_LOGS.length}</span> log entries</p>
        </div>
      </div>
    </div>
  );
}
