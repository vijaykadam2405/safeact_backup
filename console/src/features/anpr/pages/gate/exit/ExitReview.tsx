import { useAnpr, useAnprField } from '../../../state/AnprProvider';
import { useNavigate } from '@/features/anpr/navigation';
import { outboundWeights } from '../../../state/weight';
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
  const { notify } = useAnpr();
  const [txnId] = useAnprField('exitWeight.txnId', 'GT-2026-00481');
  const [vehNo] = useAnprField('exitWeight.vehNo', 'RJ 14 CV 0002');
  const [matName] = useAnprField('exitWeight.matName', 'Iron Ore — Grade A');
  const [challanNo] = useAnprField('exitWeight.challanNo', 'CDR-2026-00487');
  const [wbId, setWbId] = useAnprField('exitWeight.wbId', 'WB-02');
  const [wbSlip] = useAnprField('exitWeight.wbSlip', 'WB-260828-00142');
  const [gross] = useAnprField('exitWeight.gross', '');
  const [tare, setTare] = useAnprField('exitWeight.tare', '');
  const [declared] = useAnprField('exitWeight.declared', '12000');
  const [entryGross] = useAnprField('exitWeight.entryGross', '20450');
  const [weightUnit] = useAnprField('exitWeight.weightUnit', 'kg');
  const [tolerance] = useAnprField('exitWeight.tolerance', '±200 kg');
  const [entryTime] = useAnprField('exitWeight.entryTime', '09:14 AM');
  const [guardNotes, setGuardNotes] = useAnprField('exitReview.guardNotes', '');

  const metrics = outboundWeights({
    gross,
    tare,
    declared,
    entryGross,
    unit: weightUnit,
    tolerance,
  });

  const grossKg = metrics.grossKg ?? 0;
  const tareKg = metrics.tareKg ?? 0;
  const netKg = metrics.netKg ?? 0;
  const expectedTareKg = Math.max(0, metrics.entryGrossKg - metrics.declaredKg);
  const tareDeltaKg = metrics.valid && expectedTareKg > 0 ? tareKg - expectedTareKg : null;
  const varianceKg = metrics.varianceKg ?? 0;
  const variancePct = metrics.variancePct ?? 0;
  const weightsReady = metrics.valid;

  return (
    <div className="p-4 sm:p-6 space-y-5 min-w-0">
      <StepBar steps={EXIT_STEPS} current={3} />

      {!weightsReady ? (
        <div className="flex items-start justify-between gap-3 flex-wrap px-5 py-4 bg-red-50 border border-red-300 rounded-xl" role="alert">
          <div className="flex items-start gap-3">
            <AlertTriangle size={17} className="text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-[13px] font-semibold text-red-800">Weighbridge Entry Incomplete</p>
              <p className="text-[12px] text-red-700 mt-0.5">
                Record valid gross and tare weights on the Weighbridge step before verifying outbound discrepancy for {vehNo} ({txnId}).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/gate/exit/weight')}
            className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[12px] font-semibold transition"
          >
            Go to Weighbridge
          </button>
        </div>
      ) : (
        <div className={`flex items-start gap-3 px-5 py-4 rounded-xl border ${metrics.withinTolerance ? 'bg-amber-50 border-amber-300' : 'bg-red-50 border-red-300'}`}>
          <AlertTriangle size={17} className={`${metrics.withinTolerance ? 'text-amber-600' : 'text-red-600'} flex-shrink-0 mt-0.5`} />
          <div>
            <p className={`text-[13px] font-semibold ${metrics.withinTolerance ? 'text-amber-800' : 'text-red-800'}`}>
              {varianceKg === 0
                ? 'Exact Weight Match Confirmed'
                : metrics.withinTolerance
                  ? 'Weight Variance Within Tolerance'
                  : 'Weight Variance Exceeds Configured Tolerance'}
            </p>
            <p className={`text-[12px] mt-0.5 ${metrics.withinTolerance ? 'text-amber-700' : 'text-red-700'}`}>
              Recorded net difference is {varianceKg >= 0 ? '+' : ''}{varianceKg.toLocaleString()} kg ({variancePct >= 0 ? '+' : ''}{variancePct.toFixed(2)}%) against tolerance ±{metrics.tolKg.toLocaleString()} kg for {vehNo} ({txnId}).
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-12 gap-5">
        {/* ══ Weighbridge capture ══ */}
        <div className="col-span-5 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <CardHead icon={<Scale size={14} />} title="Exit Weighbridge Reading" badge={weightsReady ? 'LIVE' : 'PENDING'} badgeColor="orange" />
            <div className="px-5 pt-5 pb-5 space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-1.5">Scale / Sensor ID</label>
                <input
                  type="text"
                  value={wbId}
                  onChange={e => setWbId(e.target.value)}
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl text-[13px] text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-1.5">
                  Exit Tare Weight ({weightUnit}) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="number"
                    value={tare}
                    onChange={e => setTare(e.target.value)}
                    placeholder="Enter empty vehicle tare weight"
                    className="w-full px-4 py-3 border-2 border-orange-400 bg-orange-50/20 rounded-xl text-[20px] font-mono font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400/30"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[11px] font-bold text-orange-600 tracking-wider">{weightUnit.split(' ')[0]} · LIVE</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Reading linked to slip {wbSlip || '—'}</p>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-1.5">Expected Tare (from inbound gross − declared)</label>
                <div className="relative">
                  <input
                    type="text"
                    value={expectedTareKg > 0 ? expectedTareKg.toLocaleString() : '—'}
                    readOnly
                    className="w-full px-4 py-3 border border-slate-200 bg-slate-50 rounded-xl text-[18px] font-mono font-semibold text-slate-500 focus:outline-none"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-slate-400 tracking-wider">kg · DB</span>
                </div>
              </div>

              <div className="bg-slate-50 rounded-xl px-4 py-3.5 border border-slate-100">
                <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-3">Weighbridge Metadata</p>
                <div className="grid grid-cols-2 gap-x-4">
                  <Row label="Transaction" value={txnId} mono />
                  <Row label="Vehicle Plate" value={vehNo} mono />
                  <Row label="Scale ID" value={wbId || 'WB-02'} mono />
                  <Row label="Slip No." value={wbSlip || '—'} mono />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-1.5">Guard Verification Notes</label>
                <textarea
                  rows={3}
                  value={guardNotes}
                  onChange={e => setGuardNotes(e.target.value)}
                  placeholder="Optional inspection notes regarding load variance or empty cargo bed check..."
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl text-[12px] text-slate-700 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition"
                />
              </div>

              <button type="button" onClick={() => navigate('/gate/exit/weight')} className="flex items-center gap-2 px-4 py-2.5 border border-slate-300 rounded-xl text-[12px] font-medium text-slate-600 hover:bg-slate-50 transition">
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
              <div>
                <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Recorded Gross Weight</p>
                <p className="font-mono font-bold text-[26px] text-slate-800">{grossKg > 0 ? grossKg.toLocaleString() : '—'} <span className="text-[15px] text-slate-400">kg</span></p>
                <p className="text-[11px] text-slate-400 mt-0.5">Recorded entry at {entryTime}</p>
              </div>

              <div className="h-px bg-slate-100" />

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Expected Tare</p>
                  <p className="font-mono font-bold text-[20px] text-slate-700">{expectedTareKg > 0 ? expectedTareKg.toLocaleString() : '—'} <span className="text-[12px] text-slate-400">kg</span></p>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Exit Tare</p>
                  <p className="font-mono font-bold text-[20px] text-amber-600">{tareKg > 0 ? tareKg.toLocaleString() : '—'} <span className="text-[12px] text-amber-400">kg</span></p>
                </div>
              </div>

              <div className={`px-4 py-3 rounded-xl border ${metrics.withinTolerance ? 'bg-amber-50 border-amber-200' : 'bg-red-50 border-red-200'}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-bold text-amber-700">Tare Variance (Exit − Expected)</p>
                    <p className="text-[11px] text-amber-600 mt-0.5">Tolerance ±{metrics.tolKg.toLocaleString()} kg</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-bold text-[18px] text-amber-700">
                      {tareDeltaKg === null ? '—' : `${tareDeltaKg >= 0 ? '+' : ''}${tareDeltaKg.toLocaleString()} kg`}
                    </p>
                  </div>
                </div>
              </div>

              <div className="h-px bg-slate-100" />

              <div className="px-4 py-4 bg-slate-900 rounded-xl">
                <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Net Weight (Gross − Tare)</p>
                <p className="font-mono font-bold text-[30px] text-white leading-none">{weightsReady ? netKg.toLocaleString() : '—'} <span className="text-[16px] text-slate-400">kg</span></p>
                <p className="text-[11px] text-slate-400 mt-1.5">
                  {weightsReady ? `${grossKg.toLocaleString()} kg − ${tareKg.toLocaleString()} kg = ${netKg.toLocaleString()} kg` : 'Enter gross & tare weights'}
                </p>
              </div>

              <div className="px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <Row label="Declared Payload" value={metrics.declaredKg > 0 ? `${metrics.declaredKg.toLocaleString()} kg` : '—'} mono />
                <Row label="Measured Net" value={weightsReady ? `${netKg.toLocaleString()} kg` : '—'} mono />
                <Row label="Variance" value={weightsReady ? `${varianceKg >= 0 ? '+' : ''}${varianceKg.toLocaleString()} kg (${variancePct.toFixed(2)}%)` : '—'} colored={metrics.withinTolerance ? 'text-amber-600 font-semibold' : 'text-red-600 font-semibold'} mono />
                <Row label="Tolerance Check" value={!weightsReady ? 'PENDING' : metrics.withinTolerance ? `PASS (±${metrics.tolKg.toLocaleString()} kg)` : 'EXCEEDED'} colored={metrics.withinTolerance ? 'text-green-600' : 'text-red-600'} />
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
                <p className="text-[15px] font-display font-bold text-slate-900">{matName}</p>
              </div>
              <Row label="Declared Qty." value={metrics.declaredKg > 0 ? `${metrics.declaredKg.toLocaleString()} kg` : '—'} />
              <Row label="Net Weight" value={weightsReady ? `${netKg.toLocaleString()} kg` : '—'} colored={weightsReady ? 'text-green-700 font-semibold' : 'text-slate-400'} />
              <Row label="Challan No." value={challanNo} mono />
              <Row label="Transaction ID" value={txnId} mono />
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <CardHead icon={<CheckCircle size={14} />} title="Dispatch Clearance Checks" />
            <div className="px-5 py-4 space-y-0">
              {[
                { label: 'Exit tare weight recorded', ok: weightsReady },
                { label: 'Gross vs tare valid', ok: weightsReady && grossKg >= tareKg },
                { label: 'Weight variance within tolerance', ok: weightsReady && metrics.withinTolerance },
                { label: 'Challan linked to trip', ok: Boolean(challanNo) },
              ].map(({ label, ok }) => (
                <div key={label} className="flex items-center gap-2.5 py-2 border-b border-slate-100 last:border-0">
                  <CheckCircle size={14} className={ok ? 'text-green-600 flex-shrink-0' : 'text-red-500 flex-shrink-0'} />
                  <span className="text-[12px] font-medium text-slate-700">{label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center gap-3 pt-1 flex-wrap">
        <button
          type="button"
          onClick={() => navigate('/gate/exit/weight')}
          className="flex items-center gap-2 px-5 py-2.5 border border-slate-300 rounded-xl text-[13px] font-medium text-slate-600 hover:bg-slate-50 transition"
        >
          ← Back to Records
        </button>
        <button
          type="button"
          onClick={() => {
            setGuardNotes(prev => prev ? `${prev}\n[Flagged discrepancy for review]` : 'Weight discrepancy flagged for supervisor review.');
            notify('Weight discrepancy flagged in guard notes.', 'warning');
          }}
          className="flex items-center gap-2 px-5 py-2.5 border border-amber-300 rounded-xl text-[13px] font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 transition"
        >
          <Flag size={14} /> Flag Discrepancy
        </button>
        <button
          type="button"
          disabled={!weightsReady}
          onClick={() => navigate('/gate/exit/success')}
          className="flex-1 flex items-center justify-center gap-2 py-3 bg-orange-600 hover:bg-orange-700 disabled:opacity-45 disabled:cursor-not-allowed text-white font-display font-semibold text-[14px] tracking-wide rounded-xl transition shadow-md"
        >
          <CheckCircle size={15} /> WEIGHT VERIFIED — PROCEED TO FINAL REVIEW →
        </button>
      </div>
    </div>
  );
}
