import { realWorkspace } from '@/auth/workspace'
import { useLocation } from 'react-router-dom';
import { useNavigate, useParams } from '@/features/anpr/navigation';
import { ArrowLeft, CheckCircle, Clock, Download, FileText } from 'lucide-react';
import { useAnprCollection } from '../state/AnprProvider';
import { exportCsv } from '../export';
import { mergeTransactionLedger } from '../state/transactions';

export default function TransactionDetail() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  const transactionId = id ?? (realWorkspace ? '' : 'GT-2026-00481');
  const [rawSaved] = useAnprCollection<Record<string, unknown>>('transactions', []);

  const ledger = mergeTransactionLedger(rawSaved);
  const tx = ledger.find(item => item.id === transactionId);

  const backTarget = (location.state as { fromTransactions?: string } | null)?.fromTransactions ?? '/transactions';
  const goBack = () => navigate(backTarget);

  if (!tx) {
    return (
      <div className="p-6 space-y-5">
        <button type="button" className="btn ghost" onClick={goBack}>
          <ArrowLeft size={16} /> Back to Transactions
        </button>
        <section className="bg-white rounded-xl border border-slate-200 p-6">
          <h2 className="text-[18px] font-display font-bold text-slate-900">Transaction not found</h2>
          <p className="font-mono text-[13px] text-slate-500 mt-1">{transactionId}</p>
        </section>
      </div>
    );
  }

  const statusPillClass =
    tx.status === 'Exited'
      ? 'bg-green-50 border-green-200 text-green-700'
      : tx.status === 'On Hold'
        ? 'bg-amber-50 border-amber-200 text-amber-700'
        : 'bg-blue-50 border-blue-200 text-blue-700';

  const decisionBoxClass =
    tx.status === 'On Hold'
      ? 'bg-amber-50 border-amber-200 text-amber-700'
      : 'bg-green-50 border-green-200 text-green-700';

  return (
    <div className="p-6 space-y-5">
      {/* Header card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm px-6 py-4 flex items-center flex-wrap gap-6">
        <button
          type="button"
          onClick={goBack}
          aria-label="Back to transactions"
          title="Back to transactions"
          className="text-slate-500 hover:text-slate-800 transition"
        >
          <ArrowLeft size={16} />
        </button>
        <div>
          <p className="text-[10px] font-bold text-slate-400 tracking-wider uppercase mb-0.5">Transaction Record ID</p>
          <p className="font-mono font-bold text-[22px] text-slate-900 tracking-wide">{tx.id}</p>
        </div>
        <div className="w-px h-10 bg-slate-200" />
        <div>
          <p className="text-[10px] font-bold text-slate-400 tracking-wider uppercase mb-0.5">Plate Number</p>
          <p className="font-mono font-bold text-[22px] text-blue-600 tracking-[0.1em]">{tx.plate}</p>
        </div>
        <div className="ml-auto flex items-center flex-wrap gap-3">
          <button
            type="button"
            onClick={() =>
              exportCsv(`${tx.id}-receipt.csv`, [
                ['Transaction ID', 'Plate', 'Status', 'Driver', 'Material', 'Entry Weight', 'Exit Weight', 'Net Difference'],
                [tx.id, tx.plate, tx.status, tx.driver.name, tx.material.declared, tx.weighbridge.entryWeight, tx.weighbridge.exitWeight, tx.weighbridge.netDifference],
              ])
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-[11.5px] font-semibold text-slate-600 hover:border-blue-400 hover:text-blue-600 transition"
          >
            <Download size={13} />
            Download receipt
          </button>
          <span className={`px-3 py-1.5 rounded-full border text-[11px] font-bold ${statusPillClass}`}>
            {tx.statusBadge}
          </span>
        </div>
      </div>

      {/* Timeline */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <p className="text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-4">Completed Logistical Timeline</p>
        <div className="flex items-center gap-0 overflow-x-auto">
          {tx.timeline.map((step, i) => (
            <div key={i} className="flex items-center flex-1 last:flex-none min-w-0">
              <div className="flex-shrink-0 text-center min-w-[90px]">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center mx-auto mb-1 ${
                    step.done ? 'bg-green-100' : 'bg-slate-100'
                  }`}
                >
                  {step.done ? (
                    <CheckCircle size={14} className="text-green-600" />
                  ) : (
                    <Clock size={14} className="text-slate-400" />
                  )}
                </div>
                <p className={`text-[11px] font-semibold leading-tight ${step.done ? 'text-slate-700' : 'text-slate-400'}`}>
                  {step.label}
                </p>
                <p className="font-mono text-[10px] text-slate-400 mt-0.5">{step.time}</p>
              </div>
              {i < tx.timeline.length - 1 && (
                <div className={`flex-1 h-px mx-2 flex-shrink min-w-[16px] ${step.done ? 'bg-green-300' : 'bg-slate-200'}`} />
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-[1fr_1fr_300px] gap-4">
        {/* Vehicle info + Entry evidence */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <p className="text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-3">Vehicle Information</p>
            {[
              ['Vehicle Type', tx.vehicle.type],
              ['Owner', tx.vehicle.owner],
              ['Database Match', tx.vehicle.databaseMatch],
            ].map(([l, v]) => (
              <div key={l} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
                <span className="text-[12px] text-slate-500">{l}</span>
                <span className={`text-[13px] font-medium ${l === 'Database Match' ? 'text-green-600' : 'text-slate-800'}`}>{v}</span>
              </div>
            ))}
          </div>

          <div>
            <p className="text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-3">Entry Evidence Image</p>
            <div className="w-full h-32 rounded-xl bg-slate-900 flex items-center justify-center border border-slate-200">
              <span className="font-mono text-[11px] text-slate-500">{tx.evidenceImages.entry}</span>
            </div>
          </div>
        </div>

        {/* Driver info + Exit evidence */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <p className="text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-3">Driver Information</p>
            {[
              ['Name', tx.driver.name],
              ['License No', tx.driver.licenseNo],
              ['Contact', tx.driver.contact],
            ].map(([l, v]) => (
              <div key={l} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
                <span className="text-[12px] text-slate-500">{l}</span>
                <span className="text-[13px] font-medium text-slate-800">{v}</span>
              </div>
            ))}
          </div>

          <div>
            <p className="text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-3">Exit Evidence Image</p>
            <div className="w-full h-32 rounded-xl bg-slate-900 flex items-center justify-center border border-slate-200">
              <span className="font-mono text-[11px] text-slate-500">{tx.evidenceImages.exit}</span>
            </div>
          </div>
        </div>

        {/* Security + Audit */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <p className="text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-3">Security Operator Decision</p>
            <div className={`px-4 py-3 border rounded-xl text-center mb-4 ${decisionBoxClass}`}>
              <p className="text-[13px] font-bold">{tx.decision.badge}</p>
            </div>
            <p className="text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-2">Security Officer Notes</p>
            <p className="text-[12px] text-slate-600 bg-slate-50 rounded-lg p-3 border border-slate-200">
              {tx.decision.notes}
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <p className="text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-3">Audit Trail Logs</p>
            <div className="space-y-3">
              {tx.auditTrail.map((row, i) => (
                <div key={i} className="flex items-start justify-between">
                  <div>
                    <p className="text-[12px] font-semibold text-slate-800">{row.action}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">Initiated by {row.by}</p>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500 flex-shrink-0">{row.time}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Material + Weighbridge */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <p className="text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-3">Material Logistics</p>
          {[
            ['Material Declared', tx.material.declared],
            ['Challan Quantity', tx.material.challanQty],
            ['Verification Unit', tx.material.verificationUnit],
          ].map(([l, v]) => (
            <div key={l} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
              <span className="text-[12px] text-slate-500">{l}</span>
              <span className="text-[13px] font-semibold text-slate-800">{v}</span>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <p className="text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-3">Weighbridge Analysis</p>
          {[
            ['Entry Weight', tx.weighbridge.entryWeight, ''],
            ['Exit Weight', tx.weighbridge.exitWeight, ''],
            ['Net Difference', tx.weighbridge.netDifference, tx.weighbridge.isExactMatch ? 'text-green-600 font-semibold' : ''],
          ].map(([l, v, cls]) => (
            <div key={l} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
              <span className="text-[12px] text-slate-500">{l}</span>
              <span className={`text-[13px] font-mono ${cls || 'text-slate-800'}`}>{v}</span>
            </div>
          ))}
        </div>
      </div>

      {tx.documents && tx.documents.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <p className="text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-3">Attached Gate Documents ({tx.documents.length})</p>
          <div className="flex items-center flex-wrap gap-2">
            {tx.documents.map((doc, idx) => (
              <span key={`${doc}-${idx}`} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px] text-slate-700">
                <FileText size={12} className="text-blue-600" />
                {doc}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
