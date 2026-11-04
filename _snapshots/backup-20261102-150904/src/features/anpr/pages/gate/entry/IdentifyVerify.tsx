import { useNavigate } from '@/features/anpr/navigation';
import {
  CheckCircle, AlertTriangle, FileText, Flag, User, Truck,
  MapPin, CreditCard, Shield, Layers, Receipt,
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
    <div className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
      <span className="text-[10px] font-bold text-slate-400 tracking-widest uppercase flex-shrink-0 mr-3">{label}</span>
      <span className={`text-[12px] text-right ${mono ? 'font-mono' : 'font-medium'} ${colored || 'text-slate-800'}`}>{value}</span>
    </div>
  );
}

type DocStatus = 'valid' | 'verified' | 'expiring' | 'expired';
const DOC_STATUS_MAP: Record<DocStatus, { label: string; cls: string }> = {
  valid:    { label: 'Valid',         cls: 'bg-green-50 text-green-700 border-green-200' },
  verified: { label: 'Verified',      cls: 'bg-blue-50 text-blue-700 border-blue-200' },
  expiring: { label: 'Expiring Soon', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  expired:  { label: 'Expired',       cls: 'bg-red-50 text-red-700 border-red-200' },
};

function DocRow({ label, docId, expiry, status }: { label: string; docId: string; expiry: string; status: DocStatus }) {
  const s = DOC_STATUS_MAP[status];
  return (
    <div className="flex items-center gap-3 py-2.5 border-b border-slate-100 last:border-0">
      <div className="flex-1 min-w-0">
        <p className="text-[12px] font-semibold text-slate-700 truncate">{label}</p>
        <p className="text-[10px] text-slate-400 font-mono mt-0.5">{docId}</p>
        <p className="text-[10px] text-slate-400 mt-0.5">Expiry: {expiry}</p>
      </div>
      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border flex-shrink-0 ${s.cls}`}>{s.label}</span>
    </div>
  );
}

function AlertBanner({ type, text }: { type: 'warn' | 'ok'; text: string }) {
  return type === 'warn' ? (
    <div className="flex items-center gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg">
      <AlertTriangle size={12} className="text-amber-600 flex-shrink-0" />
      <p className="text-[11px] text-amber-700 font-medium">{text}</p>
    </div>
  ) : (
    <div className="flex items-center gap-2 px-3 py-2 bg-green-50 border border-green-200 rounded-lg">
      <CheckCircle size={12} className="text-green-600 flex-shrink-0" />
      <p className="text-[11px] text-green-700 font-medium">{text}</p>
    </div>
  );
}

export default function IdentifyVerify() {
  const navigate = useNavigate();

  return (
    <div className="p-6 space-y-4">
      <StepBar steps={ENTRY_STEPS} current={1} />

      {/* ── ROW 1: Driver Identity | Vehicle Details | Document Verification ── */}
      <div className="grid grid-cols-3 gap-4 items-stretch">

        {/* Driver Identity */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <CardHeader icon={<User size={13} />} title="Driver Identity" badge="VERIFIED" badgeColor="green" />
          <div className="flex-1 p-5">
            <div className="flex items-center gap-4 mb-5 pb-4 border-b border-slate-100">
              <div className="w-14 h-14 rounded-xl bg-blue-600 flex items-center justify-center text-white text-[18px] font-bold flex-shrink-0">RK</div>
              <div>
                <p className="text-[16px] font-display font-bold text-slate-900 leading-tight">Rajesh Kumar</p>
                <p className="text-[11px] text-slate-500 mt-0.5">Employee ID: EMP-98341</p>
                <div className="flex gap-1.5 mt-1.5">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-50 border border-green-200 text-[9px] font-bold text-green-700">
                    <CheckCircle size={8} /> ACTIVE
                  </span>
                  <span className="inline-flex px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[9px] font-bold text-blue-700">OPERATOR</span>
                </div>
              </div>
            </div>
            <Row label="Contact No." value="+91 98765 43210" />
            <Row label="Alt. Contact" value="+91 91234 56789" />
            <Row label="Address" value="Sector 7, Jaipur, RJ" />
            <Row label="Assigned Vendor" value="ABC Transport Pvt. Ltd." />
          </div>
        </div>

        {/* Vehicle Details */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <CardHeader icon={<Truck size={13} />} title="Vehicle Details" badge="AUTHORIZED" badgeColor="green" />
          <div className="flex-1 p-5">
            <Row label="Manufacturer" value="Tata Motors" />
            <Row label="Model" value="4923.TCX / Prima HCV" />
            <Row label="Category" value="Heavy Commercial Vehicle" />
            <Row label="Sub-type" value="Articulated Trailer" />
            <Row label="Color" value="White" />
            <Row label="Engine No." value="TATNG123456789" mono />
            <Row label="Chassis No." value="MAT447303NRK99210" mono />
            <Row label="Year of Mfg." value="2019" />
            <Row label="Fuel Type" value="Diesel" />
            <div className="flex gap-2 mt-3 pt-3 border-t border-slate-100">
              <span className="px-2.5 py-1 rounded-full bg-green-50 border border-green-200 text-[10px] font-bold text-green-700">Active Contractor</span>
              <span className="px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-[10px] font-bold text-blue-700">Payload: 25,000 kg</span>
            </div>
          </div>
        </div>

        {/* Vehicle Document Verification */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <CardHeader icon={<FileText size={13} />} title="Vehicle Document Verification" />
          <div className="flex-1 p-5 flex flex-col">
            <div className="flex-1">
              <DocRow label="Registration Certificate (RC)" docId="RC-RJ14-2024-00234" expiry="08 Sep 2029" status="valid" />
              <DocRow label="Insurance Certificate" docId="INS-2024-0098712" expiry="31 Dec 2026" status="valid" />
              <DocRow label="Fitness Certificate" docId="FIT-RJ-24011234" expiry="15 Aug 2026" status="verified" />
              <DocRow label="National Permit" docId="NP-2024-09871" expiry="02 Feb 2026" status="expiring" />
              <DocRow label="PUC Certificate" docId="PUC-RJ-24009871" expiry="10 May 2026" status="valid" />
              <DocRow label="Road Tax Clearance" docId="RT-RJ-2025-00120" expiry="31 Mar 2027" status="valid" />
            </div>
            <div className="mt-3 space-y-2">
              <AlertBanner type="warn" text="National Permit expiring in 7 days — notify transporter" />
              <AlertBanner type="ok" text="No active challans on this vehicle" />
            </div>
          </div>
        </div>
      </div>

      {/* ── ROW 2: Licence & Identity | Transporter & Owner | Invoice & Challan ── */}
      <div className="grid grid-cols-3 gap-4 items-stretch">

        {/* Licence & Identity Proofs */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <CardHeader icon={<CreditCard size={13} />} title="Licence & Identity Proofs" badge="VALID" badgeColor="green" />
          <div className="flex-1 p-5">
            <Row label="DL Number" value="RJ-2418-2031-2345" mono />
            <Row label="DL Validity" value="12 Mar 2031" colored="text-green-600" />
            <Row label="DL Category" value="HMV / Articulated" />
            <Row label="Govt ID Type" value="Aadhaar Card" />
            <Row label="Aadhaar (Last 4)" value="**** **** 7823" mono />
            <Row label="RFID Pass" value="RFID-GH-98341" mono />
            <Row label="Blacklist Status" value="Clear — No Flags" colored="text-green-600" />
          </div>
        </div>

        {/* Transporter & Owner */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <CardHeader icon={<Layers size={13} />} title="Transporter & Owner" badge="VERIFIED" badgeColor="blue" />
          <div className="flex-1 p-5">
            <Row label="Transporter Name" value="ABC Transport Pvt. Ltd." />
            <Row label="Owner Name" value="Suresh Mehta" />
            <Row label="Contact" value="+91 80001 22334" />
            <Row label="Registered Since" value="March 2021" />
            <Row label="Total Vehicles" value="12 registered" />
            <Row label="Blacklist Status" value="Clear" colored="text-green-600" />
          </div>
        </div>

        {/* Invoice & Delivery Challan */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <CardHeader icon={<Receipt size={13} />} title="Invoice & Delivery Challan" badge="VERIFIED" badgeColor="blue" />
          <div className="flex-1 p-5 flex flex-col">
            <div className="flex-1">
              <Row label="Invoice No." value="INV-2026-00487" mono />
              <Row label="Challan No." value="CDR-2026-00487" mono />
              <Row label="Issued By" value="Apex Logistics Pvt. Ltd." />
              <Row label="Issue Date" value="25 Jan 2026" />
              <Row label="Valid Until" value="27 Jan 2026" />
              <Row label="Material Declared" value="Iron Ore — Grade A" />
              <Row label="Declared Quantity" value="12,000 kg" />
              <Row label="PO / Work Order" value="PO-2026-MN-3341" mono />
            </div>
            <div className="mt-3">
              <AlertBanner type="ok" text="Invoice cross-verified with purchase order" />
            </div>
          </div>
        </div>
      </div>

      {/* ── ROW 3: Visit History | Source & Destination | Security Clearance ── */}
      <div className="grid grid-cols-3 gap-4 items-stretch">

        {/* Visit History */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <CardHeader icon={<Shield size={13} />} title="Visit History & Record" />
          <div className="flex-1 p-5">
            <div className="grid grid-cols-3 gap-3 mb-4">
              {[
                { label: 'Total Visits', value: '89',  color: 'text-slate-900' },
                { label: 'This Month',   value: '14',  color: 'text-slate-900' },
                { label: 'Incidents',    value: '0',   color: 'text-green-600' },
              ].map(({ label, value, color }) => (
                <div key={label} className="text-center p-3 bg-slate-50 rounded-xl border border-slate-100">
                  <p className={`text-[22px] font-display font-bold ${color}`}>{value}</p>
                  <p className="text-[10px] text-slate-500 mt-0.5 leading-tight">{label}</p>
                </div>
              ))}
            </div>
            <Row label="Last Entry" value="24 Jan 2026, 08:42 AM" />
            <Row label="Last Exit" value="24 Jan 2026, 03:15 PM" />
            <Row label="Challan / Penalty" value="None" colored="text-green-600" />
          </div>
        </div>

        {/* Source & Destination */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <CardHeader icon={<MapPin size={13} />} title="Source & Destination" badge="CONFIRMED" badgeColor="blue" />
          <div className="flex-1 p-5">
            <div className="mb-4">
              <div className="flex items-center gap-2 mb-1.5">
                <div className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0" />
                <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase">Source Location</p>
              </div>
              <p className="text-[12px] font-semibold text-slate-800 ml-4">Sector 4 Extraction Mine, Block B</p>
              <p className="text-[11px] text-slate-500 ml-4 mt-0.5">Rajasthan, India — Zone C</p>
            </div>
            <div className="ml-3 border-l-2 border-dashed border-slate-200 h-4 mb-4" />
            <div className="mb-4">
              <div className="flex items-center gap-2 mb-1.5">
                <div className="w-2 h-2 rounded-full bg-red-500 flex-shrink-0" />
                <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase">Destination</p>
              </div>
              <p className="text-[12px] font-semibold text-slate-800 ml-4">Blast Furnace Processing Yard 2</p>
              <p className="text-[11px] text-slate-500 ml-4 mt-0.5">Plant Area — Internal Zone B</p>
            </div>
            <div className="pt-3 border-t border-slate-100">
              <Row label="Purpose of Visit" value="Material Delivery — Inbound" />
              <Row label="Est. Transit Time" value="2.5 Hours" />
              <Row label="Gate" value="GATE-04 — North Entry" />
            </div>
          </div>
        </div>

        {/* Security Clearance */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <CardHeader icon={<Shield size={13} />} title="Security Clearance" badge="CLEARED" badgeColor="green" />
          <div className="flex-1 p-5">
            <div className="space-y-1.5">
              {[
                'Vehicle Blacklist',
                'Driver Blacklist',
                'Transporter Blacklist',
                'Document Integrity',
                'Active Penalty / Challan',
              ].map(label => (
                <div key={label} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
                  <span className="text-[12px] font-medium text-slate-700">{label}</span>
                  <div className="flex items-center gap-1.5">
                    <CheckCircle size={13} className="text-green-600" />
                    <span className="text-[11px] font-semibold text-green-600">Clear</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Footer actions */}
      <div className="flex items-center gap-3 pt-1">
        <button onClick={() => navigate('/gate/entry/capture')}
          className="flex items-center gap-2 px-5 py-2.5 border border-slate-300 rounded-xl text-[13px] font-medium text-slate-600 hover:bg-slate-50 transition">
          ← Back to Capture
        </button>
        <button className="flex items-center gap-2 px-5 py-2.5 border border-amber-300 rounded-xl text-[13px] font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 transition">
          <Flag size={14} /> Flag for Review
        </button>
        <button className="flex items-center gap-2 px-5 py-2.5 border border-red-300 rounded-xl text-[13px] font-medium text-red-700 bg-red-50 hover:bg-red-100 transition">
          Deny Entry
        </button>
        <button onClick={() => navigate('/gate/entry/material')}
          className="flex-1 flex items-center justify-center gap-2 py-3 bg-green-600 hover:bg-green-700 text-white font-display font-semibold text-[14px] tracking-wide rounded-xl transition shadow-md">
          <CheckCircle size={15} /> APPROVE &amp; PROCEED TO WEIGHBRIDGE →
        </button>
      </div>
    </div>
  );
}
