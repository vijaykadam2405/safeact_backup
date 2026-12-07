import { useState } from 'react';
import { useAnpr, useAnprCollection, useAnprField } from '../../../state/AnprProvider';
import { useNavigate } from '@/features/anpr/navigation';
import type { GateTransactionRecord } from '../../../state/transactions';
import { formatTons, outboundWeights } from '../../../state/weight';
import {
  CheckCircle, AlertTriangle, Truck, User, Layers, Scale, FileText,
  ClipboardList, Clock, Flag, RotateCcw, Shield,
} from 'lucide-react';
import StepBar from '../../../components/StepBar';

const EXIT_STEPS = ['Capture & OCR', 'Driver & Documents', 'Weighbridge', 'Match Transaction', 'Review & Confirm'];

function SectionTitle({ step, label }: { step: string; label: string }) {
  return (
    <div className="flex items-center gap-3 mb-4">
      <span className="w-6 h-6 rounded-full bg-orange-600 text-white text-[11px] font-bold flex items-center justify-center flex-shrink-0">{step}</span>
      <h2 className="text-[13px] font-display font-bold text-slate-600 tracking-wider uppercase">{label}</h2>
      <div className="flex-1 h-px bg-slate-200" />
    </div>
  );
}

function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden ${className}`}>{children}</div>;
}

function CardHead({ icon, title, badge, badgeColor = 'green' }: {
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
    <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-slate-100 bg-slate-50/60">
      <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center flex-shrink-0 text-slate-500 shadow-sm">{icon}</div>
      <span className="text-[13px] font-display font-bold text-slate-800 flex-1">{title}</span>
      {badge && <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border tracking-wider ${cls[badgeColor]}`}>{badge}</span>}
    </div>
  );
}

function Row({ label, value, colored, mono }: { label: string; value: string; colored?: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-2 py-1.5 border-b border-slate-100 last:border-0">
      <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase flex-shrink-0">{label}</span>
      <span className={`text-[12px] text-right ${mono ? 'font-mono' : 'font-medium'} ${colored || 'text-slate-800'}`}>{value}</span>
    </div>
  );
}

function CheckItem({ label, note }: { label: string; note?: string }) {
  return (
    <div className="flex items-start gap-2 py-2 border-b border-slate-100 last:border-0">
      <CheckCircle size={14} className="text-green-600 mt-0.5 flex-shrink-0" />
      <div>
        <p className="text-[12px] font-semibold text-slate-700">{label}</p>
        {note && <p className="text-[10px] text-slate-400 mt-0.5">{note}</p>}
      </div>
    </div>
  );
}

type DocStatus = 'valid' | 'verified';
function DocPill({ label, status }: { label: string; status: DocStatus }) {
  const cls = status === 'valid' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-blue-50 text-blue-700 border-blue-200';
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0">
      <span className="text-[11px] font-medium text-slate-700">{label}</span>
      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${cls}`}>{status === 'valid' ? 'Uploaded' : 'Verified'}</span>
    </div>
  );
}

export default function ExitSuccess() {
  const { log, notify } = useAnpr();
  const [txnId] = useAnprField('exitWeight.txnId', 'GT-2026-00481');
  const [vehNo] = useAnprField('exitWeight.vehNo', 'RJ 14 CV 0002');
  const [vehType] = useAnprField('exitWeight.vehType', 'Heavy Commercial Vehicle');
  const [transporter] = useAnprField('exitWeight.transporter', 'ABC Transport Pvt. Ltd.');
  const [driverName] = useAnprField('exitWeight.driverName', 'Rajesh Kumar');
  const [driverMobile] = useAnprField('exitWeight.driverMobile', '+91 98765 43210');
  const [dlNo] = useAnprField('exitWeight.dlNo', 'RJ-2418-2031-2345');
  const [driverId] = useAnprField('exitWeight.driverId', 'EMP-98341');
  const [matName] = useAnprField('exitWeight.matName', 'Iron Ore — Grade A');
  const [challanNo] = useAnprField('exitWeight.challanNo', 'CDR-2026-00487');
  const [wbId] = useAnprField('exitWeight.wbId', 'WEIGHBRIDGE-02');
  const [wbSlip] = useAnprField('exitWeight.wbSlip', 'WB-260828-00142');
  const [gross] = useAnprField('exitWeight.gross', '');
  const [tare] = useAnprField('exitWeight.tare', '');
  const [declared] = useAnprField('exitWeight.declared', '12000');
  const [entryGross] = useAnprField('exitWeight.entryGross', '20450');
  const [weightUnit] = useAnprField('exitWeight.weightUnit', 'kg');
  const [tolerance] = useAnprField('exitWeight.tolerance', '±200 kg');
  const [entryTime] = useAnprField('exitWeight.entryTime', '09:14 AM');
  const [entryDate] = useAnprField('exitWeight.entryDate', '05 Dec 2026');
  const [notes] = useAnprField('exitDriver.notes', '');
  const [guardNotes] = useAnprField('exitReview.guardNotes', '');
  const [fileNames] = useAnprField<Record<string, string>>('exitDriver.fileNames', {});
  const [, setTransactions] = useAnprCollection<GateTransactionRecord>('transactions', []);
  const navigate = useNavigate();
  const [confirmed, setConfirmed] = useState(false);
  const [dispatched, setDispatched] = useState(false);
  const [closedId, setClosedId] = useState('');

  const metrics = outboundWeights({
    gross,
    tare,
    declared,
    entryGross,
    unit: weightUnit,
    tolerance,
  });

  const weightsReady = metrics.valid;
  const grossKg = metrics.grossKg ?? 0;
  const tareKg = metrics.tareKg ?? 0;
  const netKg = metrics.netKg ?? 0;
  const declaredKg = metrics.declaredKg;
  const varianceKg = metrics.varianceKg ?? 0;
  const variancePct = metrics.variancePct ?? 0;
  const attachedDocs = Object.entries(fileNames).filter(([, name]) => Boolean(name));

  function persistOutcome(targetStatus: 'Exited' | 'On Hold') {
    const id = txnId || `GT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const now = new Date();
    const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const exitLabel = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const entryKg = metrics.entryGrossKg > 0 ? metrics.entryGrossKg : grossKg;
    const isExited = targetStatus === 'Exited';
    const toleranceSummary = varianceKg === 0 ? 'Exact Match' : metrics.withinTolerance ? 'Within Tolerance' : 'Variance Exceeded';

    const record: GateTransactionRecord = {
      id,
      plate: vehNo,
      status: targetStatus,
      statusBadge: isExited ? 'CLOSED TRANSACTION' : 'HOLD FOR REVIEW',
      flowType: isExited ? 'Outbound Completed' : 'On Hold',
      date: entryDate || now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
      entryTime: entryTime || '09:14 AM',
      exitTime: isExited ? exitLabel : undefined,
      gate: 'GATE-04',
      detail: isExited
        ? `${matName} · ${netKg.toLocaleString()} kg net (${toleranceSummary})`
        : `${matName} · Placed on hold during outbound review`,
      timeline: [
        { label: 'Entry Recorded', time: entryTime || '09:14 AM', done: true },
        { label: 'Security Check', time: entryTime || '09:14 AM', done: true },
        { label: 'Material Rec.', time: entryTime || '09:14 AM', done: true },
        { label: 'Weight Captured', time: entryTime || '09:14 AM', done: true },
        { label: 'Entry Confirmed', time: entryTime || '09:14 AM', done: true },
        { label: 'Exit Initiated', time: exitLabel, done: true },
        { label: 'Exit Weight', time: weightsReady ? exitLabel : 'Pending', done: weightsReady },
        { label: 'Exit Confirmed', time: isExited ? exitLabel : 'On Hold', done: isExited },
      ],
      vehicle: {
        type: vehType,
        owner: transporter,
        databaseMatch: 'Active Contractor',
      },
      driver: {
        name: driverName,
        licenseNo: dlNo,
        contact: driverMobile,
      },
      decision: {
        badge: isExited ? 'AUTHORIZED BY OPERATOR' : 'HOLD FOR SUPERVISOR REVIEW',
        notes: [notes, guardNotes].filter(Boolean).join(' ') || `Challan ${challanNo} verified with net weight ${netKg.toLocaleString()} kg.`,
        operator: 'Admin',
      },
      evidenceImages: {
        entry: 'ANPR_CAM_01_IN.PNG',
        exit: isExited ? 'ANPR_CAM_04_OUT.PNG' : 'PENDING_EXIT_CAPTURE',
      },
      auditTrail: [
        { action: isExited ? 'Exit Confirmed' : 'Exit Placed On Hold', by: 'Admin', time: hm },
        { action: `Weighbridge (${netKg.toLocaleString()} kg net)`, by: wbId || 'SYS_WB2', time: hm },
        { action: 'ANPR Cam Exit', by: 'SYS_ANPR4', time: hm },
      ],
      material: {
        declared: matName,
        challanQty: formatTons(declaredKg),
        challanNo,
        verificationUnit: wbId,
      },
      weighbridge: {
        entryWeight: formatTons(entryKg),
        exitWeight: weightsReady ? formatTons(tareKg) : 'Pending exit',
        netDifference: weightsReady ? `${formatTons(netKg)} (${toleranceSummary})` : 'Pending',
        isExactMatch: varianceKg === 0,
      },
      documents: attachedDocs.length > 0 ? attachedDocs.map(([, val]) => val) : undefined,
    };

    setClosedId(id);
    setTransactions(previous => {
      const idx = previous.findIndex(item => item.id === id);
      if (idx >= 0) {
        const next = [...previous];
        next[idx] = record;
        return next;
      }
      return [record, ...previous];
    });
    log(isExited ? 'Exit authorised' : 'Exit held', `${id} · ${vehNo}`);
    if (isExited) {
      notify(`Vehicle exit authorized for ${vehNo} (${id}).`, 'success');
      setDispatched(true);
    } else {
      notify(`Vehicle ${vehNo} (${id}) placed on hold.`, 'warning');
      navigate('/transactions');
    }
  }

  if (dispatched) {
    return (
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-8 text-center">
          <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
            <CheckCircle size={32} className="text-green-600" />
          </div>
          <h2 className="text-[22px] font-display font-bold text-slate-900 mb-2">Vehicle Exit Authorized</h2>
          <p className="text-[13px] text-slate-500 mb-6">Gate opened. Exit transaction logged and closed successfully.</p>
          <div className="text-left space-y-2 mb-6 bg-slate-50 rounded-xl p-4">
            {[
              ['Transaction ID', closedId || txnId],
              ['Vehicle Plate',  vehNo],
              ['Driver',         driverName],
              ['Material',       `${matName} — ${netKg.toLocaleString()} kg`],
              ['Entry Weight',   formatTons(metrics.entryGrossKg || grossKg)],
              ['Exit Tare',      formatTons(tareKg)],
              ['Net Weight',     `${netKg.toLocaleString()} kg (${varianceKg >= 0 ? '+' : ''}${varianceKg.toLocaleString()} kg variance)`],
              ['Decision',       'AUTHORIZED EXIT'],
            ].map(([l, v]) => (
              <div key={l} className="flex justify-between text-[12px] gap-4">
                <span className="text-slate-400 font-mono text-[10px] tracking-wider">{l}</span>
                <span className={`font-semibold text-right ${v === 'AUTHORIZED EXIT' ? 'text-green-600 font-mono' : 'text-slate-800'}`}>{v}</span>
              </div>
            ))}
          </div>
          <div className="space-y-2.5">
            <button type="button" onClick={() => navigate('/gate/exit/match')} className="w-full py-3 bg-orange-600 hover:bg-orange-700 text-white font-display font-semibold text-[14px] rounded-xl transition">
              START NEW VEHICLE EXIT
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" onClick={() => navigate(`/transaction/${encodeURIComponent(closedId || txnId)}`)} className="py-2.5 border border-slate-300 rounded-xl text-[13px] font-medium text-slate-700 hover:bg-slate-50 transition">
                View Transaction
              </button>
              <button type="button" onClick={() => navigate('/transactions')} className="py-2.5 border border-slate-300 rounded-xl text-[13px] font-medium text-slate-700 hover:bg-slate-50 transition">
                Transactions
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-6 min-w-0">
      <StepBar steps={EXIT_STEPS} current={4} />

      {!weightsReady ? (
        <div className="flex items-center justify-between flex-wrap gap-3 px-5 py-4 bg-red-50 border border-red-300 rounded-xl" role="alert">
          <div className="flex items-center gap-3">
            <AlertTriangle size={18} className="text-red-600 flex-shrink-0" />
            <div>
              <p className="text-[14px] font-display font-semibold text-red-800">Weighbridge weights required</p>
              <p className="text-[12px] text-red-700 mt-0.5">Complete Step 3 (Weighbridge) before authorizing exit for {vehNo} ({txnId}).</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/gate/exit/weight')}
            className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[12px] font-semibold transition"
          >
            Complete Weighbridge
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between flex-wrap gap-3 px-5 py-4 bg-white border border-slate-200 rounded-xl shadow-sm">
          <div className="flex items-center gap-3">
            <CheckCircle size={18} className="text-green-600 flex-shrink-0" />
            <div>
              <p className="text-[14px] font-display font-semibold text-green-800">All steps completed — vehicle cleared for exit review</p>
              <p className="text-[12px] text-green-700 mt-0.5">Review live visit &amp; weight summary below before authorizing gate open.</p>
            </div>
          </div>
          <div className="flex items-center gap-2 px-4 py-2.5 bg-green-50 border border-green-200 rounded-xl">
            <CheckCircle size={14} className="text-green-600" />
            <span className="text-[12px] font-bold text-green-700">READY FOR DISPATCH</span>
          </div>
        </div>
      )}

      {/* ══════ STEP 1 — CAPTURE ══════ */}
      <div>
        <SectionTitle step="1" label="Plate Capture — ANPR Recognition" />
        <div className="grid grid-cols-3 gap-4">
          <Card>
            <CardHead icon={<Truck size={14} />} title="Recognized Plate" badge="CONFIRMED" badgeColor="green" />
            <div className="px-4 py-4">
              <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Exit Plate</p>
              <p className="font-mono font-bold text-[28px] text-slate-900 tracking-[0.15em] mb-3">{vehNo}</p>
              <Row label="Vehicle Type" value={vehType} />
              <Row label="Camera" value="ANPR-2 — Exit Lane" mono />
              <Row label="Transporter" value={transporter} />
            </div>
          </Card>
          <Card>
            <CardHead icon={<Clock size={14} />} title="Transaction Match" badge="MATCHED" badgeColor="blue" />
            <div className="px-4 py-4">
              <Row label="Transaction ID" value={txnId} mono />
              <Row label="Match Status" value="Active Inbound Record" colored="text-green-600" />
              <Row label="Entry Date / Time" value={`${entryTime} — ${entryDate}`} />
              <Row label="Exit Gate" value="GATE-04" mono />
            </div>
          </Card>
          <Card>
            <CardHead icon={<Clock size={14} />} title="Dispatch Reference" />
            <div className="px-4 py-4">
              <Row label="Challan No." value={challanNo} mono />
              <Row label="Weighbridge ID" value={wbId || 'WB-02'} mono />
              <Row label="Slip No." value={wbSlip || '—'} mono />
              <Row label="Tolerance Rule" value={tolerance} mono />
            </div>
          </Card>
        </div>
      </div>

      {/* ══════ STEP 2 — RECORDS ══════ */}
      <div>
        <SectionTitle step="2" label="Driver, Vehicle & Material Records" />
        <div className="grid grid-cols-12 gap-4">
          <div className="col-span-4">
            <Card>
              <CardHead icon={<User size={14} />} title="Driver" badge="VERIFIED" badgeColor="green" />
              <div className="px-4 py-4">
                <div className="flex items-center gap-3 mb-3 pb-3 border-b border-slate-100">
                  <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white text-[13px] font-bold flex-shrink-0">
                    {driverName.split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-[14px] font-display font-bold text-slate-900">{driverName}</p>
                    <p className="text-[10px] text-slate-400">{driverId}</p>
                  </div>
                </div>
                <Row label="Contact" value={driverMobile} />
                <Row label="DL Number" value={dlNo} mono />
                <Row label="Blacklist" value="Clear" colored="text-green-600" />
              </div>
            </Card>
          </div>

          <div className="col-span-4">
            <Card>
              <CardHead icon={<Layers size={14} />} title="Material Summary" badge="CONFIRMED" badgeColor="blue" />
              <div className="px-4 py-4">
                <div className="mb-3 pb-3 border-b border-slate-100">
                  <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Material Type</p>
                  <p className="text-[15px] font-display font-bold text-slate-900">{matName}</p>
                </div>
                <Row label="Declared Qty." value={declaredKg > 0 ? `${declaredKg.toLocaleString()} kg` : '—'} />
                <Row label="Net Measured" value={weightsReady ? `${netKg.toLocaleString()} kg` : '—'} colored={weightsReady ? 'text-green-700 font-semibold' : 'text-slate-400'} />
                <Row label="Challan No." value={challanNo} mono />
              </div>
            </Card>
          </div>

          <div className="col-span-4">
            <Card>
              <CardHead icon={<FileText size={14} />} title="Attached Documents" />
              <div className="px-4 py-3">
                {attachedDocs.length > 0 ? (
                  attachedDocs.map(([key, name]) => (
                    <DocPill key={key} label={`${key.toUpperCase()} · ${name}`} status="valid" />
                  ))
                ) : (
                  <p className="text-[12px] text-slate-400 py-2">No exit documents uploaded yet.</p>
                )}
              </div>
            </Card>
          </div>
        </div>
      </div>

      {/* ══════ STEP 3 — WEIGHT ══════ */}
      <div>
        <SectionTitle step="3" label="Weight Comparison — Weighbridge Data" />
        <div className="grid grid-cols-12 gap-4">
          <div className="col-span-5">
            <Card>
              <CardHead icon={<Scale size={14} />} title="Weighbridge Summary" badge={weightsReady ? 'RECORDED' : 'PENDING'} badgeColor="orange" />
              <div className="px-4 py-4">
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div className="text-center p-3 bg-slate-50 rounded-xl">
                    <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Gross Weight</p>
                    <p className="font-mono font-bold text-[18px] text-slate-800">{grossKg > 0 ? `${grossKg.toLocaleString()} kg` : '—'}</p>
                  </div>
                  <div className="text-center p-3 bg-amber-50 rounded-xl">
                    <p className="text-[10px] font-bold text-amber-500 tracking-widest uppercase mb-1">Exit Tare</p>
                    <p className="font-mono font-bold text-[18px] text-amber-700">{tareKg > 0 ? `${tareKg.toLocaleString()} kg` : '—'}</p>
                  </div>
                </div>
                <div className="px-4 py-3.5 bg-slate-900 rounded-xl mb-4">
                  <p className="text-[9px] font-bold text-slate-400 tracking-widest uppercase mb-0.5">Net Weight (Gross − Tare)</p>
                  <p className="font-mono font-bold text-[24px] text-white leading-none">{weightsReady ? netKg.toLocaleString() : '—'} <span className="text-[13px] text-slate-400">kg</span></p>
                </div>
                <Row label="Variance" value={weightsReady ? `${varianceKg >= 0 ? '+' : ''}${varianceKg.toLocaleString()} kg (${variancePct.toFixed(2)}%)` : '—'} colored={metrics.withinTolerance ? 'text-amber-600' : 'text-red-600'} mono />
                <Row label="Tolerance Check" value={!weightsReady ? 'PENDING' : metrics.withinTolerance ? `PASS (±${metrics.tolKg.toLocaleString()} kg)` : 'EXCEEDED'} colored={metrics.withinTolerance ? 'text-green-600' : 'text-red-600'} />
                <Row label="Scale ID" value={wbId || '—'} mono />
                <Row label="Slip No." value={wbSlip || '—'} mono />
              </div>
            </Card>
          </div>

          <div className="col-span-3">
            <Card>
              <CardHead icon={<ClipboardList size={14} />} title="Challan & Visit" badge="LINKED" badgeColor="green" />
              <div className="px-4 py-4">
                <div className="mb-3 pb-3 border-b border-slate-100">
                  <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Challan Number</p>
                  <p className="font-mono font-bold text-[17px] text-slate-900">{challanNo}</p>
                </div>
                <Row label="Transporter" value={transporter} />
                <Row label="Declared Qty." value={declaredKg > 0 ? `${declaredKg.toLocaleString()} kg` : '—'} colored="text-green-600 font-semibold" />
                <Row label="Transaction" value={txnId} mono />
              </div>
            </Card>
          </div>

          <div className="col-span-4">
            <Card>
              <CardHead icon={<Shield size={14} />} title="Final Exit Checklist" badge={weightsReady ? 'VERIFIED' : 'INCOMPLETE'} badgeColor={weightsReady ? 'green' : 'amber'} />
              <div className="px-4 py-3">
                <CheckItem label="Plate Matched to Visit" note={`${vehNo} · ${txnId}`} />
                <CheckItem label="Driver Identity Confirmed" note={`${driverName} · ${dlNo}`} />
                <CheckItem label="Weighbridge Net Recorded" note={weightsReady ? `${netKg.toLocaleString()} kg (${wbId})` : 'Pending weighbridge step'} />
                <CheckItem label="Tolerance Evaluation" note={weightsReady ? (metrics.withinTolerance ? 'Within tolerance' : 'Exceeds tolerance — review') : 'Pending weights'} />
              </div>
            </Card>
          </div>
        </div>
      </div>

      {/* ══════ CONFIRM ══════ */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <div className="flex items-center justify-between gap-6 flex-wrap">
          <label className="flex items-start gap-3 cursor-pointer flex-1 min-w-[240px]">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={e => setConfirmed(e.target.checked)}
              className="w-4 h-4 accent-orange-600 mt-0.5 flex-shrink-0"
            />
            <span className="text-[13px] text-slate-700 font-medium">
              I confirm that all outbound information across Steps 1–3 has been physically verified and is accurate. Gate is authorized to open.
            </span>
          </label>
          <div className="flex items-center gap-3 flex-shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => persistOutcome('On Hold')}
              className="flex items-center gap-2 px-5 py-2.5 border border-amber-300 rounded-xl text-[13px] font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 transition"
            >
              <Flag size={14} /> Hold
            </button>
            <button
              type="button"
              onClick={() => navigate('/gate/exit/review')}
              className="flex items-center gap-2 px-5 py-2.5 border border-slate-300 rounded-xl text-[13px] font-medium text-slate-600 hover:bg-slate-50 transition"
            >
              <RotateCcw size={13} /> Back
            </button>
            <button
              type="button"
              disabled={!confirmed || !weightsReady}
              onClick={() => {
                if (!confirmed || !weightsReady) return;
                persistOutcome('Exited');
              }}
              className="flex items-center justify-center gap-2 px-8 py-3 bg-green-600 hover:bg-green-700 disabled:opacity-45 disabled:cursor-not-allowed text-white font-display font-bold text-[14px] tracking-wide rounded-xl transition shadow-md"
            >
              <CheckCircle size={16} /> CONFIRM EXIT &amp; OPEN GATE
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
