import { useNavigate } from '@/features/anpr/navigation';
import { useAnprField } from '../../../state/AnprProvider';
import { inboundWeight } from '../../../state/weight';
import {
  CheckCircle, AlertTriangle, FileText, Flag, Layers, Scale,
  Package, ClipboardList, Gauge,
} from 'lucide-react';
import StepBar from '../../../components/StepBar';

const ENTRY_STEPS = ['Capture', 'Identify & Verify', 'Material / Weight', 'Review & Confirm'];

function CardHeader({ icon, title, badge, badgeColor }: {
  icon: React.ReactNode; title: string; badge?: string; badgeColor?: 'green' | 'blue' | 'amber' | 'red';
}) {
  const colors: Record<string, string> = {
    green: 'bg-green-50 text-green-700 border-green-200',
    blue:  'bg-blue-50 text-blue-700 border-blue-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    red:   'bg-red-50 text-red-700 border-red-200',
  };
  return (
    <div className="flex items-center gap-2.5 px-5 py-3.5 border-b border-slate-100 bg-slate-50/60">
      <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center flex-shrink-0 text-slate-500 shadow-sm">
        {icon}
      </div>
      <h3 className="text-[13px] font-display font-bold text-slate-800 flex-1 tracking-wide">{title}</h3>
      {badge && badgeColor && (
        <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold border tracking-wider ${colors[badgeColor]}`}>{badge}</span>
      )}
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

function SubLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mt-4 mb-2 first:mt-0">{children}</p>
  );
}

type DocStatus = 'valid' | 'verified' | 'expiring' | 'expired';
const DOC_MAP: Record<DocStatus, { label: string; cls: string }> = {
  valid:    { label: 'Valid',         cls: 'bg-green-50 text-green-700 border-green-200' },
  verified: { label: 'Verified',      cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  expiring: { label: 'Expiring Soon', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  expired:  { label: 'Expired',       cls: 'bg-red-50 text-red-700 border-red-200' },
};

function DocRow({ label, docId, expiry, status, note }: {
  label: string; docId: string; expiry: string; status: DocStatus; note?: string;
}) {
  const s = DOC_MAP[status];
  return (
    <div className="flex items-start justify-between gap-3 py-2.5 border-b border-slate-100 last:border-0">
      <div className="flex-1 min-w-0">
        <p className="text-[12px] font-semibold text-slate-700">{label}</p>
        <p className="text-[11px] text-slate-400 font-mono mt-0.5">{docId}</p>
        <p className="text-[10px] text-slate-400 mt-0.5">Valid until: {expiry}</p>
        {note && <p className="text-[10px] text-amber-600 mt-0.5 font-medium">{note}</p>}
      </div>
      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border flex-shrink-0 mt-0.5 ${s.cls}`}>{s.label}</span>
    </div>
  );
}

export default function MaterialWeight() {
  const navigate = useNavigate();
  const [gross, setGross] = useAnprField('entry.gross', '20,450');
  const [tare] = useAnprField('entry.tare', '8,450');
  const [notes, setNotes] = useAnprField('entry.notes', 'All tie-down straps secured. Tarpaulin cover in place. Seal intact — SL-2026-04871.');
  const weight = inboundWeight(gross, tare);

  return (
    <div className="p-6 space-y-5">
      <StepBar steps={ENTRY_STEPS} current={2} />


      {/* ── Main layout: left narrow + right wide ── */}
      <div className="grid grid-cols-12 gap-5">

        {/* ══ COL A (4): Material Info + Load details ══ */}
        <div className="col-span-4 space-y-4">

          {/* Material Information */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <CardHeader icon={<Layers size={15} />} title="Material Information" badge="DECLARED" badgeColor="blue" />
            <div className="px-5 pt-4 pb-2">
              {/* Type highlight */}
              <div className="flex items-start justify-between gap-3 mb-4 pb-4 border-b border-slate-100">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Material Type</p>
                  <p className="text-[17px] font-display font-bold text-slate-900 leading-snug">Iron Ore — Grade A</p>
                  <p className="text-[11px] text-blue-600 font-medium mt-0.5">Fe Content: 65% (High Grade)</p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-[11px] font-bold text-blue-700 flex-shrink-0 mt-1">IRON ORE</span>
              </div>
              <Row label="Sub-category"      value="Raw Magnetite Ore" />
              <Row label="Grade / Quality"   value="Grade A — Fe 65%" />
              <Row label="Declared Qty."     value="12,000 kg" colored="text-slate-900 font-semibold" />
              <Row label="Unit of Measure"   value="Kilogram (kg)" />
              <Row label="Commodity Code"    value="MCM-FE-GRA-001" mono />
              <Row label="Hazardous?"        value="No — Non-hazardous" colored="text-green-600" />
              <Row label="Packaging Type"    value="Loose / Bulk (Open)" />
              <Row label="Seal / Tag No."    value="SL-2026-04871" mono />
            </div>
            <div className="mx-5 mb-4 px-3 py-2.5 bg-green-50 border border-green-200 rounded-lg flex items-center gap-2">
              <CheckCircle size={12} className="text-green-600 flex-shrink-0" />
              <p className="text-[11px] text-green-700 font-medium">Material type matches challan declaration</p>
            </div>
          </div>

          {/* Load & Package */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <CardHeader icon={<Package size={15} />} title="Load & Package Details" badge="CHECKED" badgeColor="green" />
            <div className="px-5 py-4">
              <Row label="Load Type"       value="Loose / Bulk (Open)" />
              <Row label="No. of Units"    value="1 — Full Truck Load" />
              <Row label="Seal Tag No."    value="SL-2026-04871" mono />
              <Row label="Tarpaulin Cover" value="Fully Secured" colored="text-green-600" />
              <Row label="Tie-down Straps" value="Secured (4 straps)" colored="text-green-600" />
              <Row label="Special Handling" value="None Required" />
              <Row label="Oversize / ODC?" value="No" colored="text-green-600" />
            </div>
          </div>
        </div>

        {/* ══ COL B (4): Weighbridge ══ */}
        <div className="col-span-4 space-y-4">

          {/* Live weighbridge instrument */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <CardHeader icon={<Scale size={15} />} title="Weighbridge Reading" badge="LIVE" badgeColor="blue" />
            <div className="px-5 pt-4 pb-5 space-y-4">

              {/* Gross — live */}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-1.5">
                  Gross Weight — Loaded Vehicle <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    aria-label="Gross weight" value={gross} onChange={event => setGross(event.target.value)}
                    className="w-full px-4 py-3 border-2 border-blue-400 bg-blue-50/30 rounded-xl text-[20px] font-mono font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[11px] font-bold text-blue-600 tracking-wider">kg · LIVE</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Live reading — Weighbridge GATE-04 sensor</p>
              </div>

              {/* Tare */}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-1.5">Tare Weight — Empty Vehicle (DB record)</label>
                <div className="relative">
                  <input
                    type="text"
                    aria-label="Tare weight" value={tare}
                    readOnly
                    className="w-full px-4 py-3 border border-slate-200 bg-slate-50 rounded-xl text-[18px] font-mono font-semibold text-slate-500 focus:outline-none"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-slate-400 tracking-wider">kg · DB</span>
                </div>
              </div>

              {/* Net result — prominent */}
              <div className="rounded-xl bg-slate-900 px-5 py-4">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase">Net Payload (Gross − Tare)</p>
                  <Gauge size={14} className="text-slate-500" />
                </div>
                <p className="font-mono font-bold text-[34px] text-white leading-none">
                  {weight.netKg?.toLocaleString('en-IN') ?? '—'} <span className="text-[18px] font-semibold text-slate-400">kg</span>
                </p>
                <p className="text-[11px] text-slate-500 mt-2">{gross} kg − {tare} kg = {weight.netKg?.toLocaleString('en-IN') ?? '—'} kg</p>
                {!weight.valid && <p role="alert" className="text-red-600">Enter a positive gross weight at least equal to the tare weight.</p>}
              </div>

              {/* Weighbridge metadata */}
              <div className="bg-slate-50 rounded-xl px-4 py-3.5 border border-slate-100">
                <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-3">Weighbridge Metadata</p>
                <div className="grid grid-cols-2 gap-x-4 gap-y-0">
                  <Row label="Scale ID"         value="WB-GATE04-01" mono />
                  <Row label="Weighing Time"    value="09:14:38 AM" mono />
                  <Row label="Calibration Date" value="15 Jan 2026" />
                  <Row label="Next Calibration" value="15 Jul 2026" colored="text-green-600" />
                  <Row label="Operator ID"      value="OPR-00291" mono />
                  <Row label="Slip No."         value="WS-GATE04-00874" mono />
                </div>
              </div>

              {/* Guard notes */}
              <div>
                <label className="block text-[10px] font-bold text-slate-500 tracking-wider uppercase mb-1.5">Guard Observations</label>
                <textarea
                  rows={3}
                  aria-label="Guard observations" value={notes} onChange={event => setNotes(event.target.value)}
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl text-[12px] text-slate-700 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition"
                />
              </div>
            </div>
          </div>
        </div>

        {/* ══ COL C (4): Delivery Challan + Material Docs ══ */}
        <div className="col-span-4 space-y-4">

          {/* Delivery Challan */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <CardHeader icon={<ClipboardList size={15} />} title="Delivery Challan" badge="VALID" badgeColor="green" />
            <div className="px-5 pt-4 pb-5">

              {/* Challan ID highlight */}
              <div className="flex items-center justify-between mb-4 pb-4 border-b border-slate-100">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Challan Number</p>
                  <p className="font-mono font-bold text-[20px] text-slate-900">CDR-2026-00487</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Valid Until</p>
                  <p className="text-[13px] font-semibold text-green-700">27 Jan 2026</p>
                </div>
              </div>

              {/* Parties */}
              <SubLabel>Parties Involved</SubLabel>
              <Row label="Challan Type"     value="Inward Delivery — Material" />
              <Row label="Consignor"        value="Apex Logistics Pvt. Ltd." />
              <Row label="Consignor GSTIN"  value="27AAACA1234B1Z5" mono />
              <Row label="Consignor Addr."  value="Plot 22, Jaipur Ind. Area" />
              <Row label="Consignee"        value="Bharat Steel Industries Ltd." />
              <Row label="Consignee GSTIN"  value="24AABCB5678D2Z1" mono />
              <Row label="Consignee Addr."  value="Plant Zone B, Bhilai" />

              {/* Material */}
              <SubLabel>Material & Quantity</SubLabel>
              <Row label="Material Desc."   value="Iron Ore — Grade A, Fe 65%" />
              <Row label="Challan Qty."     value="12,000 kg" colored="text-slate-900 font-semibold" />
              <Row label="PO Reference"     value="PO-2026-MN-3341" mono />

              {/* Transport */}
              <SubLabel>Transport Details</SubLabel>
              <Row label="Transport Mode"   value="Road — Heavy Commercial Vehicle" />
              <Row label="Vehicle No."      value="RJ 14 CV 0002" mono />
              <Row label="Driver Name"      value="Rajesh Kumar" />
              <Row label="LR / GR No."      value="LR-2026-APX-00212" mono />
              <Row label="Freight Charges"  value="₹ 28,500 (Pre-paid)" />

              {/* Auth */}
              <SubLabel>Authorisation</SubLabel>
              <Row label="Challan Date"     value="25 Jan 2026" />
              <Row label="Prepared By"      value="Mohan Verma (Logistics)" />
              <Row label="Authorised By"    value="R. Sharma — Manager Ops" />

              <div className="mt-4 flex items-center gap-2 px-3 py-2.5 bg-green-50 border border-green-200 rounded-lg">
                <CheckCircle size={12} className="text-green-600 flex-shrink-0" />
                <p className="text-[11px] text-green-700 font-medium">Challan cross-verified with invoice and PO</p>
              </div>
            </div>
          </div>

          {/* Material documents */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <CardHeader icon={<FileText size={15} />} title="Material Documents" />
            <div className="px-5 py-4">
              <DocRow label="E-Way Bill"                docId="EWB-2026-9871234567"  expiry="27 Jan 2026"  status="valid" />
              <DocRow label="Weighment Slip (Origin Mine)" docId="WS-MINE-2026-00234"   expiry="N/A"         status="verified" />
              <DocRow label="Material Test Report (MTR)" docId="MTR-2026-FE-00112"    expiry="31 Mar 2026" status="valid" />
              <DocRow label="Quarry / Mine License"     docId="ML-RJ-2024-00889"     expiry="30 Jun 2026" status="valid" />
              <DocRow
                label="Environment Clearance"
                docId="EC-RJ-MIN-2023-441"
                expiry="31 Dec 2025"
                status="expiring"
                note="Renewal pending — flag to compliance"
              />
              <DocRow label="GST E-Invoice"             docId="GSTIN-2026-INV-487"   expiry="N/A"         status="verified" />
              <div className="mt-3 flex items-center gap-2 px-3 py-2.5 bg-amber-50 border border-amber-200 rounded-lg">
                <AlertTriangle size={12} className="text-amber-600 flex-shrink-0" />
                <p className="text-[11px] text-amber-700 font-medium">Environment Clearance expired — notify compliance before unloading</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Footer actions ── */}
      <div className="flex items-center gap-3 pt-1">
        <button
          onClick={() => navigate('/gate/entry/verify')}
          className="flex items-center gap-2 px-5 py-2.5 border border-slate-300 rounded-xl text-[13px] font-medium text-slate-600 hover:bg-slate-50 transition"
        >
          ← Back to Verify
        </button>
        <button className="flex items-center gap-2 px-5 py-2.5 border border-amber-300 rounded-xl text-[13px] font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 transition">
          <Flag size={14} /> Flag Material Issue
        </button>
        <button
          disabled={!weight.valid} onClick={() => { if (weight.valid) navigate('/gate/entry/review'); }}
          className="flex-1 flex items-center justify-center gap-2 py-3 bg-green-600 hover:bg-green-700 text-white font-display font-semibold text-[14px] tracking-wide rounded-xl transition shadow-md"
        >
          <CheckCircle size={15} /> MATERIAL VERIFIED — PROCEED TO REVIEW →
        </button>
      </div>
    </div>
  );
}
