import { useAnprCollection } from '../state/AnprProvider';
import { useState } from 'react';
import { Shield, AlertTriangle, Search, Plus, X, ChevronDown } from 'lucide-react';

const REASONS = ['Document Fraud', 'Unauthorized Vehicle', 'Security Issue', 'Overstay Violation', 'Repeated Entry Issue', 'Accident / Damage Case', 'Court Order / Legal Hold', 'Other'];
const BL_TYPES = ['Permanent', 'Temporary (30 days)', 'Temporary (90 days)', 'Under Investigation'];

const INITIAL_BLACKLIST = [
  { plate: 'KA 51 MM 3020', reason: 'Document Fraud', type: 'Permanent',          addedBy: 'Admin Prasad',       date: '12 Oct 2024', status: 'Active',   remarks: 'Case #GH-2024-112 — material theft' },
  { plate: 'UP 16 Z 8888',  reason: 'Court Order / Legal Hold', type: 'Permanent', addedBy: 'Admin K. Rao',       date: '05 Oct 2024', status: 'Active',   remarks: 'Non-payment of dues' },
  { plate: 'RJ 05 CC 9910', reason: 'Security Issue',  type: 'Under Investigation',addedBy: 'Officer R. Prasad',  date: '01 Oct 2024', status: 'Active',   remarks: 'Suspicious cargo manifest' },
  { plate: 'MH 04 GH 1120', reason: 'Repeated Entry Issue', type: 'Temporary (90 days)', addedBy: 'Admin Prasad', date: '28 Sep 2024', status: 'Inactive', remarks: 'Multiple DL violations' },
  { plate: 'DL 1Y AB 0234', reason: 'Document Fraud',  type: 'Permanent',          addedBy: 'Officer A. K. Sinha',date: '22 Sep 2024', status: 'Inactive', remarks: 'Forged registration documents' },
];

type BLEntry = typeof INITIAL_BLACKLIST[0];

export default function Security() {
  const [list, setList]         = useAnprCollection<BLEntry>('blacklist', INITIAL_BLACKLIST);
  const [search, setSearch]     = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [showForm, setShowForm] = useState(false);

  // Form state
  const [plate, setPlate]       = useState('');
  const [reason, setReason]     = useState('');
  const [blType, setBlType]     = useState('');
  const [addedBy, setAddedBy]   = useState('');
  const [remarks, setRemarks]   = useState('');
  const [blStatus, setBlStatus] = useState('Active');

  const filtered = list.filter(v => {
    const q = search.toLowerCase();
    const ms = !q || v.plate.toLowerCase().includes(q) || v.reason.toLowerCase().includes(q) || v.addedBy.toLowerCase().includes(q);
    const mst = statusFilter === 'All' || v.status === statusFilter;
    return ms && mst;
  });

  const activeCount   = list.filter(v => v.status === 'Active').length;
  const inactiveCount = list.filter(v => v.status === 'Inactive').length;

  function handleAdd() {
    if (!plate || !reason || !addedBy) return;
    const entry: BLEntry = {
      plate: plate.toUpperCase(),
      reason,
      type: blType || 'Permanent',
      addedBy,
      date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
      status: blStatus as 'Active' | 'Inactive',
      remarks,
    };
    setList(l => [entry, ...l]);
    setPlate(''); setReason(''); setBlType(''); setAddedBy(''); setRemarks(''); setBlStatus('Active');
    setShowForm(false);
  }

  function toggleStatus(plate: string) {
    setList(l => l.map(v => v.plate === plate ? { ...v, status: v.status === 'Active' ? 'Inactive' : 'Active' } : v));
  }

  return (
    <div className="p-6 space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[22px] font-display font-bold text-slate-900">Security — Blacklist Management</h2>
          <p className="text-[12px] text-slate-500 mt-0.5">{activeCount} active · {inactiveCount} inactive entries</p>
        </div>
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-4 py-2.5 border border-slate-200 rounded-xl text-[12px] font-medium text-slate-600 hover:bg-slate-50 transition">
            Export CSV
          </button>
          <button onClick={() => setShowForm(true)}
            className="flex items-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white font-display font-semibold text-[13px] rounded-xl transition shadow-sm">
            <Plus size={15} /> Add Blacklisted Vehicle
          </button>
        </div>
      </div>

      {/* Add form modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Shield size={16} className="text-red-600" />
                <h2 className="text-[15px] font-display font-bold text-slate-900">Add Blacklisted Vehicle</h2>
              </div>
              <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>
            <div className="px-6 py-5 space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 tracking-widest uppercase mb-1.5">Vehicle Plate Number <span className="text-red-400">*</span></label>
                <input value={plate} onChange={e => setPlate(e.target.value)} placeholder="e.g. MH 12 AB 1234"
                  className="w-full border-2 border-slate-200 focus:border-red-400 rounded-xl px-3 py-2.5 text-[13px] font-mono font-bold text-slate-900 focus:outline-none transition" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 tracking-widest uppercase mb-1.5">Reason <span className="text-red-400">*</span></label>
                  <div className="relative">
                    <select value={reason} onChange={e => setReason(e.target.value)}
                      className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[12px] text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-red-400/30 focus:border-red-400 transition appearance-none pr-8">
                      <option value="">— Select reason —</option>
                      {REASONS.map(r => <option key={r}>{r}</option>)}
                    </select>
                    <ChevronDown size={11} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 tracking-widest uppercase mb-1.5">Blacklist Type</label>
                  <div className="relative">
                    <select value={blType} onChange={e => setBlType(e.target.value)}
                      className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[12px] text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-red-400/30 focus:border-red-400 transition appearance-none pr-8">
                      <option value="">— Select type —</option>
                      {BL_TYPES.map(t => <option key={t}>{t}</option>)}
                    </select>
                    <ChevronDown size={11} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 tracking-widest uppercase mb-1.5">Added By <span className="text-red-400">*</span></label>
                  <input value={addedBy} onChange={e => setAddedBy(e.target.value)} placeholder="Officer / Admin name"
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[12px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-400/30 focus:border-red-400 transition" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 tracking-widest uppercase mb-1.5">Status</label>
                  <div className="relative">
                    <select value={blStatus} onChange={e => setBlStatus(e.target.value)}
                      className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[12px] text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-red-400/30 focus:border-red-400 transition appearance-none pr-8">
                      <option>Active</option><option>Inactive</option>
                    </select>
                    <ChevronDown size={11} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 tracking-widest uppercase mb-1.5">Remarks</label>
                <textarea rows={2} value={remarks} onChange={e => setRemarks(e.target.value)} placeholder="Additional context, case reference, etc."
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[12px] text-slate-700 resize-none focus:outline-none focus:ring-2 focus:ring-red-400/30 focus:border-red-400 transition" />
              </div>
            </div>
            <div className="flex items-center gap-3 px-6 py-4 border-t border-slate-100 bg-slate-50/60">
              <button onClick={() => setShowForm(false)} className="px-5 py-2.5 border border-slate-300 rounded-xl text-[13px] font-medium text-slate-600 hover:bg-white transition">Cancel</button>
              <button onClick={handleAdd} disabled={!plate || !reason || !addedBy}
                className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-display font-semibold text-[13px] rounded-xl transition">
                Add to Blacklist
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Blacklist table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-100">
          <div className="relative flex-1 max-w-sm">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search plate, reason, added by…"
              className="w-full pl-9 pr-3 py-2.5 border border-slate-200 rounded-xl text-[12px] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-400 bg-slate-50 transition" />
          </div>
          <div className="ml-auto relative">
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
              className="appearance-none pl-3 pr-7 py-2.5 border border-slate-200 rounded-xl text-[12px] text-slate-600 bg-white focus:outline-none transition">
              <option>All</option><option>Active</option><option>Inactive</option>
            </select>
            <ChevronDown size={11} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          </div>
          <span className="text-[11px] font-mono text-slate-400">{filtered.length}/{list.length}</span>
        </div>

        <div className="overflow-x-auto">
        <table className="w-full min-w-[800px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              {['#', 'Vehicle Plate', 'Reason', 'Blacklist Type', 'Added By', 'Date', 'Remarks', 'Status', 'Action'].map(h => (
                <th key={h} className="px-3 py-3 text-left text-[10px] font-bold text-slate-500 tracking-widest uppercase whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((v, i) => (
              <tr key={v.plate + i} className={`hover:bg-slate-50/60 transition-colors ${v.status === 'Active' ? 'bg-red-50/20' : ''}`}>
                <td className="px-3 py-3 text-[11px] text-slate-400 font-mono w-8">{i + 1}</td>
                <td className="px-3 py-3">
                  <div className="flex items-center gap-1.5">
                    {v.status === 'Active' && <AlertTriangle size={11} className="text-red-500 flex-shrink-0" />}
                    <span className="font-mono font-bold text-[12px] text-slate-900 whitespace-nowrap">{v.plate}</span>
                  </div>
                </td>
                <td className="px-3 py-3 text-[11px] text-slate-700 max-w-[130px] truncate">{v.reason}</td>
                <td className="px-3 py-3">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200 whitespace-nowrap">{v.type}</span>
                </td>
                <td className="px-3 py-3 text-[11px] text-slate-600 max-w-[110px] truncate">{v.addedBy}</td>
                <td className="px-3 py-3 text-[11px] text-slate-500 whitespace-nowrap">{v.date}</td>
                <td className="px-3 py-3 text-[10px] text-slate-500 max-w-[140px] truncate">{v.remarks || '—'}</td>
                <td className="px-3 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${v.status === 'Active' ? 'bg-red-50 text-red-700 border-red-200' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                    {v.status}
                  </span>
                </td>
                <td className="px-3 py-3">
                  <button onClick={() => toggleStatus(v.plate)}
                    className="px-2.5 py-1.5 text-[10px] font-medium border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 transition whitespace-nowrap">
                    {v.status === 'Active' ? 'Deactivate' : 'Reactivate'}
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={9} className="px-5 py-12 text-center text-[13px] text-slate-400">No entries match your filters</td></tr>
            )}
          </tbody>
        </table>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/60">
          <p className="text-[11px] text-slate-500">
            <span className="font-semibold text-red-600">{activeCount} active</span> blacklist entries · <span className="font-semibold text-slate-600">{inactiveCount} inactive</span>
          </p>
        </div>
      </div>
    </div>
  );
}
