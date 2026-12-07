import { useAnpr, useAnprField } from '../../../state/AnprProvider';
import { useNavigate } from '@/features/anpr/navigation';
import {
  CheckCircle, Scale, Flag, RotateCcw, ArrowRight,
  AlertCircle, AlertTriangle, ChevronDown, Truck, User,
  Navigation, Receipt, Building2, Package, ClipboardCheck,
  Clock, ToggleLeft, ToggleRight,
} from 'lucide-react';
import StepBar from '../../../components/StepBar';

const EXIT_STEPS = ['Capture & OCR', 'Driver & Documents', 'Weighbridge', 'Match Transaction', 'Review & Confirm'];

/* ── dropdown options ── */
const VEH_TYPES     = ['Truck — HCV', 'Truck — LCV', 'Trailer / Articulated', 'Tipper', 'Tanker', 'Container Truck', 'Mini Truck', 'Pickup Van'];
const DISPATCH_TYPES = ['Customer Dispatch', 'Inter-Plant Transfer', 'Return to Vendor', 'Scrap Disposal', 'Job Work', 'Sample / Trial', 'Loan / Demo'];
const SOURCES        = ['Main Plant Warehouse', 'Finished Goods Store', 'Raw Material Yard', 'Scrap Yard', 'Production Floor', 'Dispatch Bay', 'Cold Storage'];
const DESTINATIONS   = ['ABC Industries — Pune', 'XYZ Metals — Mumbai', 'Central Warehouse — Delhi', 'Branch Office — Bengaluru', 'Customer Site — Chennai', 'Vendor Returns', 'Port — JNPT'];
const UNITS          = ['Kg', 'Metric Ton (MT)', 'Nos.', 'Litres', 'Bags', 'Boxes', 'Drums', 'Pallets', 'Bundles'];
const WEIGHT_UNITS   = ['kg', 'Metric Ton (MT)'];
const WB_IDS         = ['WB-01', 'WB-02', 'WB-03', 'WB-04'];
const TOLERANCE_OPTS = ['±50 kg', '±100 kg', '±200 kg', '±500 kg', '±0.5%', '±1%', '±2%'];

/* ── shared primitives ── */
function SectionCard({ icon, title, done, children }: { icon: React.ReactNode; title: string; done?: boolean; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="flex items-center gap-2.5 px-5 py-3.5 border-b border-slate-100 bg-slate-50/60">
        <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center flex-shrink-0 text-slate-500 shadow-sm">{icon}</div>
        <span className="text-[13px] font-display font-bold text-slate-800 flex-1">{title}</span>
        {done && <CheckCircle size={14} className="text-green-500" />}
      </div>
      <div className="px-5 py-4">{children}</div>
    </div>
  );
}

function Row2({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-4">{children}</div>;
}
function Row3({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-3 gap-4">{children}</div>;
}
function Row4({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-4 gap-4">{children}</div>;
}

function F({ label, children, req }: { label: string; children: React.ReactNode; req?: boolean }) {
  return (
    <div>
      <label className="block text-[10px] font-bold text-slate-500 tracking-widest uppercase mb-1.5">
        {label}{req && <span className="text-red-400 ml-0.5">*</span>}
      </label>
      {children}
    </div>
  );
}

function Inp({ value, onChange, placeholder, mono, type = 'text', disabled, className = '' }: {
  value: string; onChange?: (v: string) => void; placeholder?: string;
  mono?: boolean; type?: string; disabled?: boolean; className?: string;
}) {
  return (
    <input type={type} value={value} onChange={e => onChange?.(e.target.value)} placeholder={placeholder} disabled={disabled}
      className={`w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[12px] text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-orange-400/40 focus:border-orange-400 transition disabled:bg-slate-50 disabled:text-slate-500 ${mono ? 'font-mono' : ''} ${className}`}
    />
  );
}

function Sel({ options, value, onChange, placeholder }: { options: string[]; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative">
      <select value={value} onChange={e => onChange(e.target.value)}
        className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[12px] text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-orange-400/40 focus:border-orange-400 transition appearance-none pr-8">
        <option value="">{placeholder || '— Select —'}</option>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
      <ChevronDown size={12} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
    </div>
  );
}

function AutoField({ label, value }: { label: string; value: string }) {
  return (
    <F label={label}>
      <div className="flex items-center gap-2 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl">
        <p className="text-[12px] text-slate-600 flex-1">{value}</p>
        <span className="text-[8px] font-bold text-slate-400 tracking-wider uppercase">Auto</span>
      </div>
    </F>
  );
}

export default function WeightComparison() {
  const navigate = useNavigate();
  const { notify } = useAnpr();

  /* ── Vehicle Details ── */
  const [vehNo]        = useAnprField('exitWeight.vehNo', 'RJ 14 CV 0002');
  const [vehType, setVehType]       = useAnprField('exitWeight.vehType', 'Truck — HCV');
  const [transporter, setTransporter] = useAnprField('exitWeight.transporter', 'ABC Transport Pvt. Ltd.');
  const [rcNo, setRcNo]             = useAnprField('exitWeight.rcNo', 'RC-RJ14-2024-00234');
  const [rcValidity, setRcValidity] = useAnprField('exitWeight.rcValidity', '2029-09-08');
  const [gvw, setGvw]               = useAnprField('exitWeight.gvw', '25000');

  /* ── Driver Details ── */
  const [driverName]   = useAnprField('exitWeight.driverName', 'Rajesh Kumar');
  const [driverMobile, setDriverMobile] = useAnprField('exitWeight.driverMobile', '+91 98765 43210');
  const [dlNo, setDlNo]             = useAnprField('exitWeight.dlNo', 'RJ-2418-2031-2345');
  const [dlValidity, setDlValidity] = useAnprField('exitWeight.dlValidity', '2031-03-12');
  const [driverId, setDriverId]     = useAnprField('exitWeight.driverId', 'EMP-98341');

  /* ── Trip / Dispatch ── */
  const [txnId]        = useAnprField('exitWeight.txnId', 'GT-2026-00481');
  const [dispatchType, setDispatchType] = useAnprField('exitWeight.dispatchType', 'Customer Dispatch');
  const [source, setSource]         = useAnprField('exitWeight.source', 'Main Plant Warehouse');
  const [destination, setDestination] = useAnprField('exitWeight.destination', 'ABC Industries — Pune');
  const [dispatchDt, setDispatchDt] = useAnprField('exitWeight.dispatchDt', '2026-01-26T13:46');
  const [authorizedBy, setAuthorizedBy] = useAnprField('exitWeight.authorizedBy', 'R. Sharma — Manager Ops');

  /* ── Material Details ── */
  const [matName, setMatName]       = useAnprField('exitWeight.matName', 'Steel Coil');
  const [matCode, setMatCode]       = useAnprField('exitWeight.matCode', 'FG-ST-2041');
  const [matDesc, setMatDesc]       = useAnprField('exitWeight.matDesc', '');
  const [hsnCode, setHsnCode]       = useAnprField('exitWeight.hsnCode', '7209');
  const [qty, setQty]               = useAnprField('exitWeight.qty', '20');
  const [unit, setUnit]             = useAnprField('exitWeight.unit', 'Metric Ton (MT)');
  const [batch, setBatch]           = useAnprField('exitWeight.batch', 'BATCH-260828-04');

  /* ── Commercial Reference ── */
  const [soPoRef, setSoPoRef]       = useAnprField('exitWeight.soPoRef', 'SO-2026-0428');
  const [invoiceNo, setInvoiceNo]   = useAnprField('exitWeight.invoiceNo', 'INV-2026-0428');
  const [challanNo, setChallanNo]   = useAnprField('exitWeight.challanNo', 'DC-10452');

  /* ── Party Details ── */
  const [consignorName, setConsignorName] = useAnprField('exitWeight.consignorName', 'Bharat Steel Industries Ltd.');
  const [consigneeName, setConsigneeName] = useAnprField('exitWeight.consigneeName', 'ABC Industries Pvt. Ltd.');
  const [consignorGst, setConsignorGst]   = useAnprField('exitWeight.consignorGst', '27AABCB1234F1Z5');
  const [consigneeGst, setConsigneeGst]   = useAnprField('exitWeight.consigneeGst', '27AACCA5678G1Z3');

  /* ── Weight Details ── */
  const [gross, setGross]           = useAnprField('exitWeight.gross', '');
  const [tare, setTare]             = useAnprField('exitWeight.tare', '');
  const [declared, setDeclared]     = useAnprField('exitWeight.declared', '20000');
  const [weightUnit, setWeightUnit] = useAnprField('exitWeight.weightUnit', 'kg');
  const [wbSlip, setWbSlip]         = useAnprField('exitWeight.wbSlip', 'WB-260828-00142');
  const [wbId, setWbId]             = useAnprField('exitWeight.wbId', 'WB-02');
  const [tolerance, setTolerance]   = useAnprField('exitWeight.tolerance', '±200 kg');
  const [manualWeight, setManualWeight] = useAnprField('exitWeight.manualWeight', false);
  const [manualReason, setManualReason] = useAnprField('exitWeight.manualReason', '');

  /* ── Gate Verification ── */
  const [verif, setVerif] = useAnprField('exitWeight.verif', {
    vehicle: false, driver: false, documents: false, material: false, weight: false,
  });
  const toggleVerif = (k: keyof typeof verif) => setVerif(v => ({ ...v, [k]: !v[k] }));

  /* ── Calculations ── */
  const grossNum    = parseFloat(gross)    || 0;
  const tareNum     = parseFloat(tare)     || 0;
  const declaredNum = parseFloat(declared) || 0;
  const netWeight   = grossNum > 0 && tareNum > 0 ? grossNum - tareNum : null;
  const difference  = netWeight !== null && declaredNum > 0 ? netWeight - declaredNum : null;

  function toleranceKg(): number {
    if (!tolerance) return 200;
    if (tolerance.includes('%')) return declaredNum * (parseFloat(tolerance.replace(/[^0-9.]/g, '')) / 100);
    return parseFloat(tolerance.replace(/[^0-9]/g, ''));
  }
  const tolKg = toleranceKg();
  const withinTol = difference !== null && Math.abs(difference) <= tolKg;
  const weightStatus = netWeight === null ? null : difference === null ? null : withinTol ? 'within' : difference > 0 ? 'over' : 'under';

  /* ── Completeness gates ── */
  const secVehicle  = !!vehType && !!transporter && !!rcNo && !!gvw;
  const secDriver   = !!driverMobile && !!dlNo && !!driverId;
  const secTrip     = !!dispatchType && !!source && !!destination && !!authorizedBy;
  const secMaterial = !!matName && !!matCode && !!qty && !!unit;
  const secCommercial = !!challanNo;
  const secParty    = !!consignorName && !!consigneeName;
  const secWeight   = grossNum > 0 && tareNum > 0 && !!wbSlip && !!wbId;
  const allVerif    = Object.values(verif).every(Boolean);
  const canProceed = secVehicle && secDriver && secTrip && secMaterial && secCommercial && secParty && secWeight && grossNum >= tareNum && allVerif && (!manualWeight || Boolean(manualReason.trim()));

  return (
    <div className="p-6 space-y-5">
      <StepBar steps={EXIT_STEPS} current={2} />


      {/* ── SECTION 1: Vehicle Details ── */}
      <SectionCard icon={<Truck size={14} />} title="Vehicle Details" done={secVehicle}>
        <Row3>
          <AutoField label="Vehicle Number" value={vehNo} />
          <F label="Vehicle Type" req><Sel options={VEH_TYPES} value={vehType} onChange={setVehType} /></F>
          <F label="Transporter Name" req><Inp value={transporter} onChange={setTransporter} placeholder="Transporter company" /></F>
        </Row3>
        <div className="grid grid-cols-3 gap-4 mt-4">
          <F label="RC Number" req><Inp value={rcNo} onChange={setRcNo} placeholder="RC-XXXX-XXXX" mono /></F>
          <F label="RC Validity"><Inp type="date" value={rcValidity} onChange={setRcValidity} /></F>
          <F label="Vehicle Capacity / Permitted GVW (kg)" req><Inp value={gvw} onChange={setGvw} placeholder="e.g. 25000" mono /></F>
        </div>
      </SectionCard>

      {/* ── SECTION 2: Driver Details ── */}
      <SectionCard icon={<User size={14} />} title="Driver Details" done={secDriver}>
        <Row3>
          <AutoField label="Driver Name" value={driverName} />
          <F label="Mobile Number" req><Inp value={driverMobile} onChange={setDriverMobile} placeholder="+91 XXXXX XXXXX" mono /></F>
          <F label="Driver ID" req><Inp value={driverId} onChange={setDriverId} placeholder="EMP / ID number" mono /></F>
        </Row3>
        <div className="grid grid-cols-2 gap-4 mt-4">
          <F label="Driving Licence Number" req><Inp value={dlNo} onChange={setDlNo} placeholder="State-Year-XXXXXXXX" mono /></F>
          <F label="Licence Validity" req><Inp type="date" value={dlValidity} onChange={setDlValidity} /></F>
        </div>
      </SectionCard>

      {/* ── SECTION 3: Trip / Dispatch Details ── */}
      <SectionCard icon={<Navigation size={14} />} title="Trip / Dispatch Details" done={secTrip}>
        <Row4>
          <AutoField label="Transaction ID" value={txnId} />
          <F label="Dispatch Type" req><Sel options={DISPATCH_TYPES} value={dispatchType} onChange={setDispatchType} /></F>
          <F label="Source" req><Sel options={SOURCES} value={source} onChange={setSource} /></F>
          <F label="Destination" req><Sel options={DESTINATIONS} value={destination} onChange={setDestination} /></F>
        </Row4>
        <div className="grid grid-cols-2 gap-4 mt-4">
          <F label="Dispatch Date &amp; Time" req><Inp type="datetime-local" value={dispatchDt} onChange={setDispatchDt} /></F>
          <F label="Authorized By" req><Inp value={authorizedBy} onChange={setAuthorizedBy} placeholder="Name and designation" /></F>
        </div>
      </SectionCard>

      {/* ── SECTION 4: Material Details ── */}
      <SectionCard icon={<Package size={14} />} title="Material Details" done={secMaterial}>
        <Row4>
          <F label="Material Name" req><Inp value={matName} onChange={setMatName} placeholder="Material name" /></F>
          <F label="Material Code / SKU" req><Inp value={matCode} onChange={setMatCode} placeholder="FG-XX-XXXX" mono /></F>
          <F label="HSN Code"><Inp value={hsnCode} onChange={setHsnCode} placeholder="e.g. 7209" mono /></F>
          <F label="Batch / Lot Number"><Inp value={batch} onChange={setBatch} placeholder="BATCH-XXXXXX" mono /></F>
        </Row4>
        <div className="grid grid-cols-3 gap-4 mt-4">
          <div className="col-span-2">
            <F label="Material Description / Specification">
              <textarea rows={2} value={matDesc} onChange={e => setMatDesc(e.target.value)} placeholder="Grade, size, quality, specification…"
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[12px] text-slate-700 resize-none focus:outline-none focus:ring-2 focus:ring-orange-400/40 focus:border-orange-400 transition" />
            </F>
          </div>
          <Row2>
            <F label="Quantity" req><Inp value={qty} onChange={setQty} placeholder="e.g. 20" type="number" mono /></F>
            <F label="Unit (UOM)" req><Sel options={UNITS} value={unit} onChange={setUnit} /></F>
          </Row2>
        </div>
      </SectionCard>

      {/* ── SECTIONS 5 + 6 side-by-side ── */}
      <div className="grid grid-cols-2 gap-5">
        {/* Commercial Reference */}
        <SectionCard icon={<Receipt size={14} />} title="Commercial Reference" done={secCommercial}>
          <div className="space-y-3">
            <F label="Sales / Purchase / STO Order No."><Inp value={soPoRef} onChange={setSoPoRef} placeholder="SO / PO / STO reference" mono /></F>
            <F label="Invoice Number"><Inp value={invoiceNo} onChange={setInvoiceNo} placeholder="INV-XXXX-XXXX" mono /></F>
            <F label="Delivery Challan Number" req><Inp value={challanNo} onChange={setChallanNo} placeholder="DC-XXXXX" mono /></F>
          </div>
        </SectionCard>

        {/* Party Details */}
        <SectionCard icon={<Building2 size={14} />} title="Party Details" done={secParty}>
          <div className="space-y-3">
            <Row2>
              <F label="Consignor Name" req><Inp value={consignorName} onChange={setConsignorName} placeholder="Dispatching party" /></F>
              <F label="Consignor GSTIN"><Inp value={consignorGst} onChange={setConsignorGst} placeholder="27XXXXX" mono /></F>
            </Row2>
            <Row2>
              <F label="Consignee Name" req><Inp value={consigneeName} onChange={setConsigneeName} placeholder="Receiving party" /></F>
              <F label="Consignee GSTIN"><Inp value={consigneeGst} onChange={setConsigneeGst} placeholder="27XXXXX" mono /></F>
            </Row2>
          </div>
        </SectionCard>
      </div>

      {/* ── SECTION 7: Weight Details ── */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex items-center gap-2.5 px-5 py-3.5 border-b border-slate-100 bg-slate-50/60">
          <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center flex-shrink-0 text-slate-500 shadow-sm"><Scale size={14} /></div>
          <span className="text-[13px] font-display font-bold text-slate-800 flex-1">Weight Details</span>
          <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-50 border border-orange-200 text-[10px] font-bold text-orange-700">
            <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse" /> LIVE WEIGHBRIDGE
          </span>
          {secWeight && <CheckCircle size={14} className="text-green-500 ml-2" />}
        </div>
        <div className="px-5 py-5">
          <div className="grid grid-cols-12 gap-5">

            {/* Inputs — left */}
            <div className="col-span-5 space-y-4">
              <Row2>
                <F label="Gross Weight" req>
                  <div className="relative">
                    <input type="number" value={gross} onChange={e => setGross(e.target.value)} placeholder="Vehicle + material"
                      className="w-full border-2 border-slate-300 focus:border-orange-400 rounded-xl px-3 py-3 text-[16px] font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-400/30 transition pr-10" />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-400">{weightUnit.split(' ')[0]}</span>
                  </div>
                </F>
                <F label="Tare Weight" req>
                  <div className="relative">
                    <input type="number" value={tare} onChange={e => setTare(e.target.value)} placeholder="Empty vehicle"
                      className="w-full border-2 border-orange-400 bg-orange-50/20 rounded-xl px-3 py-3 text-[16px] font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-400/30 transition pr-10" />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-orange-500">{weightUnit.split(' ')[0]}</span>
                  </div>
                </F>
              </Row2>
              <Row3>
                <F label="Declared Weight"><div className="relative"><input type="number" value={declared} onChange={e => setDeclared(e.target.value)} placeholder="From dispatch doc"
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[12px] font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-400/30 focus:border-orange-400 transition pr-10" />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] font-bold text-slate-400">{weightUnit.split(' ')[0]}</span></div>
                </F>
                <F label="Weight Unit"><Sel options={WEIGHT_UNITS} value={weightUnit} onChange={setWeightUnit} /></F>
                <F label="Tolerance"><Sel options={TOLERANCE_OPTS} value={tolerance} onChange={setTolerance} /></F>
              </Row3>
              <Row2>
                <F label="Weighbridge ID" req><Sel options={WB_IDS} value={wbId} onChange={setWbId} /></F>
                <F label="Weighbridge Slip No." req><Inp value={wbSlip} onChange={setWbSlip} placeholder="WB-XXXXXX" mono /></F>
              </Row2>
              <Row2>
                <AutoField label="Weighment Date &amp; Time" value="Auto — 26 Jan 2026, 01:46 PM" />
                <AutoField label="Weighbridge Operator" value="Auto — R. Prasad (logged in)" />
              </Row2>
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase">Manual Weight Entry</p>
                <button onClick={() => setManualWeight(m => !m)} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[10px] font-bold transition ${manualWeight ? 'bg-amber-50 border-amber-300 text-amber-700' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                  {manualWeight ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}
                  {manualWeight ? 'ON' : 'OFF'}
                </button>
              </div>
              {manualWeight && (
                <F label="Manual Entry Reason" req>
                  <Inp value={manualReason} onChange={setManualReason} placeholder="Scale malfunction, offline, etc." />
                </F>
              )}
            </div>

            {/* Computed — right */}
            <div className="col-span-7 space-y-4">
              {/* Net weight result */}
              <div className="grid grid-cols-3 gap-3">
                {([
                  ['Gross Weight',       grossNum > 0 ? `${grossNum.toLocaleString()} ${weightUnit.split(' ')[0]}` : '—', 'bg-slate-50  border-slate-100 text-slate-800'],
                  ['Tare Weight',        tareNum  > 0 ? `${tareNum.toLocaleString()} ${weightUnit.split(' ')[0]}`  : '—', 'bg-orange-50 border-orange-200 text-orange-700'],
                  ['Net Material Weight', netWeight !== null ? `${netWeight.toLocaleString()} ${weightUnit.split(' ')[0]}` : '—', 'bg-slate-900 border-slate-900 text-white'],
                ] as [string, string, string][]).map(([label, val, cls]) => (
                  <div key={label} className={`rounded-xl border px-4 py-4 text-center ${cls}`}>
                    <p className={`text-[9px] font-bold tracking-widest uppercase mb-1.5 ${cls.includes('900') ? 'text-slate-400' : 'text-slate-500'}`}>{label}</p>
                    <p className={`font-mono font-bold text-[18px] leading-tight`}>{val}</p>
                  </div>
                ))}
              </div>

              {/* Formula */}
              {netWeight !== null && (
                <p className="text-center text-[11px] font-mono text-slate-500">
                  <span className="text-slate-700 font-bold">{grossNum.toLocaleString()}</span> − <span className="text-orange-600 font-bold">{tareNum.toLocaleString()}</span> = <span className="text-slate-900 font-bold">{netWeight.toLocaleString()} {weightUnit.split(' ')[0]}</span>
                </p>
              )}

              {/* Comparison */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="grid grid-cols-4 divide-x divide-slate-100 bg-slate-50">
                  {([
                    ['Declared Weight',   declaredNum > 0 ? `${declaredNum.toLocaleString()}` : '—'],
                    ['Actual Net Weight', netWeight !== null ? `${netWeight.toLocaleString()}` : '—'],
                    ['Difference',        difference !== null ? `${difference > 0 ? '+' : ''}${difference.toLocaleString()}` : '—'],
                    ['Tolerance',         `± ${tolKg.toLocaleString()}`],
                  ] as [string, string][]).map(([l, v], i) => (
                    <div key={l} className="px-3 py-3 text-center">
                      <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">{l}</p>
                      <p className={`font-mono font-bold text-[14px] ${i === 2 && difference !== null ? (withinTol ? 'text-green-700' : 'text-red-600') : 'text-slate-700'}`}>{v} {v !== '—' ? weightUnit.split(' ')[0] : ''}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Status */}
              <div className={`flex items-center justify-between px-4 py-3.5 rounded-xl border ${weightStatus === 'within' ? 'bg-green-50 border-green-200' : weightStatus ? 'bg-red-50 border-red-200' : 'bg-slate-50 border-slate-100'}`}>
                <div>
                  <p className="text-[9px] font-bold text-slate-400 tracking-widest uppercase mb-0.5">Weight Status</p>
                  <p className={`font-display font-bold text-[15px] ${weightStatus === 'within' ? 'text-green-700' : weightStatus ? 'text-red-700' : 'text-slate-400'}`}>
                    {weightStatus === 'within' ? '✓ Within Tolerance'
                      : weightStatus === 'over'  ? '⚠ Overweight — Approval Required'
                      : weightStatus === 'under' ? '⚠ Underweight — Approval Required'
                      : 'Awaiting weight entry…'}
                  </p>
                </div>
                {weightStatus === 'within' && <CheckCircle size={24} className="text-green-600" />}
                {(weightStatus === 'over' || weightStatus === 'under') && <AlertTriangle size={24} className="text-red-500" />}
              </div>

              {/* Variance bar */}
              {difference !== null && declaredNum > 0 && (
                <div className="bg-slate-50 rounded-xl border border-slate-100 px-4 py-3">
                  <div className="flex justify-between mb-1.5">
                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Variance Meter</p>
                    <p className={`text-[10px] font-mono font-bold ${withinTol ? 'text-green-600' : 'text-red-600'}`}>{((Math.abs(difference) / declaredNum) * 100).toFixed(2)}%</p>
                  </div>
                  <div className="h-2.5 bg-slate-200 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full transition-all duration-500 ${withinTol ? 'bg-green-500' : 'bg-red-500'}`}
                      style={{ width: `${Math.min((Math.abs(difference) / (tolKg * 3)) * 100, 100)}%` }} />
                  </div>
                  <div className="flex justify-between mt-1">
                    <span className="text-[9px] text-slate-400">0</span>
                    <span className="text-[9px] text-green-600 font-bold">Tolerance ±{tolKg.toLocaleString()} {weightUnit.split(' ')[0]}</span>
                    <span className="text-[9px] text-red-400">Exceeded</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── SECTION 8: Gate Verification ── */}
      <SectionCard icon={<ClipboardCheck size={14} />} title="Gate Verification" done={allVerif}>
        <div className="grid grid-cols-5 gap-3 mb-4">
          {([
            ['vehicle',   'Vehicle Verified',   'RC, type, GVW match'],
            ['driver',    'Driver Verified',     'DL valid, ID confirmed'],
            ['documents', 'Documents Verified',  'All required docs present'],
            ['material',  'Material Verified',   'Challan, PO, HSN checked'],
            ['weight',    'Weight Verified',     'Weighbridge slip obtained'],
          ] as [keyof typeof verif, string, string][]).map(([k, label, note]) => (
            <label key={k} className={`flex flex-col items-center gap-2 p-3.5 rounded-xl border cursor-pointer transition text-center ${verif[k] ? 'bg-green-50 border-green-200' : 'bg-slate-50 border-slate-100 hover:border-orange-300'}`}>
              <input type="checkbox" checked={verif[k]} onChange={() => toggleVerif(k)} className="w-4 h-4 accent-green-600" />
              {verif[k] ? <CheckCircle size={18} className="text-green-600" /> : <AlertCircle size={18} className="text-slate-300" />}
              <p className={`text-[11px] font-bold ${verif[k] ? 'text-green-800' : 'text-slate-600'}`}>{label}</p>
              <p className={`text-[9px] ${verif[k] ? 'text-green-600' : 'text-slate-400'}`}>{note}</p>
            </label>
          ))}
        </div>
      </SectionCard>

      {/* ── SECTION 9: System Tracking ── */}
      <SectionCard icon={<Clock size={14} />} title="System Tracking">
        <div className="grid grid-cols-5 gap-4">
          {([
            ['Created By',    'R. Prasad — Gate Operator'],
            ['Created Time',  '26 Jan 2026, 01:46 PM'],
            ['Updated By',    'R. Prasad — Gate Operator'],
            ['Updated Time',  '26 Jan 2026, 01:46 PM'],
            ['Gate Exit Time', '—  (Pending confirmation)'],
          ] as [string, string][]).map(([l, v]) => (
            <div key={l} className="px-3 py-2.5 bg-slate-50 border border-slate-100 rounded-xl">
              <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">{l}</p>
              <p className="text-[11px] font-medium text-slate-700">{v}</p>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* Footer */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm px-5 py-4 flex items-center justify-between gap-4">
        <div>
          {!canProceed && (
            <p className="flex items-center gap-2 text-[12px] text-amber-600">
              <AlertCircle size={13} />
              {!secVehicle ? 'Complete Vehicle Details (type, transporter, RC, GVW)'
                : !secDriver ? 'Complete Driver Details (mobile, DL, driver ID)'
                : !secTrip ? 'Complete Trip / Dispatch Details'
                : !secMaterial ? 'Complete Material Details (name, code, qty, unit)'
                : !secCommercial ? 'Enter Delivery Challan Number'
                : !secParty ? 'Enter Consignor and Consignee names'
                : !secWeight ? 'Enter gross weight, tare weight, weighbridge ID and slip no.'
                : 'Complete all 5 Gate Verification checks'}
            </p>
          )}
          {canProceed && (
            <p className="flex items-center gap-2 text-[12px] text-green-600">
              <CheckCircle size={13} /> All sections complete — ready to match transaction
            </p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/gate/exit/driver')} className="flex items-center gap-2 px-5 py-2.5 border border-slate-300 rounded-xl text-[13px] font-medium text-slate-600 hover:bg-slate-50 transition">
            <RotateCcw size={13} /> Back
          </button>
          <button type="button" onClick={() => notify('Weight issue flagged for supervisor review.', 'warning')} className="flex items-center gap-2 px-5 py-2.5 border border-amber-300 rounded-xl text-[13px] font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 transition">
            <Flag size={14} /> Flag Issue
          </button>
          <button type="button" onClick={() => { if (canProceed) { notify('Weighbridge weights saved.', 'success'); navigate('/gate/exit/review'); } }} disabled={!canProceed}
            className="flex items-center justify-center gap-2 px-8 py-3 bg-orange-600 hover:bg-orange-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-display font-bold text-[14px] tracking-wide rounded-xl transition shadow-md">
            PROCEED TO MATCH TRANSACTION <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
