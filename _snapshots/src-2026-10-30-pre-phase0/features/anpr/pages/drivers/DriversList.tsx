import { useState } from 'react';
import { useAnprCollection } from '../../state/AnprProvider';
import { useNavigate } from '@/features/anpr/navigation';
import { Search, Eye, Edit2, Plus, ChevronDown, Filter } from 'lucide-react';

export const DRIVERS = [
  { id: 'DRV-000001', name: 'Rajesh Kumar',   phone: '+91 98765 43210', dl: 'RJ-2418-2031-2345', dlExp: '12 Mar 2031', docStatus: 'Valid',    avail: 'Available',   lastVisit: 'Today'     },
  { id: 'DRV-000002', name: 'S. K. Sharma',   phone: '+91 91234 56789', dl: 'MH-1499-2028-8411', dlExp: '22 Sep 2028', docStatus: 'Valid',    avail: 'On Trip',     lastVisit: 'Yesterday' },
  { id: 'DRV-000003', name: 'Gurdev Singh',   phone: '+91 98112 23344', dl: 'PB-1020-2025-0492', dlExp: '08 Feb 2025', docStatus: 'Expired',  avail: 'Unavailable', lastVisit: '12 Oct'    },
  { id: 'DRV-000004', name: 'P. Murugan',     phone: '+91 94440 12345', dl: 'KA-5120-2027-0912', dlExp: '15 Aug 2027', docStatus: 'Valid',    avail: 'Available',   lastVisit: '10 Oct'    },
  { id: 'DRV-000005', name: 'Rajesh Yadav',   phone: '+91 99991 23456', dl: 'HR-2620-2026-8849', dlExp: '19 Nov 2026', docStatus: 'Expiring', avail: 'Unavailable', lastVisit: '08 Oct'    },
  { id: 'DRV-000006', name: 'Vipin Kumar',    phone: '+91 98370 65432', dl: 'UP-1620-2029-1147', dlExp: '30 Jun 2029', docStatus: 'Valid',    avail: 'Available',   lastVisit: '07 Oct'    },
  { id: 'DRV-000007', name: 'Amit Desai',     phone: '+91 98200 11223', dl: 'MH-0220-2030-0034', dlExp: '25 Jan 2030', docStatus: 'Valid',    avail: 'On Trip',     lastVisit: '05 Oct'    },
  { id: 'DRV-000008', name: 'Sarabjit Singh', phone: '+91 98100 55667', dl: 'DL-0120-2027-0481', dlExp: '14 Apr 2027', docStatus: 'Valid',    avail: 'Available',   lastVisit: '02 Oct'    },
];

const COLORS = ['bg-blue-600', 'bg-indigo-600', 'bg-violet-600', 'bg-emerald-600', 'bg-amber-600', 'bg-rose-600', 'bg-teal-600', 'bg-cyan-600'];

const DOC_CFG: Record<string, string> = {
  Valid:    'bg-green-50 text-green-700 border-green-200',
  Expiring: 'bg-amber-50 text-amber-700 border-amber-200',
  Expired:  'bg-red-50 text-red-700 border-red-200',
};
const AVAIL_CFG: Record<string, string> = {
  Available:   'bg-green-50 text-green-700 border-green-200',
  'On Trip':   'bg-blue-50 text-blue-700 border-blue-200',
  Unavailable: 'bg-slate-100 text-slate-500 border-slate-200',
};

export default function DriversList() {
  const [drivers] = useAnprCollection('drivers', DRIVERS);
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [availFilter, setAvailFilter] = useState('All');
  const [docFilter, setDocFilter]     = useState('All Docs');

  const filtered = drivers.filter(d => {
    const q = search.toLowerCase();
    const ms = !q || d.name.toLowerCase().includes(q) || d.dl.toLowerCase().includes(q) || d.phone.includes(q) || d.id.toLowerCase().includes(q);
    const ma = availFilter === 'All' || d.avail === availFilter;
    const md = docFilter   === 'All Docs' || d.docStatus === docFilter;
    return ms && ma && md;
  });

  return (
    <div className="p-6 space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[22px] font-display font-bold text-slate-900">Drivers Directory</h2>
          <p className="text-[12px] text-slate-500 mt-0.5">{DRIVERS.length} registered drivers</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/drivers/add')}
            className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-display font-semibold text-[13px] rounded-xl transition shadow-sm">
            <Plus size={15} /> Add Driver
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">

        {/* Toolbar */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-100">
          <div className="relative flex-1 max-w-sm">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input type="text" value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search name, DL number, driver ID…"
              className="w-full pl-9 pr-3 py-2.5 border border-slate-200 rounded-xl text-[12px] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 bg-slate-50 transition" />
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <Filter size={13} className="text-slate-400" />
            {([
              [['All', 'Available', 'On Trip', 'Unavailable'], availFilter, setAvailFilter],
              [['All Docs', 'Valid', 'Expiring', 'Expired'],   docFilter,   setDocFilter],
            ] as [string[], string, (v: string) => void][]).map(([opts, val, setter], i) => (
              <div key={i} className="relative">
                <select value={val} onChange={e => setter(e.target.value)}
                  className="appearance-none pl-3 pr-7 py-2.5 border border-slate-200 rounded-xl text-[12px] text-slate-600 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition">
                  {opts.map(o => <option key={o}>{o}</option>)}
                </select>
                <ChevronDown size={11} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            ))}
            <span className="text-[11px] font-mono text-slate-400 pl-1">{filtered.length}/{DRIVERS.length}</span>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
        <table className="w-full min-w-[820px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              {['#', 'Driver', 'Driver ID', 'Contact', 'DL Number', 'DL Validity', 'Docs', 'Availability', 'Last Visit', 'Actions'].map(h => (
                <th key={h} className="px-3 py-3 text-left text-[10px] font-bold text-slate-500 tracking-widest uppercase whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((d, i) => (
              <tr key={d.id} className="hover:bg-slate-50/60 transition-colors">
                <td className="px-3 py-3 text-[11px] text-slate-400 font-mono w-8">{i + 1}</td>
                <td className="px-3 py-3">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-8 h-8 rounded-xl ${COLORS[i % COLORS.length]} flex items-center justify-center text-white text-[10px] font-bold flex-shrink-0`}>
                      {d.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                    </div>
                    <span className="text-[12px] font-semibold text-slate-800 whitespace-nowrap">{d.name}</span>
                  </div>
                </td>
                <td className="px-3 py-3 font-mono text-[10px] text-slate-500 whitespace-nowrap">{d.id}</td>
                <td className="px-3 py-3 text-[11px] text-slate-600 whitespace-nowrap">{d.phone}</td>
                <td className="px-3 py-3 font-mono text-[10px] text-slate-700 whitespace-nowrap">{d.dl}</td>
                <td className="px-3 py-3 text-[11px] text-slate-600 whitespace-nowrap">{d.dlExp}</td>
                <td className="px-3 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${DOC_CFG[d.docStatus]}`}>{d.docStatus}</span>
                </td>
                <td className="px-3 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${AVAIL_CFG[d.avail]}`}>{d.avail}</span>
                </td>
                <td className="px-3 py-3 text-[11px] text-slate-500 whitespace-nowrap">{d.lastVisit}</td>
                <td className="px-3 py-3">
                  <div className="flex items-center gap-1.5">
                    <button onClick={() => navigate(`/drivers/${d.name.toLowerCase().replace(/\s+/g, '-')}`)}
                      className="flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 rounded-lg text-[10px] font-medium text-slate-600 hover:bg-slate-50 transition">
                      <Eye size={11} /> View
                    </button>
                    <button className="flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 rounded-lg text-[10px] font-medium text-slate-600 hover:bg-slate-50 transition">
                      <Edit2 size={11} /> Edit
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={10} className="px-5 py-12 text-center text-[13px] text-slate-400">No drivers match your filters</td></tr>
            )}
          </tbody>
        </table>
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 border-t border-slate-100 bg-slate-50/60">
          <p className="text-[11px] text-slate-500">Showing <span className="font-semibold text-slate-700">{filtered.length}</span> of <span className="font-semibold text-slate-700">{DRIVERS.length}</span> drivers</p>
        </div>
      </div>
    </div>
  );
}
