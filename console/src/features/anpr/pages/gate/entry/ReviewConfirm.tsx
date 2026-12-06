import { useState } from 'react';
import { useAnpr, useAnprCollection, useAnprField } from '../../../state/AnprProvider';
import { inboundWeight } from '../../../state/weight';
import { useNavigate } from '@/features/anpr/navigation';
import type { GateTransactionRecord } from '../../../state/transactions';
import {
  CheckCircle, Camera, User, Truck, FileText, Scale,
  ClipboardList, MapPin, Clock, Shield, Flag, RotateCcw,
  Package, CreditCard, Receipt,
} from 'lucide-react';
import StepBar from '../../../components/StepBar';

const ENTRY_STEPS = ['Capture', 'Identify & Verify', 'Material / Weight', 'Review & Confirm'];

/* ─── Shared primitives ─────────────────────────────────── */

function SectionTitle({ step, label }: { step: string; label: string }) {
  return (
    <div className="flex items-center gap-3 mb-4">
      <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-[11px] font-bold flex items-center justify-center flex-shrink-0">{step}</span>
      <h2 className="text-[13px] font-display font-bold text-slate-600 tracking-wider uppercase">{label}</h2>
      <div className="flex-1 h-px bg-slate-200" />
    </div>
  );
}

function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col ${className}`}>
      {children}
    </div>
  );
}

function CardHead({ icon, title, badge, badgeColor = 'green' }: {
  icon: React.ReactNode; title: string; badge?: string;
  badgeColor?: 'green' | 'blue' | 'amber' | 'red';
}) {
  const cls: Record<string, string> = {
    green: 'bg-green-50 text-green-700 border-green-200',
    blue:  'bg-blue-50 text-blue-700 border-blue-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    red:   'bg-red-50 text-red-700 border-red-200',
  };
  return (
    <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-slate-100 bg-slate-50/60">
      <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center flex-shrink-0 text-slate-500 shadow-sm">{icon}</div>
      <span className="text-[13px] font-display font-bold text-slate-800 flex-1">{title}</span>
      {badge && <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border tracking-wider ${cls[badgeColor]}`}>{badge}</span>}
    </div>
  );
}

function Row({ label, value, colored, mono, highlight }: {
  label: string; value: string; colored?: string; mono?: boolean; highlight?: boolean;
}) {
  return (
    <div className={`flex items-start justify-between gap-2 py-1.5 border-b border-slate-100 last:border-0 ${highlight ? 'bg-slate-50/50' : ''}`}>
      <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase flex-shrink-0">{label}</span>
      <span className={`text-[12px] text-right ${mono ? 'font-mono' : 'font-medium'} ${colored || 'text-slate-800'}`}>{value}</span>
    </div>
  );
}

type DocStatus = 'valid' | 'verified' | 'expiring' | 'expired';
const DOC_STATUS: Record<DocStatus, { label: string; cls: string }> = {
  valid:    { label: 'Valid',         cls: 'bg-green-50 text-green-700 border-green-200' },
  verified: { label: 'Verified',      cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  expiring: { label: 'Expiring Soon', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  expired:  { label: 'Expired',       cls: 'bg-red-50 text-red-700 border-red-200' },
};

function DocPill({ label, status }: { label: string; status: DocStatus }) {
  const s = DOC_STATUS[status];
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0">
      <span className="text-[11px] font-medium text-slate-700">{label}</span>
      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${s.cls}`}>{s.label}</span>
    </div>
  );
}

function CheckItem({ label, ok = true, note }: { label: string; ok?: boolean; note?: string }) {
  return (
    <div className="flex items-start gap-2 py-2 border-b border-slate-100 last:border-0">
      <CheckCircle size={14} className={`mt-0.5 flex-shrink-0 ${ok ? 'text-green-600' : 'text-red-500'}`} />
      <div>
        <p className="text-[12px] font-semibold text-slate-700">{label}</p>
        {note && <p className="text-[10px] text-slate-400 mt-0.5">{note}</p>}
      </div>
    </div>
  );
}

/* ─── Main component ────────────────────────────────────── */

export default function ReviewConfirm() {
  const [gross] = useAnprField('entry.gross', '20,450');
  const [tare] = useAnprField('entry.tare', '8,450');
  const [notes] = useAnprField('entry.notes', 'All tie-down straps secured. Tarpaulin cover in place. Seal intact — SL-2026-04871.');
  const weight = inboundWeight(gross, tare);
  const { log } = useAnpr();
  const [, setTransactions] = useAnprCollection<GateTransactionRecord>('transactions', []);
  const [transactionId, setTransactionId] = useState('');
  const navigate = useNavigate();
  const [confirmed, setConfirmed] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  if (showSuccess) {
    return (
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-8 text-center">
          <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
            <CheckCircle size={32} className="text-green-600" />
          </div>
          <h2 className="text-[22px] font-display font-bold text-slate-900 mb-2">Vehicle Entry Authorized</h2>
          <p className="text-[13px] text-slate-500 mb-6">Gate pass issued. Transaction logged successfully.</p>
          <div className="text-left space-y-2 mb-6 bg-slate-50 rounded-xl p-4">
            {[
              ['Transaction ID', transactionId || 'GT-2026-00481'],
              ['Vehicle Plate',  'RJ 14 CV 0002'],
              ['Driver',         'Rajesh Kumar'],
              ['Entry Time',     '09:14 AM — 05 Dec 2026'],
              ['Material',       'Iron Ore — 12,000 kg'],
              ['Net Weight',     `${weight.netKg?.toLocaleString('en-IN') ?? '—'} kg`],
              ['Decision',       'AUTHORIZED'],
            ].map(([l, v]) => (
              <div key={l} className="flex justify-between text-[12px]">
                <span className="text-slate-400 font-mono text-[10px] tracking-wider">{l}</span>
                <span className={`font-semibold ${v === 'AUTHORIZED' ? 'text-green-600 font-mono' : 'text-slate-800'}`}>{v}</span>
              </div>
            ))}
          </div>
          <div className="space-y-2.5">
            <button onClick={() => navigate('/gate/entry/capture')} className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-display font-semibold text-[14px] rounded-xl transition">
              START NEW VEHICLE ENTRY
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
      <StepBar steps={ENTRY_STEPS} current={3} />


      {/* ════════════════════════════════════════
          STEP 1 — CAPTURE
      ════════════════════════════════════════ */}
      <div>
        <SectionTitle step="1" label="Plate Capture — ANPR Recognition" />
        <div className="grid grid-cols-3 gap-4 items-stretch">

          <Card className="h-full">
            <CardHead icon={<Camera size={14} />} title="Recognized Plate" badge="CONFIRMED" badgeColor="green" />
            <div className="px-4 py-4 flex-1">
              <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Number Plate</p>
              <p className="font-mono font-bold text-[28px] text-slate-900 tracking-[0.15em] mb-4">RJ 14 CV 0002</p>
              <Row label="ANPR Confidence"  value="92%" colored="text-blue-600 font-semibold" mono />
              <Row label="Image Quality"    value="Good" colored="text-green-600" />
              <Row label="Camera"           value="ANPR-1 — GATE-04" mono />
              <Row label="Capture Time"     value="09:14:02 AM" mono />
            </div>
          </Card>

          <Card className="h-full">
            <CardHead icon={<Truck size={14} />} title="Database Match" badge="FOUND" badgeColor="blue" />
            <div className="px-4 py-4 flex-1">
              <Row label="Match Status"     value="Found in DB" colored="text-green-600" />
              <Row label="Vehicle Category" value="Heavy Commercial Vehicle" />
              <Row label="Transporter"      value="ABC Transport Pvt. Ltd." />
              <Row label="Authorization"    value="Active / Authorized" colored="text-green-600" />
              <Row label="Blacklist"        value="Clear — No Flags" colored="text-green-600" />
            </div>
          </Card>

          <Card className="h-full">
            <CardHead icon={<Clock size={14} />} title="Entry Context" />
            <div className="px-4 py-4 flex-1">
              <Row label="Purpose"          value="Material Delivery" />
              <Row label="Entry Gate"       value="GATE-04 (North Entry)" />
              <Row label="Security Officer" value="R. Prasad — Duty Guard" />
              <Row label="Shift"            value="Morning Shift (06:00–14:00)" />
              <Row label="Registered Vendor" value="Apex Logistics Pvt. Ltd." />
            </div>
          </Card>
        </div>
      </div>

      {/* ════════════════════════════════════════
          STEP 2 — IDENTIFY & VERIFY
      ════════════════════════════════════════ */}
      <div>
        <SectionTitle step="2" label="Identify & Verify — Driver, Vehicle & Documents" />
        <div className="grid grid-cols-12 gap-4 items-stretch">

          {/* Driver */}
          <div className="col-span-3 flex flex-col">
            <Card className="h-full">
              <CardHead icon={<User size={14} />} title="Driver Identity" badge="VERIFIED" badgeColor="green" />
              <div className="px-4 py-4 flex-1">
                <div className="flex items-center gap-3 mb-4 pb-3 border-b border-slate-100">
                  <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white text-[13px] font-bold flex-shrink-0">RK</div>
                  <div>
                    <p className="text-[14px] font-display font-bold text-slate-900">Rajesh Kumar</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">ID: EMP-98341</p>
                    <span className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded-full bg-green-50 border border-green-200 text-[9px] font-bold text-green-700">
                      <CheckCircle size={8} /> ACTIVE OPERATOR
                    </span>
                  </div>
                </div>
                <Row label="Contact"        value="+91 98765 43210" />
                <Row label="Alt. Contact"   value="+91 91234 56789" />
                <Row label="Address"        value="Sector 7, Jaipur" />
                <Row label="Vendor"         value="ABC Transport Pvt. Ltd." />
              </div>
            </Card>
          </div>

          {/* Licence & ID */}
          <div className="col-span-3 flex flex-col">
            <Card className="h-full">
              <CardHead icon={<CreditCard size={14} />} title="Licence & ID Proofs" badge="VALID" badgeColor="green" />
              <div className="px-4 py-4 flex-1">
                <Row label="DL Number"       value="RJ-2418-2031-2345" mono />
                <Row label="DL Valid Until"  value="12 Mar 2031" colored="text-green-600" />
                <Row label="DL Category"     value="HMV / Articulated" />
                <Row label="Govt ID"         value="Aadhaar Card" />
                <Row label="Aadhaar"         value="**** **** 7823" mono />
                <Row label="RFID Pass"       value="RFID-GH-98341" mono />
                <Row label="Blacklist"       value="Clear — No Flags" colored="text-green-600" />
              </div>
            </Card>
          </div>

          {/* Vehicle */}
          <div className="col-span-3 flex flex-col">
            <Card className="h-full">
              <CardHead icon={<Truck size={14} />} title="Vehicle Details" badge="AUTHORIZED" badgeColor="green" />
              <div className="px-4 py-4 flex-1">
                <Row label="Manufacturer"  value="Tata Motors" />
                <Row label="Model"         value="4923.TCX / Prima HCV" />
                <Row label="Category"      value="Heavy Commercial Vehicle" />
                <Row label="Sub-type"      value="Articulated Trailer" />
                <Row label="Color"         value="White" />
                <Row label="Engine No."   value="TATNG123456789" mono />
                <Row label="Chassis No."  value="MAT447303NRK99210" mono />
                <Row label="Year of Mfg." value="2019" />
                <Row label="Payload Cap." value="25,000 kg" colored="text-slate-900 font-semibold" />
              </div>
            </Card>
          </div>

          {/* Source/Dest */}
          <div className="col-span-3 flex flex-col">
            <Card className="h-full">
              <CardHead icon={<MapPin size={14} />} title="Source & Destination" badge="CONFIRMED" badgeColor="blue" />
              <div className="px-4 py-4 flex-1">
                <div className="mb-3">
                  <div className="flex items-center gap-1.5 mb-1">
                    <div className="w-2.5 h-2.5 rounded-full bg-green-500 flex-shrink-0" />
                    <p className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">Source</p>
                  </div>
                  <p className="text-[12px] font-semibold text-slate-800 ml-4">Sector 4 Extraction Mine, Block B</p>
                  <p className="text-[10px] text-slate-400 ml-4">Rajasthan, India — Zone C</p>
                </div>
                <div className="ml-3 h-4 border-l-2 border-dashed border-slate-200 mb-3" />
                <div>
                  <div className="flex items-center gap-1.5 mb-1">
                    <div className="w-2.5 h-2.5 rounded-full bg-red-500 flex-shrink-0" />
                    <p className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">Destination</p>
                  </div>
                  <p className="text-[12px] font-semibold text-slate-800 ml-4">Blast Furnace Yard 2 — Zone B</p>
                  <p className="text-[10px] text-slate-400 ml-4">Plant Area — Internal</p>
                </div>
                <div className="mt-3 pt-3 border-t border-slate-100">
                  <Row label="Route Permit"   value="RP-RJ-2026-00421" mono />
                  <Row label="Transit Time"   value="2.5 Hours" />
                  <Row label="Movement Type"  value="Inbound Delivery" />
                </div>
              </div>
            </Card>
          </div>

          {/* Vehicle documents — full width row */}
          <div className="col-span-6 flex flex-col">
            <Card className="h-full">
              <CardHead icon={<FileText size={14} />} title="Vehicle Documents" />
              <div className="px-4 py-3 flex-1 grid grid-cols-2 gap-x-8">
                <div>
                  <DocPill label="Registration Certificate (RC)" status="valid" />
                  <DocPill label="Insurance Certificate" status="valid" />
                  <DocPill label="Fitness Certificate" status="verified" />
                </div>
                <div>
                  <DocPill label="National Permit" status="expiring" />
                  <DocPill label="PUC Certificate" status="valid" />
                  <DocPill label="Road Tax Clearance" status="valid" />
                </div>
              </div>
              <div className="mx-4 mb-3 flex items-center gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg">
                <span className="text-[11px] text-amber-700 font-medium">⚠ National Permit expiring in 7 days — notify transporter</span>
              </div>
            </Card>
          </div>

          {/* Security clearance */}
          <div className="col-span-3 flex flex-col">
            <Card className="h-full">
              <CardHead icon={<Shield size={14} />} title="Security Clearance" badge="CLEARED" badgeColor="green" />
              <div className="px-4 py-3 flex-1">
                <CheckItem label="Vehicle Blacklist" note="No active flags" />
                <CheckItem label="Driver Blacklist" note="No active flags" />
                <CheckItem label="Transporter Blacklist" note="No active flags" />
                <CheckItem label="Document Integrity" note="All docs verified" />
                <CheckItem label="Challan / Penalty" note="No pending challans" />
              </div>
            </Card>
          </div>

          {/* Visit history */}
          <div className="col-span-3 flex flex-col">
            <Card className="h-full">
              <CardHead icon={<Clock size={14} />} title="Driver Visit History" />
              <div className="px-4 py-3 flex-1">
                <div className="grid grid-cols-3 gap-2 mb-3">
                  {[
                    { label: 'Total Visits', value: '89',  color: 'text-slate-900' },
                    { label: 'This Month',   value: '14',  color: 'text-slate-900' },
                    { label: 'Incidents',    value: '0',   color: 'text-green-600' },
                  ].map(({ label, value, color }) => (
                    <div key={label} className="text-center p-2 bg-slate-50 rounded-lg">
                      <p className={`text-[18px] font-display font-bold ${color}`}>{value}</p>
                      <p className="text-[9px] text-slate-400 mt-0.5">{label}</p>
                    </div>
                  ))}
                </div>
                <Row label="Last Entry" value="24 Jan 2026" />
                <Row label="Last Exit"  value="24 Jan 2026" />
                <Row label="Avg. TAT"   value="3h 25m" />
              </div>
            </Card>
          </div>
        </div>
      </div>

      {/* ════════════════════════════════════════
          STEP 3 — MATERIAL / WEIGHT
      ════════════════════════════════════════ */}
      <div>
        <SectionTitle step="3" label="Material & Weight — Weighbridge, Challan & Documents" />
        <div className="grid grid-cols-12 gap-4 items-stretch">

          {/* Material info */}
          <div className="col-span-3 flex flex-col">
            <Card className="h-full">
              <CardHead icon={<Package size={14} />} title="Material Information" badge="DECLARED" badgeColor="blue" />
              <div className="px-4 py-4 flex-1">
                <div className="mb-3 pb-3 border-b border-slate-100">
                  <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Material Type</p>
                  <p className="text-[15px] font-display font-bold text-slate-900 leading-snug">Iron Ore — Grade A</p>
                  <p className="text-[11px] text-blue-600 mt-0.5">Fe Content: 65% (High Grade)</p>
                </div>
                <Row label="Sub-category"    value="Raw Magnetite Ore" />
                <Row label="Declared Qty."   value="12,000 kg" colored="text-slate-900 font-semibold" />
                <Row label="Unit"            value="Kilogram (kg)" />
                <Row label="Commodity Code" value="MCM-FE-GRA-001" mono />
                <Row label="Hazardous?"      value="No" colored="text-green-600" />
                <Row label="Packaging"       value="Loose / Bulk (Open)" />
                <Row label="Seal Tag No."    value="SL-2026-04871" mono />
                <Row label="Tarpaulin"       value="Fully Secured" colored="text-green-600" />
                <Row label="Oversize / ODC?" value="No" colored="text-green-600" />
              </div>
            </Card>
          </div>

          {/* Weighbridge */}
          <div className="col-span-3 flex flex-col">
            <Card className="h-full">
              <CardHead icon={<Scale size={14} />} title="Weighbridge Reading" badge="RECORDED" badgeColor="blue" />
              <div className="px-4 py-4 flex-1">
                <div className="mb-4 pb-4 border-b border-slate-100">
                  <div className="flex items-end justify-between mb-3">
                    <div>
                      <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Gross Weight</p>
                      <p className="font-mono font-bold text-[22px] text-slate-900">{gross} <span className="text-[13px] text-slate-400">kg</span></p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Tare Weight</p>
                      <p className="font-mono font-bold text-[22px] text-slate-500">{tare} <span className="text-[13px] text-slate-400">kg</span></p>
                    </div>
                  </div>
                  <div className="px-3 py-3 bg-slate-900 rounded-xl">
                    <p className="text-[9px] font-bold text-slate-400 tracking-widest uppercase mb-0.5">Net Payload (Gross − Tare)</p>
                    <p className="font-mono font-bold text-[26px] text-white leading-none">{weight.netKg?.toLocaleString('en-IN') ?? '—'} <span className="text-[14px] text-slate-400">kg</span></p>
                  </div>
                </div>
                <Row label="Scale ID"         value="WB-GATE04-01" mono />
                <Row label="Weighing Time"    value="09:14:38 AM" mono />
                <Row label="Slip No."         value="WS-GATE04-00874" mono />
                <Row label="Calibration"      value="15 Jan 2026 — Valid" colored="text-green-600" />
                <Row label="Operator ID"      value="OPR-00291" mono />
              </div>
            </Card>
          </div>

          {/* Delivery Challan */}
          <div className="col-span-3 flex flex-col">
            <Card className="h-full">
              <CardHead icon={<ClipboardList size={14} />} title="Delivery Challan" badge="VALID" badgeColor="green" />
              <div className="px-4 py-4 flex-1">
                <div className="mb-3 pb-3 border-b border-slate-100">
                  <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Challan Number</p>
                  <p className="font-mono font-bold text-[17px] text-slate-900">CDR-2026-00487</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">Valid until: 27 Jan 2026</p>
                </div>
                <Row label="Challan Type"    value="Inward Delivery" />
                <Row label="Consignor"       value="Apex Logistics Pvt. Ltd." />
                <Row label="Consignor GSTIN" value="27AAACA1234B1Z5" mono />
                <Row label="Consignee"       value="Bharat Steel Ind. Ltd." />
                <Row label="Consignee GSTIN" value="24AABCB5678D2Z1" mono />
                <Row label="Material"        value="Iron Ore — Grade A" />
                <Row label="Challan Qty."    value="12,000 kg" colored="text-slate-900 font-semibold" />
                <Row label="LR / GR No."     value="LR-2026-APX-00212" mono />
                <Row label="Freight"         value="₹ 28,500 (Pre-paid)" />
                <Row label="PO Reference"    value="PO-2026-MN-3341" mono />
                <Row label="Authorised By"   value="R. Sharma — Mgr Ops" />
              </div>
            </Card>
          </div>

          {/* Material docs */}
          <div className="col-span-3 flex flex-col">
            <Card className="h-full">
              <CardHead icon={<Receipt size={14} />} title="Material Documents" />
              <div className="px-4 py-3 flex-1">
                <DocPill label="E-Way Bill"                    status="valid" />
                <DocPill label="Weighment Slip (Origin Mine)"  status="verified" />
                <DocPill label="Material Test Report (MTR)"    status="valid" />
                <DocPill label="Quarry / Mine License"         status="valid" />
                <DocPill label="Environment Clearance"         status="expiring" />
                <DocPill label="GST E-Invoice"                 status="verified" />
              </div>
              <div className="mx-4 mb-3 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-2">
                <span className="text-[11px] text-amber-700 font-medium">⚠ Environment Clearance expired — notify compliance</span>
              </div>
            </Card>
          </div>

          {/* Guard observations — full width */}
          <div className="col-span-12">
            <Card>
              <CardHead icon={<FileText size={14} />} title="Guard Observations" />
              <div className="px-4 py-3">
                <p className="text-[13px] text-slate-700 bg-slate-50 rounded-lg px-4 py-3 border border-slate-100">
                  {notes}
                </p>
              </div>
            </Card>
          </div>
        </div>
      </div>

      {/* ════════════════════════════════════════
          FINAL CONFIRMATION
      ════════════════════════════════════════ */}
      <div>
        <SectionTitle step="✓" label="Final Authorization" />
        <div className="grid grid-cols-12 gap-4 items-stretch">

          {/* Final checklist */}
          <div className="col-span-4 flex flex-col">
            <Card className="h-full">
              <CardHead icon={<Shield size={14} />} title="Final Security Checklist" badge="ALL PASSED" badgeColor="green" />
              <div className="px-4 py-3 flex-1">
                <CheckItem label="Plate Captured & Confirmed" note="ANPR confidence 92%" />
                <CheckItem label="Vehicle Authorized" note="Active contractor — ABC Transport" />
                <CheckItem label="Driver Verified" note="DL valid, Aadhaar verified, no flags" />
                <CheckItem label="Transporter Cleared" note="No blacklist match" />
                <CheckItem label="Vehicle Documents Valid" note="5 of 6 valid — 1 expiring soon" />
                <CheckItem label="Material Declaration Verified" note="Iron Ore Grade A — 12,000 kg" />
                <CheckItem label="Delivery Challan Valid" note="CDR-2026-00487 verified" />
                <CheckItem label="E-Way Bill Attached" note="EWB-2026-9871234567" />
                <CheckItem label="Weighbridge Reading Recorded" note={`Net: ${weight.netKg?.toLocaleString('en-IN') ?? '—'} kg — WS-GATE04-00874`} />
                <CheckItem label="No Challan / Penalty Pending" note="Clean record" />
              </div>
            </Card>
          </div>

          {/* Transaction summary */}
          <div className="col-span-5 flex flex-col">
            <Card className="h-full">
              <CardHead icon={<ClipboardList size={14} />} title="Transaction Summary" />
              <div className="px-4 py-4 flex-1 grid grid-cols-2 gap-x-8">
                <div>
                  <Row label="Transaction ID"   value="GT-2026-00481" mono />
                  <Row label="Gate"              value="GATE-04 — North Entry" />
                  <Row label="Vehicle Plate"     value="RJ 14 CV 0002" mono />
                  <Row label="Driver"            value="Rajesh Kumar" />
                </div>
                <div>
                  <Row label="Transporter"       value="ABC Transport Pvt. Ltd." />
                  <Row label="Material"          value="Iron Ore — Grade A" />
                  <Row label="Net Weight"        value={`${weight.netKg?.toLocaleString('en-IN') ?? '—'} kg`} colored="text-slate-900 font-semibold" />
                  <Row label="Gross Weight"      value={`${gross} kg`} />
                  <Row label="Tare Weight"       value={`${tare} kg`} />
                  <Row label="Challan No."       value="CDR-2026-00487" mono />
                  <Row label="PO Reference"      value="PO-2026-MN-3341" mono />
                </div>
              </div>
              <div className="mx-4 mb-4 px-4 py-3 bg-green-50 border border-green-200 rounded-xl flex items-center gap-3">
                <CheckCircle size={18} className="text-green-600 flex-shrink-0" />
                <div>
                  <p className="text-[13px] font-semibold text-green-800">Authorized for Entry</p>
                  <p className="text-[11px] text-green-700 mt-0.5">All validations completed — vehicle cleared to proceed inbound</p>
                </div>
              </div>
            </Card>
          </div>

          {/* Confirm panel */}
          <div className="col-span-3">
            <Card className="h-full">
              <CardHead icon={<CheckCircle size={14} />} title="Guard Confirmation" />
              <div className="px-4 py-4 flex flex-col gap-4 h-full">
                <div>
                  <p className="text-[11px] text-slate-500 mb-3 leading-relaxed">
                    By confirming, you acknowledge that all information displayed across Steps 1–3 has been physically verified and is accurate.
                  </p>
                  <div className="space-y-2.5">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} className="w-4 h-4 accent-blue-600 mt-0.5 flex-shrink-0" />
                      <span className="text-[12px] text-slate-700 font-medium">I confirm all displayed information is reviewed and accurate.</span>
                    </label>
                  </div>
                </div>

                <div className="space-y-2.5 mt-auto">
                  <button
                    onClick={() => {
                      if (!confirmed || !weight.valid) return;
                      const id = 'GT-' + crypto.randomUUID().slice(0, 8).toUpperCase();
                      const now = new Date();
                      const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
                      const timeLabel = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
                      const record: GateTransactionRecord = {
                        id,
                        plate: 'RJ 14 CV 0002',
                        status: 'Inside',
                        statusBadge: 'ACTIVE INSIDE YARD',
                        flowType: 'Inbound',
                        date: '05 Dec 2026',
                        entryTime: timeLabel,
                        gate: 'GATE-01',
                        detail: 'Iron Ore — Grade A · Inbound gate authorised',
                        timeline: [
                          { label: 'Entry Recorded', time: timeLabel, done: true },
                          { label: 'Security Check', time: timeLabel, done: true },
                          { label: 'Material Rec.', time: timeLabel, done: true },
                          { label: 'Weight Captured', time: timeLabel, done: true },
                          { label: 'Entry Confirmed', time: timeLabel, done: true },
                          { label: 'Exit Initiated', time: 'Pending', done: false },
                          { label: 'Exit Weight', time: 'Pending', done: false },
                          { label: 'Exit Confirmed', time: 'Pending', done: false },
                        ],
                        vehicle: {
                          type: 'Heavy Commercial Trailer',
                          owner: 'ABC Transport Pvt. Ltd.',
                          databaseMatch: 'Active Contractor',
                        },
                        driver: {
                          name: 'Rajesh Kumar',
                          licenseNo: 'RJ-2418-2031-2345',
                          contact: '+91 98765 43210',
                        },
                        decision: {
                          badge: 'AUTHORIZED BY OPERATOR',
                          notes,
                          operator: 'Admin',
                        },
                        evidenceImages: {
                          entry: 'ANPR_CAM_01_IN.PNG',
                          exit: 'PENDING_EXIT_CAPTURE',
                        },
                        auditTrail: [
                          { action: 'Entry Confirmed', by: 'Admin', time: hm },
                          { action: 'Weight Verified', by: 'SYS_WB1', time: hm },
                          { action: 'ANPR Cam Entry', by: 'SYS_ANPR1', time: hm },
                        ],
                        material: {
                          declared: 'Iron Ore — Grade A',
                          challanQty: `${((weight.netKg ?? 12000) / 1000).toFixed(2)} Tons`,
                          challanNo: 'CDR-2026-00487',
                          verificationUnit: 'WEIGHBRIDGE-01',
                        },
                        weighbridge: {
                          entryWeight: `${((Number(gross.replace(/,/g, '')) || 20450) / 1000).toFixed(2)} Tons`,
                          exitWeight: 'Pending exit',
                          netDifference: `${((weight.netKg ?? 12000) / 1000).toFixed(2)} Tons declared`,
                          isExactMatch: true,
                        },
                      };
                      setTransactionId(id);
                      setTransactions(previous => [record, ...previous]);
                      log('Entry authorised', id);
                      setShowSuccess(true);
                    }}
                    disabled={!confirmed || !weight.valid}
                    className="w-full flex items-center justify-center gap-2 py-3 bg-green-600 hover:bg-green-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-display font-bold text-[14px] tracking-wide rounded-xl transition shadow-md"
                  >
                    <CheckCircle size={15} /> CONFIRM ENTRY
                  </button>
                  <button className="w-full flex items-center justify-center gap-2 py-2.5 border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-700 text-[12px] font-semibold rounded-xl transition">
                    <Flag size={13} /> Hold for Review
                  </button>
                  <button
                    onClick={() => navigate('/gate/entry/material')}
                    className="w-full flex items-center justify-center gap-2 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-500 text-[12px] font-medium rounded-xl transition"
                  >
                    <RotateCcw size={13} /> Back to Material Step
                  </button>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
