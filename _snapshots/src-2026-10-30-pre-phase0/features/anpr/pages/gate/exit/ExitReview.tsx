import { useNavigate } from '@/features/anpr/navigation';
import { CheckCircle, AlertTriangle, Scale, RotateCcw, Flag } from 'lucide-react';
import StepBar from '../../../components/StepBar';

function CardHead({ icon, title, badge, badgeColor = 'blue' }: {
  icon: React.ReactNode; title: string; badge?: string;
  badgeColor?: 'green' | 'blue' | 'amber' | 'orange';
}) {
  const cls: Record<string, string> = {
    green:  'bg-green-50 text-green-700 border-green-200',
    blue:   'bg-blue-50 text-blue-700 border-blue-200',
    amber:  'bg-amber-50 text-amber-700 border-amber-200',
    orange: 'bg-orange-50 text-orange-700 border-orange-200',
  };
  return (
    <div className="flex items-center gap-2.5 px-5 py-3.5 border-b border-slate-100 bg-slate-50/60">
      <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center flex-shrink-0 text-slate-500 shadow-sm">{icon}</div>
      <span className="text-[13px] font-display font-bold text-slate-800 flex-1">{title}</span>
      {badge && <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border tracking-wider ${cls[badgeColor]}`}>{badge}</span>}
    </div>
  );
}

const EXIT_STEPS = ['Capture & OCR', 'Driver & Documents', 'Weighbridge', 'Match Transaction', 'Review & Confirm'];


function Row({ label, value, colored, mono }: { label: string; value: string; colored?: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-2 py-1.5 border-b border-slate-100 last:border-0">
      <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase flex-shrink-0">{label}</span>
      <span className={`text-[12px] text-right ${mono ? 'font-mono' : 'font-medium'} ${colored || 'text-slate-800'}`}>{value}</span>
    </div>
  );
}

export default function ExitReview() {
  const navigate = useNavigate();

  return (
    <div className="p-6 space-y-5">
      <StepBar steps={EXIT_STEPS} current={3} />

      {/* Discrepancy alert */}
      <div className="flex items-start gap-3 px-5 py-4 bg-amber-50 border border-amber-300 rounded-xl">
        <AlertTriangle size={17} className="text-amber-600 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-[13px] font-semibold text-amber-800">Minor Weight Discrepancy Detected</p>
          <p className="text-[12px] text-amber-700 mt-0.5">
            Exit tare weight is +60 kg above the recorded inbound tare. This is within the 1% tolerance. Visual inspection recommended — possible fuel load or mud buildup.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-5">

        {/* ══ Weighbridge capture ══ */}
        <div className="col-span-5 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <CardHead icon={<Scale size={14} />} title="Exit Weighbridge Reading" badge="LIVE" badgeColor="orange" />
            <div className="px-5 pt-5 pb-5 space-y-4">

              {/* Scale selector */}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-1.5">Scale / Sensor ID</label>
                <input
                  type="text"
                  defaultValue="Weighbridge WB-02 (Exit South-Gate)"
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl text-[13px] text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition"
                />
              </div>

              {/* Exit tare — live */}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-1.5">
                  Exit Tare Weight (Empty Vehicle) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    defaultValue="8,510"
                    className="w-full px-4 py-3 border-2 border-orange-400 bg-orange-50/20 rounded-xl text-[20px] font-mono font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400/30"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[11px] font-bold text-orange-600 tracking-wider">kg · LIVE</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Live reading — Weighbridge WB-02 Exit sensor</p>
              </div>

              {/* Expected tare from records */}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-1.5">Expected Tare (from inbound record)</label>
                <div className="relative">
                  <input
                    type="text"
                    defaultValue="8,450"
                    readOnly
                    className="w-full px-4 py-3 border border-slate-200 bg-slate-50 rounded-xl text-[18px] font-mono font-semibold text-slate-500 focus:outline-none"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-slate-400 tracking-wider">kg · DB</span>
                </div>
              </div>

              {/* Weighbridge metadata */}
              <div className="bg-slate-50 rounded-xl px-4 py-3.5 border border-slate-100">
                <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-3">Weighbridge Metadata</p>
                <div className="grid grid-cols-2 gap-x-4">
                  <Row label="Scale ID"         value="WB-02-EXIT" mono />
                  <Row label="Weighing Time"    value="01:46:22 PM" mono />
                  <Row label="Calibration"      value="15 Jan 2026" />
                  <Row label="Next Calibration" value="15 Jul 2026" colored="text-green-600" />
                  <Row label="Operator ID"      value="OPR-00291" mono />
                  <Row label="Exit Slip No."    value="WS-EXIT-2026-00481" mono />
                </div>
              </div>

              {/* Guard notes */}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-1.5">Guard Verification Notes</label>
                <textarea
                  rows={3}
                  defaultValue="No materials left in truck. Cargo bed visually inspected — empty. Slight variance likely due to fuel load and mud on tyres."
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl text-[12px] text-slate-700 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition"
                />
              </div>

              <button className="flex items-center gap-2 px-4 py-2.5 border border-slate-300 rounded-xl text-[12px] font-medium text-slate-600 hover:bg-slate-50 transition">
                <RotateCcw size={13} /> Retake Weighbridge Reading
              </button>
            </div>
          </div>
        </div>

        {/* ══ Weight analytics ══ */}
        <div className="col-span-4 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <CardHead icon={<Scale size={14} />} title="Weight Comparison Analytics" />
            <div className="px-5 py-5 space-y-5">

              {/* Entry gross */}
              <div>
                <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Entry Gross Weight (Inbound)</p>
                <p className="font-mono font-bold text-[26px] text-slate-800">20,450 <span className="text-[15px] text-slate-400">kg</span></p>
                <p className="text-[11px] text-slate-400 mt-0.5">Recorded at entry — 09:14 AM</p>
              </div>

              <div className="h-px bg-slate-100" />

              {/* Entry tare vs exit tare */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Tare at Entry</p>
                  <p className="font-mono font-bold text-[20px] text-slate-700">8,450 <span className="text-[12px] text-slate-400">kg</span></p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Tare at Exit</p>
                  <p className="font-mono font-bold text-[20px] text-amber-600">8,510 <span className="text-[12px] text-amber-400">kg</span></p>
                </div>
              </div>

              {/* Tare variance */}
              <div className="px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-bold text-amber-700">Tare Variance (Exit − Entry)</p>
                    <p className="text-[11px] text-amber-600 mt-0.5">Within ±1% tolerance — acceptable</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-bold text-[18px] text-amber-700">+60 kg</p>
                    <p className="text-[10px] font-bold text-amber-600">+0.71%</p>
                  </div>
                </div>
              </div>

              <div className="h-px bg-slate-100" />

              {/* Net cargo unloaded */}
              <div className="px-4 py-4 bg-slate-900 rounded-xl">
                <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Net Cargo Unloaded (Entry Gross − Exit Tare)</p>
                <p className="font-mono font-bold text-[30px] text-white leading-none">11,940 <span className="text-[16px] text-slate-400">kg</span></p>
                <p className="text-[11px] text-slate-400 mt-1.5">20,450 kg − 8,510 kg = 11,940 kg</p>
              </div>

              {/* Declared vs unloaded */}
              <div className="px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <Row label="Declared Payload (Inbound)" value="12,000 kg" mono />
                <Row label="Actual Unloaded" value="11,940 kg" mono />
                <Row label="Variance" value="−60 kg (−0.5%)" colored="text-amber-600 font-semibold" mono />
                <Row label="Tolerance Check" value="PASS (within 1%)" colored="text-green-600" />
              </div>

              {/* Time in yard */}
              <div className="px-4 py-3 bg-blue-50 border border-blue-200 rounded-xl">
                <p className="text-[10px] font-bold text-blue-600 tracking-widest uppercase mb-1">Total Time in Yard</p>
                <p className="font-display font-bold text-[22px] text-blue-800 leading-none">4h 32m</p>
                <p className="text-[11px] text-blue-600 mt-1">Entry: 09:14 AM — Exit: 01:46 PM</p>
              </div>
            </div>
          </div>
        </div>

        {/* ══ Material & dispatch docs ══ */}
        <div className="col-span-3 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <CardHead icon={<Scale size={14} />} title="Material Summary" />
            <div className="px-5 py-4">
              <div className="mb-4 pb-4 border-b border-slate-100">
                <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Material</p>
                <p className="text-[15px] font-display font-bold text-slate-900">Iron Ore — Grade A</p>
                <p className="text-[11px] text-blue-600">Fe 65% · Raw Magnetite</p>
              </div>
              <Row label="Declared Qty."   value="12,000 kg" />
              <Row label="Net Unloaded"    value="11,940 kg" colored="text-green-700 font-semibold" />
              <Row label="Variance"        value="−60 kg (−0.5%)" colored="text-amber-600" />
              <Row label="Challan No."     value="CDR-2026-00487" mono />
              <Row label="E-Way Bill"      value="EWB-2026-9871234567" mono />
              <Row label="Unloaded At"     value="Blast Furnace Yard 2" />
              <Row label="Delivery Slip"   value="DR-YD2-2026-00312" mono />
            </div>
          </div>

          {/* Dispatch clearance */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <CardHead icon={<CheckCircle size={14} />} title="Dispatch Clearance Checks" />
            <div className="px-5 py-4 space-y-0">
              {[
                { label: 'Vehicle cargo bed empty', ok: true },
                { label: 'Exit tare weight recorded', ok: true },
                { label: 'Delivery receipt obtained', ok: true },
                { label: 'E-Way Bill valid', ok: true },
                { label: 'Gate pass issued', ok: true },
                { label: 'Weight variance within tolerance', ok: true },
              ].map(({ label, ok }) => (
                <div key={label} className="flex items-center gap-2.5 py-2 border-b border-slate-100 last:border-0">
                  <CheckCircle size={14} className={ok ? 'text-green-600 flex-shrink-0' : 'text-red-500 flex-shrink-0'} />
                  <span className="text-[12px] font-medium text-slate-700">{label}</span>
                </div>
              ))}
            </div>
            <div className="mx-5 mb-4 px-3 py-2.5 bg-green-50 border border-green-200 rounded-lg flex items-center gap-2">
              <CheckCircle size={12} className="text-green-600 flex-shrink-0" />
              <p className="text-[11px] text-green-700 font-medium">All checks passed — vehicle cleared for exit</p>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center gap-3 pt-1">
        <button
          onClick={() => navigate('/gate/exit/weight')}
          className="flex items-center gap-2 px-5 py-2.5 border border-slate-300 rounded-xl text-[13px] font-medium text-slate-600 hover:bg-slate-50 transition"
        >
          ← Back to Records
        </button>
        <button className="flex items-center gap-2 px-5 py-2.5 border border-amber-300 rounded-xl text-[13px] font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 transition">
          <Flag size={14} /> Flag Discrepancy
        </button>
        <button
          onClick={() => navigate('/gate/exit/success')}
          className="flex-1 flex items-center justify-center gap-2 py-3 bg-orange-600 hover:bg-orange-700 text-white font-display font-semibold text-[14px] tracking-wide rounded-xl transition shadow-md"
        >
          <CheckCircle size={15} /> WEIGHT VERIFIED — PROCEED TO FINAL REVIEW →
        </button>
      </div>
    </div>
  );
}
