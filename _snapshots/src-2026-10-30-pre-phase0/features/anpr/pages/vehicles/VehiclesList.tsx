import { useState } from 'react';
import { useAnprCollection } from '../../state/AnprProvider';
import { useNavigate } from '@/features/anpr/navigation';
import {
  Search, ChevronDown, Eye, ArrowRight, Plus, Filter, Download, RefreshCw, AlertTriangle,
} from 'lucide-react';

export const ALL_VEHICLES = [
  { plate: 'MH 12 AB 1234', type: 'Dumper Truck',      owner: 'Ramesh Patil',     transporter: 'Apex Logistics',       capacity: '25 T', docStatus: 'Valid',    status: 'Inside',    txn: 'GT-2026-00471' },
  { plate: 'DL 03 XY 8847', type: 'Fuel Tanker',        owner: 'Gurdev Singh',     transporter: 'Punjab Fuels Ltd.',     capacity: '18 T', docStatus: 'Expiring', status: 'Inside',    txn: 'GT-2026-00472' },
  { plate: 'KA 51 MM 3020', type: 'Cargo Carrier',      owner: 'Murugan P.',       transporter: 'South Express Trans.',  capacity: '20 T', docStatus: 'Valid',    status: 'Inside',    txn: 'GT-2026-00461' },
  { plate: 'MH 12 QQ 2021', type: 'Flatbed Trailer',    owner: 'Satish Sawant',    transporter: 'NationWide Carriers',  capacity: '30 T', docStatus: 'Valid',    status: 'Overstay',  txn: 'GT-2026-00441' },
  { plate: 'HR 26 BC 9901', type: 'Container Loader',   owner: 'Rajesh Yadav',     transporter: 'Haryana Freight Co.',   capacity: '22 T', docStatus: 'Valid',    status: 'Inside',    txn: 'GT-2026-00475' },
  { plate: 'UP 16 AT 7732', type: 'Heavy Tipper',       owner: 'Vipin Kumar',      transporter: 'UP Transport Pvt.',     capacity: '28 T', docStatus: 'Valid',    status: 'Exited',    txn: 'GT-2026-00466' },
  { plate: 'GJ 01 ZZ 9090', type: 'Dumper Truck',       owner: 'Manish Patel',     transporter: 'Gujarat Cargo Lines',   capacity: '25 T', docStatus: 'Expired',  status: 'Blocked',   txn: 'GT-2026-00469' },
  { plate: 'AP 21 TT 4455', type: 'Utility Pickup',     owner: 'K. R. Rao',        transporter: 'AP Logistics',          capacity: '5 T',  docStatus: 'Valid',    status: 'Exited',    txn: 'GT-2026-00473' },
  { plate: 'RJ 14 CV 0002', type: 'Truck — HCV',        owner: 'Rajesh Kumar',     transporter: 'ABC Transport Pvt.',    capacity: '30 T', docStatus: 'Expiring', status: 'Inside',    txn: 'GT-2026-00481' },
  { plate: 'TN 22 BK 6612', type: 'Container Truck',    owner: 'Selvan R.',        transporter: 'Tamil Nadu Freight',    capacity: '22 T', docStatus: 'Valid',    status: 'Inside',    txn: 'GT-2026-00455' },
  { plate: 'WB 06 CR 3311', type: 'Tanker',             owner: 'Bikash Roy',       transporter: 'Eastern Bulk Trans.',   capacity: '15 T', docStatus: 'Valid',    status: 'Overstay',  txn: 'GT-2026-00432' },
  { plate: 'MP 09 SD 7700', type: 'Heavy Tipper',       owner: 'Santosh Sahu',     transporter: 'Central India Move',    capacity: '28 T', docStatus: 'Valid',    status: 'Inside',    txn: 'GT-2026-00477' },
];

const VEH_TYPES = ['All Types', 'Dumper Truck', 'Fuel Tanker', 'Cargo Carrier', 'Flatbed Trailer', 'Container Loader', 'Heavy Tipper', 'Container Truck', 'Tanker', 'Utility Pickup', 'Truck — HCV'];
const STATUSES  = ['All Statuses', 'Inside', 'Exited', 'Overstay', 'Blocked'];
const DOC_STATUSES = ['All Docs', 'Valid', 'Expiring', 'Expired'];

const STATUS_CFG: Record<string, string> = {
  Inside:   'bg-green-50 text-green-700 border-green-200',
  Exited:   'bg-slate-100 text-slate-600 border-slate-200',
  Overstay: 'bg-red-50 text-red-700 border-red-200',
  Blocked:  'bg-red-100 text-red-800 border-red-300',
};
const DOC_CFG: Record<string, string> = {
  Valid:    'bg-green-50 text-green-700 border-green-200',
  Expiring: 'bg-amber-50 text-amber-700 border-amber-200',
  Expired:  'bg-red-50 text-red-700 border-red-200',
};

export default function VehiclesList() {
  const [vehicles] = useAnprCollection('vehicles', ALL_VEHICLES);
  const navigate = useNavigate();
  const [search, setSearch]           = useState('');
  const [typeFilter, setTypeFilter]   = useState('All Types');
  const [statusFilter, setStatusFilter] = useState('All Statuses');
  const [docFilter, setDocFilter]     = useState('All Docs');

  const filtered = vehicles.filter(v => {
    const q = search.toLowerCase();
    const matchSearch = !q || v.plate.toLowerCase().includes(q) || v.owner.toLowerCase().includes(q) || v.transporter.toLowerCase().includes(q) || v.type.toLowerCase().includes(q);
    const matchType   = typeFilter   === 'All Types'    || v.type      === typeFilter;
    const matchStatus = statusFilter === 'All Statuses' || v.status    === statusFilter;
    const matchDoc    = docFilter    === 'All Docs'     || v.docStatus === docFilter;
    return matchSearch && matchType && matchStatus && matchDoc;
  });

  return (
    <div className="p-6 space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[22px] font-display font-bold text-slate-900">Vehicle Registry</h2>
          <p className="text-[12px] text-slate-500 mt-0.5">Registered vehicles and their current status</p>
        </div>
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-4 py-2.5 border border-slate-200 rounded-xl text-[12px] font-medium text-slate-600 hover:bg-slate-50 transition">
            <Download size={13} /> Export
          </button>
          <button className="flex items-center gap-2 px-4 py-2.5 border border-slate-200 rounded-xl text-[12px] font-medium text-slate-600 hover:bg-slate-50 transition">
            <RefreshCw size={13} /> Refresh
          </button>
          <button
            onClick={() => navigate('/vehicles/add')}
            className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-display font-semibold text-[13px] rounded-xl transition shadow-sm"
          >
            <Plus size={15} /> Add Vehicle
          </button>
        </div>
      </div>

      {/* Table card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden min-w-0">

        {/* Toolbar */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-100">
          <div className="relative flex-1 max-w-sm">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search plate number, owner, transporter…"
              className="w-full pl-9 pr-3 py-2.5 border border-slate-200 rounded-xl text-[12px] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 bg-slate-50 transition"
            />
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <Filter size={13} className="text-slate-400" />
            {([
              [VEH_TYPES, typeFilter, setTypeFilter],
              [STATUSES,  statusFilter, setStatusFilter],
              [DOC_STATUSES, docFilter, setDocFilter],
            ] as [string[], string, (v: string) => void][]).map(([opts, val, setter], i) => (
              <div key={i} className="relative">
                <select value={val} onChange={e => setter(e.target.value)}
                  className="appearance-none pl-3 pr-7 py-2.5 border border-slate-200 rounded-xl text-[12px] text-slate-600 bg-white hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition">
                  {opts.map(o => <option key={o}>{o}</option>)}
                </select>
                <ChevronDown size={11} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            ))}
            <span className="text-[11px] font-mono text-slate-400 pl-1">{filtered.length}/{ALL_VEHICLES.length}</span>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
        <table className="w-full min-w-[860px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              {['#', 'Vehicle Plate', 'Type', 'Owner', 'Transporter', 'Cap.', 'Docs', 'Status', 'Actions'].map(h => (
                <th key={h} className="px-3 py-3 text-left text-[10px] font-bold text-slate-500 tracking-widest uppercase whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((v, i) => (
              <tr key={v.plate} className={`hover:bg-slate-50/60 transition-colors ${v.status === 'Overstay' ? 'bg-red-50/20' : ''}`}>
                <td className="px-3 py-3 text-[11px] text-slate-400 font-mono w-8">{i + 1}</td>
                <td className="px-3 py-3">
                  <span className="font-mono font-bold text-[12px] text-slate-900 tracking-wide whitespace-nowrap">{v.plate}</span>
                </td>
                <td className="px-3 py-3 text-[11px] text-slate-700 max-w-[110px] truncate">{v.type}</td>
                <td className="px-3 py-3 text-[11px] text-slate-700 max-w-[100px] truncate">{v.owner}</td>
                <td className="px-3 py-3 text-[11px] text-slate-600 max-w-[120px] truncate">{v.transporter}</td>
                <td className="px-3 py-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">{v.capacity}</td>
                <td className="px-3 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${DOC_CFG[v.docStatus]}`}>
                    {v.docStatus === 'Expiring' && <AlertTriangle size={9} className="inline mr-1" />}
                    {v.docStatus}
                  </span>
                </td>
                <td className="px-3 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${STATUS_CFG[v.status] || 'bg-slate-100 text-slate-600 border-slate-200'}`}>{v.status}</span>
                </td>
                <td className="px-3 py-3">
                  <div className="flex items-center gap-1.5">
                    <button onClick={() => navigate(`/vehicles/${v.plate.replace(/\s+/g, '-')}`)}
                      className="flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 rounded-lg text-[10px] font-medium text-slate-600 hover:bg-slate-50 transition whitespace-nowrap">
                      <Eye size={11} /> View
                    </button>
                    <button onClick={() => navigate('/gate/exit/match')}
                      className="flex items-center gap-1 px-2.5 py-1.5 bg-orange-600 hover:bg-orange-700 rounded-lg text-[10px] font-medium text-white transition whitespace-nowrap">
                      Exit <ArrowRight size={10} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={9} className="px-5 py-12 text-center text-[13px] text-slate-400">No vehicles match your filters</td></tr>
            )}
          </tbody>
        </table>
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 border-t border-slate-100 bg-slate-50/60">
          <p className="text-[11px] text-slate-500">
            Showing <span className="font-semibold text-slate-700">{filtered.length}</span> of <span className="font-semibold text-slate-700">{ALL_VEHICLES.length}</span> registered vehicles
          </p>
          <p className="text-[11px] text-slate-400">Last refreshed 01:46 PM</p>
        </div>
      </div>
    </div>
  );
}
