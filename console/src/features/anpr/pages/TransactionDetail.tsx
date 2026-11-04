import { useNavigate, useParams } from '@/features/anpr/navigation';
import { ArrowLeft, CheckCircle } from 'lucide-react';

const timelineSteps = [
  { label: 'Entry Recorded', time: '09:14 AM' },
  { label: 'Security Check', time: '09:15 AM' },
  { label: 'Material Rec.', time: '09:16 AM' },
  { label: 'Weight Captured', time: '09:17 AM' },
  { label: 'Entry Confirmed', time: '09:18 AM' },
  { label: 'Exit Initiated', time: '01:44 PM' },
  { label: 'Exit Weight', time: '01:45 PM' },
  { label: 'Exit Confirmed', time: '01:46 PM' },
];

const auditTrail = [
  { action: 'Exit Confirmed', by: 'R. Prasad', time: '13:46' },
  { action: 'Weighbridge Out', by: 'SYS_WB4', time: '13:45' },
  { action: 'ANPR Cam Exit', by: 'SYS_ANPR4', time: '13:44' },
  { action: 'Weight Verified', by: 'R. Prasad', time: '09:18' },
];

export default function TransactionDetail() {
  const navigate = useNavigate();
  const { id } = useParams();
  const transactionId = id ?? 'GT-2026-00481';

  return (
    <div className="p-6 space-y-5">
      {/* Header card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm px-6 py-4 flex items-center gap-6">
        <button onClick={() => navigate(-1)} className="text-slate-500 hover:text-slate-800 transition">
          <ArrowLeft size={16} />
        </button>
        <div>
          <p className="text-[10px] font-bold text-slate-400 tracking-wider uppercase mb-0.5">Transaction Record ID</p>
          <p className="font-mono font-bold text-[22px] text-slate-900 tracking-wide">{transactionId}</p>
        </div>
        <div className="w-px h-10 bg-slate-200" />
        <div>
          <p className="text-[10px] font-bold text-slate-400 tracking-wider uppercase mb-0.5">Plate Number</p>
          <p className="font-mono font-bold text-[22px] text-blue-600 tracking-[0.1em]">MH 12 AB 1234</p>
        </div>
        <div className="ml-auto">
          <span className="px-3 py-1.5 rounded-full bg-green-50 border border-green-200 text-[11px] font-bold text-green-700">CLOSED TRANSACTION</span>
        </div>
      </div>

      {/* Timeline */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <p className="text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-4">Completed Logistical Timeline</p>
        <div className="flex items-center gap-0 overflow-x-auto">
          {timelineSteps.map((step, i) => (
            <div key={i} className="flex items-center flex-1 last:flex-none min-w-0">
              <div className="flex-shrink-0 text-center min-w-[90px]">
                <div className="w-7 h-7 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-1">
                  <CheckCircle size={14} className="text-green-600" />
                </div>
                <p className="text-[11px] font-semibold text-slate-700 leading-tight">{step.label}</p>
                <p className="font-mono text-[10px] text-slate-400 mt-0.5">{step.time}</p>
              </div>
              {i < timelineSteps.length - 1 && (
                <div className="flex-1 h-px bg-green-300 mx-2 flex-shrink min-w-[16px]" />
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-[1fr_1fr_300px] gap-4">
        {/* Vehicle info */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <p className="text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-3">Vehicle Information</p>
            {[
              ['Vehicle Type', 'Dumper Truck'],
              ['Owner', 'ABC Transport Pvt. Ltd.'],
              ['Database Match', 'Active Contractor'],
            ].map(([l, v]) => (
              <div key={l} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
                <span className="text-[12px] text-slate-500">{l}</span>
                <span className={`text-[13px] font-medium ${l === 'Database Match' ? 'text-green-600' : 'text-slate-800'}`}>{v}</span>
              </div>
            ))}
          </div>

          {/* Evidence images */}
          <div>
            <p className="text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-3">Entry Evidence Image</p>
            <div className="w-full h-32 rounded-xl bg-slate-900 flex items-center justify-center border border-slate-200">
              <span className="font-mono text-[11px] text-slate-500">ANPR_CAM_01_IN.PNG</span>
            </div>
          </div>
        </div>

        {/* Driver + images */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <p className="text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-3">Driver Information</p>
            {[
              ['Name', 'A. K. Sharma'],
              ['License No', 'DL-142021008'],
              ['Contact', '+91 98765 43210'],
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
              <span className="font-mono text-[11px] text-slate-500">ANPR_CAM_04_OUT.PNG</span>
            </div>
          </div>
        </div>

        {/* Security + Audit */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <p className="text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-3">Security Operator Decision</p>
            <div className="px-4 py-3 bg-green-50 border border-green-200 rounded-xl text-center mb-4">
              <p className="text-[13px] font-bold text-green-700">AUTHORIZED BY OPERATOR</p>
            </div>
            <p className="text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-2">Security Officer Notes</p>
            <p className="text-[12px] text-slate-600 bg-slate-50 rounded-lg p-3 border border-slate-200">
              Driver submitted challan no. CH-9908. Photo matched license registry. Material load inspected visually.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <p className="text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-3">Audit Trail Logs</p>
            <div className="space-y-3">
              {auditTrail.map((row, i) => (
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
            ['Material Declared', 'Coal (Grade-A)'],
            ['Challan Quantity', '12.50 Tons'],
            ['Verification Unit', 'WEIGHBRIDGE-02'],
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
            ['Entry Weight', '24.80 Tons', ''],
            ['Exit Weight', '12.30 Tons', ''],
            ['Net Difference', '12.50 Tons (Exact Match)', 'text-green-600 font-semibold'],
          ].map(([l, v, cls]) => (
            <div key={l} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
              <span className="text-[12px] text-slate-500">{l}</span>
              <span className={`text-[13px] font-mono ${cls || 'text-slate-800'}`}>{v}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
