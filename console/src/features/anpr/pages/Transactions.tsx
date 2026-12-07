import { useMemo } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { useNavigate } from '@/features/anpr/navigation';
import {
  CheckCircle, ChevronLeft, ChevronRight, Clock, Eye,
  AlertTriangle, Search, Truck, Scale,
} from 'lucide-react';
import { useAnprCollection } from '../state/AnprProvider';
import { mergeTransactionLedger, type GateTransactionRecord } from '../state/transactions';

const PAGE_SIZE = 8;

const STATUS_BADGE: Record<GateTransactionRecord['status'], string> = {
  Exited: 'bg-green-50 text-green-700 border-green-200',
  Inside: 'bg-blue-50 text-blue-700 border-blue-200',
  'On Hold': 'bg-amber-50 text-amber-700 border-amber-200',
};

const STATUS_LABEL: Record<GateTransactionRecord['status'], string> = {
  Exited: 'Exited · Closed',
  Inside: 'Inside Plant',
  'On Hold': 'On Hold',
};

export default function Transactions() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const [rawSaved] = useAnprCollection<Record<string, unknown>>('transactions', []);

  const ledger = useMemo(() => mergeTransactionLedger(rawSaved), [rawSaved]);

  const query = params.get('q') ?? '';
  const statusFilter = params.get('status') ?? 'All';
  const rawPage = Number(params.get('page') ?? '1');

  const updateParam = (key: string, value: string, resetPage = true) => {
    const next = new URLSearchParams(params);
    if (!value || value === 'All' || (key === 'page' && value === '1')) next.delete(key);
    else next.set(key, value);
    if (resetPage && key !== 'page') next.delete('page');
    setParams(next, { replace: true, state: location.state });
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ledger.filter(tx => {
      if (statusFilter !== 'All' && tx.status !== statusFilter) return false;
      if (!q) return true;
      const hay = `${tx.id} ${tx.plate} ${tx.driver?.name ?? ''} ${tx.vehicle?.owner ?? ''} ${tx.material?.declared ?? ''} ${tx.material?.challanNo ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [ledger, query, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Number.isFinite(rawPage) && rawPage >= 1 ? Math.min(Math.floor(rawPage), totalPages) : 1;
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const insideCount = ledger.filter(tx => tx.status === 'Inside').length;
  const exitedCount = ledger.filter(tx => tx.status === 'Exited').length;
  const holdCount = ledger.filter(tx => tx.status === 'On Hold').length;

  const openTransaction = (id: string) => {
    navigate(`/transaction/${encodeURIComponent(id)}`, {
      state: { fromTransactions: `${location.pathname}${location.search}` },
    });
  };

  return (
    <div className="p-4 sm:p-6 space-y-5 min-w-0 max-w-full">
      {/* KPI summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => updateParam('status', 'All')}
          className={`text-left bg-white rounded-xl border p-4 transition ${
            statusFilter === 'All' ? 'border-blue-400 bg-blue-50/40' : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold text-slate-500 tracking-wider uppercase">Total Transactions</span>
            <Truck size={14} className="text-blue-600" />
          </div>
          <p className="font-mono font-bold text-[24px] text-slate-900">{ledger.length}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">All recorded gate trips</p>
        </button>

        <button
          type="button"
          onClick={() => updateParam('status', statusFilter === 'Inside' ? 'All' : 'Inside')}
          className={`text-left bg-white rounded-xl border p-4 transition ${
            statusFilter === 'Inside' ? 'border-blue-400 bg-blue-50/40' : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold text-slate-500 tracking-wider uppercase">Inside Plant</span>
            <Clock size={14} className="text-blue-600" />
          </div>
          <p className="font-mono font-bold text-[24px] text-blue-600">{insideCount}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Active inbound vehicles</p>
        </button>

        <button
          type="button"
          onClick={() => updateParam('status', statusFilter === 'Exited' ? 'All' : 'Exited')}
          className={`text-left bg-white rounded-xl border p-4 transition ${
            statusFilter === 'Exited' ? 'border-green-400 bg-green-50/40' : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold text-slate-500 tracking-wider uppercase">Exited · Closed</span>
            <CheckCircle size={14} className="text-green-600" />
          </div>
          <p className="font-mono font-bold text-[24px] text-green-600">{exitedCount}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Completed round-trips</p>
        </button>

        <button
          type="button"
          onClick={() => updateParam('status', statusFilter === 'On Hold' ? 'All' : 'On Hold')}
          className={`text-left bg-white rounded-xl border p-4 transition ${
            statusFilter === 'On Hold' ? 'border-amber-400 bg-amber-50/40' : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold text-slate-500 tracking-wider uppercase">On Hold</span>
            <AlertTriangle size={14} className="text-amber-600" />
          </div>
          <p className="font-mono font-bold text-[24px] text-amber-600">{holdCount}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Pending verification</p>
        </button>
      </div>

      {/* Ledger table card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden min-w-0">
        <div className="flex items-center justify-between flex-wrap gap-3 px-4 sm:px-5 py-4 border-b border-slate-100">
          <div className="relative flex-1 min-w-0 w-full sm:w-auto sm:min-w-[220px] max-w-sm">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={e => updateParam('q', e.target.value)}
              placeholder="Search ID, plate, driver, material, challan…"
              className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-[12px] placeholder:text-slate-400 bg-slate-50 focus:outline-none focus:border-blue-400"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {(['All', 'Inside', 'Exited', 'On Hold'] as const).map(st => (
              <button
                key={st}
                type="button"
                onClick={() => updateParam('status', st)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border transition ${
                  statusFilter === st
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50">
                {['Transaction ID', 'Plate Number', 'Driver & Carrier', 'Material & Weight', 'Entry / Exit', 'Status', 'Action'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-[10px] font-bold text-slate-500 tracking-widest uppercase whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-[13px] text-slate-400">
                    No gate transactions match your current filter.
                  </td>
                </tr>
              ) : (
                visible.map(tx => (
                  <tr key={tx.id} className="border-t border-slate-100 hover:bg-slate-50/50 transition-colors">
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openTransaction(tx.id)}
                        className="font-mono font-bold text-[12.5px] text-blue-600 hover:underline"
                      >
                        {tx.id}
                      </button>
                      <p className="text-[10px] text-slate-400 font-mono mt-0.5">{tx.date} · {tx.gate}</p>
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="font-mono font-bold text-[13px] text-slate-900 tracking-wide">{tx.plate}</span>
                      <p className="text-[11px] text-slate-400 mt-0.5">{tx.vehicle.type}</p>
                    </td>

                    <td className="px-4 py-3.5">
                      <p className="text-[12.5px] font-semibold text-slate-800">{tx.driver.name}</p>
                      <p className="text-[11px] text-slate-400">{tx.vehicle.owner}</p>
                    </td>

                    <td className="px-4 py-3.5">
                      <p className="text-[12.5px] font-medium text-slate-800">{tx.material.declared}</p>
                      <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5 font-mono">
                        <Scale size={11} /> {tx.weighbridge.netDifference}
                      </p>
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap font-mono text-[11.5px] text-slate-600">
                      <div>In: {tx.entryTime}</div>
                      <div className="text-slate-400">Out: {tx.exitTime ?? '—'}</div>
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold border ${STATUS_BADGE[tx.status]}`}>
                        {STATUS_LABEL[tx.status]}
                      </span>
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openTransaction(tx.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-[11.5px] font-semibold text-slate-700 hover:border-blue-400 hover:text-blue-600 transition"
                      >
                        <Eye size={13} />
                        View Transaction
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination footer */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-slate-100 text-[12px] text-slate-500">
          <span className="font-mono">
            {filtered.length === 0
              ? '0 transactions'
              : `Showing ${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(safePage * PAGE_SIZE, filtered.length)} of ${filtered.length}`}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => updateParam('page', String(safePage - 1), false)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-slate-600 hover:border-slate-400 disabled:opacity-40"
            >
              <ChevronLeft size={13} /> Prev
            </button>
            <span className="font-mono px-2">
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => updateParam('page', String(safePage + 1), false)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-slate-600 hover:border-slate-400 disabled:opacity-40"
            >
              Next <ChevronRight size={13} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
