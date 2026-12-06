import { useState } from 'react';
import { useAnpr, useAnprCollection, useAnprField } from '../../../state/AnprProvider';
import { useNavigate } from '@/features/anpr/navigation';
import type { GateTransactionRecord } from '../../../state/transactions';
import {
  CheckCircle, Truck, User, Layers, Scale, FileText,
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

type DocStatus = 'valid' | 'verified' | 'expiring';
const DOC_PILL: Record<DocStatus, { label: string; cls: string }> = {
  valid:    { label: 'Valid',    cls: 'bg-green-50 text-green-700 border-green-200' },
  verified: { label: 'Verified', cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  expiring: { label: 'Expiring', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
};
function DocPill({ label, status }: { label: string; status: DocStatus }) {
  const s = DOC_PILL[status];
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0">
      <span className="text-[11px] font-medium text-slate-700">{label}</span>
      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${s.cls}`}>{s.label}</span>
    </div>
  );
}

export default function ExitSuccess() {
  const { log } = useAnpr();
  const [driverName] = useAnprField('exitWeight.driverName', 'Rajesh Kumar');
  const [driverMobile] = useAnprField('exitWeight.driverMobile', '+91 98765 43210');
  const [dlNo] = useAnprField('exitWeight.dlNo', 'RJ-2418-2031-2345');
  const [matName] = useAnprField('exitWeight.matName', 'Iron Ore — Grade A');
  const [challanNo] = useAnprField('exitWeight.challanNo', 'CDR-2026-00487');
  const [wbId] = useAnprField('exitWeight.wbId', 'WEIGHBRIDGE-02');
  const [notes] = useAnprField('exitDriver.notes', '');
  const [fileNames] = useAnprField<Record<string, string>>('exitDriver.fileNames', {});
  const [, setTransactions] = useAnprCollection<GateTransactionRecord>('transactions', []);
  const navigate = useNavigate();
  const [confirmed, setConfirmed] = useState(false);
  const [dispatched, setDispatched] = useState(false);
  const [transactionId, setTransactionId] = useState('');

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
              ['Transaction ID',    transactionId || 'GT-2026-00481'],
              ['Vehicle Plate',     'RJ 14 CV 0002'],
              ['Driver',            driverName],
              ['Material',          `${matName} — 11,940 kg (unloaded)`],
              ['Entry Time',        '09:14 AM — 05 Dec 2026'],
              ['Exit Time',         '01:46 PM — 05 Dec 2026'],
              ['Total Time in Yard', '4h 32m'],
              ['Decision',          'AUTHORIZED EXIT'],
            ].map(([l, v]) => (
              <div key={l} className="flex justify-between text-[12px]">
                <span className="text-slate-400 font-mono text-[10px] tracking-wider">{l}</span>
                <span className={`font-semibold ${v === 'AUTHORIZED EXIT' ? 'text-green-600 font-mono' : 'text-slate-800'}`}>{v}</span>
              </div>
            ))}
          </div>
          <div className="space-y-2.5">
            <button onClick={() => navigate('/gate/exit/match')} className="w-full py-3 bg-orange-600 hover:bg-orange-700 text-white font-display font-semibold text-[14px] rounded-xl transition">
              START NEW VEHICLE EXIT
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button onClick={() => navigate(`/transaction/${transactionId}`)} className="py-2.5 border border-slate-300 rounded-xl text-[13px] font-medium text-slate-700 hover:bg-slate-50 transition">
                View Transaction
              </button>
              <button onClick={() => navigate('/transactions')} className="py-2.5 border border-slate-300 rounded-xl text-[13px] font-medium text-slate-700 hover:bg-slate-50 transition">
                Transactions
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <StepBar steps={EXIT_STEPS} current={4} />

      {/* All clear banner */}
      <div className="flex items-center justify-between px-5 py-4 bg-white border border-slate-200 rounded-xl shadow-sm">
        <div className="flex items-center gap-3">
          <CheckCircle size={18} className="text-green-600 flex-shrink-0" />
          <div>
            <p className="text-[14px] font-display font-semibold text-green-800">All steps completed — vehicle cleared for exit</p>
            <p className="text-[12px] text-green-700 mt-0.5">Review all information below before authorizing gate open</p>
          </div>
        </div>
        <div className="flex items-center gap-2 px-4 py-2.5 bg-green-50 border border-green-200 rounded-xl">
          <CheckCircle size={14} className="text-green-600" />
          <span className="text-[12px] font-bold text-green-700">READY FOR DISPATCH</span>
        </div>
      </div>

      {/* ══════ STEP 1 — CAPTURE ══════ */}
      <div>
        <SectionTitle step="1" label="Plate Capture — ANPR Recognition" />
        <div className="grid grid-cols-3 gap-4">
          <Card>
            <CardHead icon={<Truck size={14} />} title="Recognized Plate" badge="CONFIRMED" badgeColor="green" />
            <div className="px-4 py-4">
              <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Exit Plate</p>
              <p className="font-mono font-bold text-[28px] text-slate-900 tracking-[0.15em] mb-3">RJ 14 CV 0002</p>
              <Row label="ANPR Confidence"   value="94%" colored="text-blue-600 font-semibold" mono />
              <Row label="Camera"            value="ANPR-2 — Exit Lane" mono />
              <Row label="Capture Time"      value="01:46:08 PM" mono />
              <Row label="Image Quality"     value="Good" colored="text-green-600" />
            </div>
          </Card>
          <Card>
            <CardHead icon={<Clock size={14} />} title="Transaction Match" badge="MATCHED" badgeColor="blue" />
            <div className="px-4 py-4">
              <Row label="Transaction ID"    value="GT-2026-00481" mono />
              <Row label="Match Status"      value="Active Inbound Record" colored="text-green-600" />
              <Row label="Entry Time"        value="09:14 AM — 26 Jan 2026" />
              <Row label="Exit Time"         value="01:46 PM — 26 Jan 2026" />
              <Row label="Time in Yard"      value="4h 32m" colored="text-amber-600 font-semibold" />
            </div>
          </Card>
          <Card>
            <CardHead icon={<Clock size={14} />} title="Exit Gate Context" />
            <div className="px-4 py-4">
              <Row label="Gate"              value="GATE-04 — North Exit" />
              <Row label="Flow Type"         value="Outbound" colored="text-orange-700" />
              <Row label="Security Officer"  value="R. Prasad — Duty Guard" />
              <Row label="Shift"             value="Morning (06:00–14:00)" />
              <Row label="Transporter"       value="ABC Transport Pvt. Ltd." />
            </div>
          </Card>
        </div>
      </div>

      {/* ══════ STEP 2 — RECORDS ══════ */}
      <div>
        <SectionTitle step="2" label="Driver, Vehicle & Material Records" />
        <div className="grid grid-cols-12 gap-4">

          <div className="col-span-3">
            <Card>
              <CardHead icon={<User size={14} />} title="Driver" badge="VERIFIED" badgeColor="green" />
              <div className="px-4 py-4">
                <div className="flex items-center gap-3 mb-3 pb-3 border-b border-slate-100">
                  <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white text-[13px] font-bold flex-shrink-0">RK</div>
                  <div>
                    <p className="text-[14px] font-display font-bold text-slate-900">Rajesh Kumar</p>
                    <p className="text-[10px] text-slate-400">EMP-98341</p>
                  </div>
                </div>
                <Row label="Contact"        value="+91 98765 43210" />
                <Row label="DL Number"      value="RJ-2418-2031-2345" mono />
                <Row label="DL Valid Until" value="12 Mar 2031" colored="text-green-600" />
                <Row label="RFID Pass"      value="RFID-GH-98341" mono />
                <Row label="Blacklist"      value="Clear" colored="text-green-600" />
              </div>
            </Card>
          </div>

          <div className="col-span-3">
            <Card>
              <CardHead icon={<Truck size={14} />} title="Vehicle" badge="AUTHORIZED" badgeColor="green" />
              <div className="px-4 py-4">
                <Row label="Model"          value="Tata 4923.TCX / Prima" />
                <Row label="Category"       value="Heavy Commercial Vehicle" />
                <Row label="Color"          value="White" />
                <Row label="Engine No."     value="TATNG123456789" mono />
                <Row label="Chassis No."    value="MAT447303NRK99210" mono />
                <Row label="Payload Cap."   value="25,000 kg" />
                <Row label="Blacklist"      value="Clear" colored="text-green-600" />
              </div>
            </Card>
          </div>

          <div className="col-span-3">
            <Card>
              <CardHead icon={<Layers size={14} />} title="Material Delivered" badge="CONFIRMED" badgeColor="blue" />
              <div className="px-4 py-4">
                <div className="mb-3 pb-3 border-b border-slate-100">
                  <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Material Type</p>
                  <p className="text-[15px] font-display font-bold text-slate-900">Iron Ore — Grade A</p>
                  <p className="text-[11px] text-blue-600 mt-0.5">Fe 65% · Raw Magnetite</p>
                </div>
                <Row label="Declared Qty."  value="12,000 kg" />
                <Row label="Net Unloaded"   value="11,940 kg" colored="text-green-700 font-semibold" />
                <Row label="Challan No."    value="CDR-2026-00487" mono />
                <Row label="E-Way Bill"     value="EWB-2026-9871234567" mono />
                <Row label="Unloaded At"    value="Blast Furnace Yard 2" />
              </div>
            </Card>
          </div>

          <div className="col-span-3">
            <Card>
              <CardHead icon={<FileText size={14} />} title="Documents" />
              <div className="px-4 py-3">
                <DocPill label="Registration Certificate (RC)"  status="valid" />
                <DocPill label="Insurance Certificate"          status="valid" />
                <DocPill label="Fitness Certificate"            status="verified" />
                <DocPill label="National Permit"                status="expiring" />
                <DocPill label="PUC Certificate"                status="valid" />
                <DocPill label="E-Way Bill"                     status="valid" />
                <DocPill label="Delivery Receipt (Plant)"       status="verified" />
                <DocPill label="Exit Gate Pass"                 status="verified" />
              </div>
            </Card>
          </div>
        </div>
      </div>

      {/* ══════ STEP 3 — WEIGHT ══════ */}
      <div>
        <SectionTitle step="3" label="Weight Comparison — Weighbridge Data" />
        <div className="grid grid-cols-12 gap-4">

          <div className="col-span-4">
            <Card>
              <CardHead icon={<Scale size={14} />} title="Weighbridge Summary" badge="RECORDED" badgeColor="orange" />
              <div className="px-4 py-4">
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div className="text-center p-3 bg-slate-50 rounded-xl">
                    <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Entry Gross</p>
                    <p className="font-mono font-bold text-[18px] text-slate-800">20,450 kg</p>
                  </div>
                  <div className="text-center p-3 bg-amber-50 rounded-xl">
                    <p className="text-[10px] font-bold text-amber-500 tracking-widest uppercase mb-1">Exit Tare</p>
                    <p className="font-mono font-bold text-[18px] text-amber-700">8,510 kg</p>
                  </div>
                </div>
                <div className="px-4 py-3.5 bg-slate-900 rounded-xl mb-4">
                  <p className="text-[9px] font-bold text-slate-400 tracking-widest uppercase mb-0.5">Net Cargo Unloaded</p>
                  <p className="font-mono font-bold text-[24px] text-white leading-none">11,940 <span className="text-[13px] text-slate-400">kg</span></p>
                </div>
                <Row label="Tare Variance"    value="+60 kg (+0.71%)" colored="text-amber-600" mono />
                <Row label="Tolerance Check"  value="PASS (within 1%)" colored="text-green-600" />
                <Row label="Scale ID"         value="WB-02-EXIT" mono />
                <Row label="Exit Slip No."    value="WS-EXIT-2026-00481" mono />
                <Row label="Weighing Time"    value="01:46:22 PM" mono />
              </div>
            </Card>
          </div>

          <div className="col-span-4">
            <Card>
              <CardHead icon={<ClipboardList size={14} />} title="Delivery Challan" badge="VALID" badgeColor="green" />
              <div className="px-4 py-4">
                <div className="mb-3 pb-3 border-b border-slate-100">
                  <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Challan Number</p>
                  <p className="font-mono font-bold text-[17px] text-slate-900">CDR-2026-00487</p>
                </div>
                <Row label="Challan Type"    value="Inward Delivery — Completed" />
                <Row label="Consignor"       value="Apex Logistics Pvt. Ltd." />
                <Row label="Consignee"       value="Bharat Steel Industries Ltd." />
                <Row label="Delivered Qty."  value="12,000 kg" colored="text-green-600 font-semibold" />
                <Row label="LR / GR No."     value="LR-2026-APX-00212" mono />
                <Row label="PO Reference"    value="PO-2026-MN-3341" mono />
                <Row label="Invoice No."     value="INV-2026-00487" mono />
                <Row label="Authorised By"   value="R. Sharma — Manager Ops" />
              </div>
            </Card>
          </div>

          <div className="col-span-4">
            <Card>
              <CardHead icon={<Shield size={14} />} title="Final Exit Checklist" badge="ALL PASSED" badgeColor="green" />
              <div className="px-4 py-3">
                <CheckItem label="Plate Captured & Confirmed"      note="ANPR confidence 94%" />
                <CheckItem label="Inbound Transaction Matched"     note="GT-2026-00481 — active record" />
                <CheckItem label="Driver Identity Verified"        note="DL valid, RFID confirmed" />
                <CheckItem label="Vehicle Authorized"              note="No blacklist match" />
                <CheckItem label="Material Unloaded & Confirmed"   note="Delivery receipt obtained" />
                <CheckItem label="E-Way Bill Valid"                note="EWB-2026-9871234567" />
                <CheckItem label="Exit Tare Recorded"              note="8,510 kg — WB-02-EXIT" />
                <CheckItem label="Weight Variance Acceptable"      note="−60 kg (0.5%) within tolerance" />
                <CheckItem label="Gate Pass Issued"                note="GP-EXIT-2026-00481" />
                <CheckItem label="All Documents Verified"          note="7 of 8 valid, 1 expiring" />
              </div>
            </Card>
          </div>
        </div>
      </div>

      {/* ══════ CONFIRM ══════ */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <div className="flex items-center justify-between gap-6">
          <label className="flex items-start gap-3 cursor-pointer flex-1">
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
          <div className="flex items-center gap-3 flex-shrink-0">
            <button className="flex items-center gap-2 px-5 py-2.5 border border-amber-300 rounded-xl text-[13px] font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 transition">
              <Flag size={14} /> Hold
            </button>
            <button
              onClick={() => navigate('/gate/exit/review')}
              className="flex items-center gap-2 px-5 py-2.5 border border-slate-300 rounded-xl text-[13px] font-medium text-slate-600 hover:bg-slate-50 transition"
            >
              <RotateCcw size={13} /> Back
            </button>
            <button
              disabled={!confirmed}
              onClick={() => {
                if (!confirmed) return;
                const id = 'GT-' + crypto.randomUUID().slice(0, 8).toUpperCase();
                const now = new Date();
                const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
                const exitLabel = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
                const attachedDocs = Object.values(fileNames).filter(Boolean);
                const record: GateTransactionRecord = {
                  id,
                  plate: 'RJ 14 CV 0002',
                  status: 'Exited',
                  statusBadge: 'CLOSED TRANSACTION',
                  flowType: 'Outbound Completed',
                  date: '05 Dec 2026',
                  entryTime: '09:14 AM',
                  exitTime: exitLabel,
                  gate: 'GATE-04',
                  detail: `${matName} · Outbound exit completed`,
                  timeline: [
                    { label: 'Entry Recorded', time: '09:14 AM', done: true },
                    { label: 'Security Check', time: '09:15 AM', done: true },
                    { label: 'Material Rec.', time: '09:16 AM', done: true },
                    { label: 'Weight Captured', time: '09:17 AM', done: true },
                    { label: 'Entry Confirmed', time: '09:18 AM', done: true },
                    { label: 'Exit Initiated', time: exitLabel, done: true },
                    { label: 'Exit Weight', time: exitLabel, done: true },
                    { label: 'Exit Confirmed', time: exitLabel, done: true },
                  ],
                  vehicle: {
                    type: 'Heavy Commercial Trailer',
                    owner: 'ABC Transport Pvt. Ltd.',
                    databaseMatch: 'Active Contractor',
                  },
                  driver: {
                    name: driverName,
                    licenseNo: dlNo,
                    contact: driverMobile,
                  },
                  decision: {
                    badge: 'AUTHORIZED BY OPERATOR',
                    notes: notes || `Driver submitted challan no. ${challanNo}. All exit verification checks passed.`,
                    operator: 'Admin',
                  },
                  evidenceImages: {
                    entry: 'ANPR_CAM_01_IN.PNG',
                    exit: 'ANPR_CAM_04_OUT.PNG',
                  },
                  auditTrail: [
                    { action: 'Exit Confirmed', by: 'Admin', time: hm },
                    { action: 'Weighbridge Out', by: 'SYS_WB4', time: hm },
                    { action: 'ANPR Cam Exit', by: 'SYS_ANPR4', time: hm },
                    { action: 'Weight Verified', by: 'R. Prasad', time: '09:18' },
                  ],
                  material: {
                    declared: matName,
                    challanQty: '12.00 Tons',
                    challanNo,
                    verificationUnit: wbId,
                  },
                  weighbridge: {
                    entryWeight: '20.45 Tons',
                    exitWeight: '8.51 Tons',
                    netDifference: '11.94 Tons (Within Tolerance)',
                    isExactMatch: true,
                  },
                  documents: attachedDocs.length > 0 ? attachedDocs : undefined,
                };
                setTransactionId(id);
                setTransactions(previous => [record, ...previous]);
                log('Exit authorised', id);
                setDispatched(true);
              }}
              className="flex items-center justify-center gap-2 px-8 py-3 bg-green-600 hover:bg-green-700 text-white font-display font-bold text-[14px] tracking-wide rounded-xl transition shadow-md"
            >
              <CheckCircle size={16} /> CONFIRM EXIT &amp; OPEN GATE
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
