import { useAnpr, useAnprField } from '../../../state/AnprProvider';
import { useState } from 'react';
import { useNavigate } from '@/features/anpr/navigation';
import {
  User, Search, CheckCircle, Upload, FileText, ChevronDown,
  RotateCcw, ArrowRight, Shield, Clock, X, AlertCircle,
} from 'lucide-react';
import StepBar from '../../../components/StepBar';

const EXIT_STEPS = ['Capture & OCR', 'Driver & Documents', 'Weighbridge', 'Match Transaction', 'Review & Confirm'];

const DRIVERS = [
  { id: 'DRV-001', name: 'Rajesh Kumar',   emp: 'EMP-98341', dl: 'RJ-2418-2031-2345', phone: '+91 98765 43210', rfid: 'RFID-GH-98341', status: 'active', exp: '12 Mar 2031' },
  { id: 'DRV-002', name: 'Suresh Yadav',   emp: 'EMP-72310', dl: 'MH-1420-2029-9812', phone: '+91 87654 32109', rfid: 'RFID-GH-72310', status: 'active', exp: '05 Aug 2029' },
  { id: 'DRV-003', name: 'Anil Mehta',     emp: 'EMP-45601', dl: 'GJ-0812-2027-3344', phone: '+91 76543 21098', rfid: 'RFID-GH-45601', status: 'active', exp: '19 Nov 2027' },
  { id: 'DRV-004', name: 'Prakash Singh',  emp: 'EMP-31290', dl: 'UP-1506-2026-7761', phone: '+91 65432 10987', rfid: 'RFID-GH-31290', status: 'expiring', exp: '02 Feb 2026' },
  { id: 'DRV-005', name: 'Mohan Lal',      emp: 'EMP-58823', dl: 'HR-2211-2030-5598', phone: '+91 54321 09876', rfid: 'RFID-GH-58823', status: 'active', exp: '28 Jun 2030' },
];

type UploadStatus = 'idle' | 'uploading' | 'done';

interface DocSlot {
  key: string;
  label: string;
  required: boolean;
  hint: string;
}

const DOC_SLOTS: DocSlot[] = [
  // Vehicle compliance
  { key: 'rc',          label: 'Vehicle RC',                    required: true,  hint: 'Registration Certificate — every registered vehicle' },
  { key: 'insurance',   label: 'Vehicle Insurance',             required: true,  hint: 'Valid insurance policy copy' },
  { key: 'puc',         label: 'PUC Certificate',               required: true,  hint: 'Pollution Under Control certificate' },
  { key: 'fitness',     label: 'Fitness Certificate',           required: false, hint: 'For commercial vehicles where applicable' },
  { key: 'permit',      label: 'Vehicle Permit',                required: false, hint: 'Commercial / interstate transport permit' },
  // Driver
  { key: 'dl',          label: 'Driving Licence',               required: true,  hint: 'Valid DL of the outbound driver' },
  { key: 'driverid',    label: 'Driver ID Proof',               required: true,  hint: 'Company / site identity card' },
  // Commercial documents
  { key: 'invoice',     label: 'Tax Invoice',                   required: false, hint: 'Required for normal taxable sale / dispatch' },
  { key: 'challan',     label: 'Delivery Challan',              required: true,  hint: 'Movement without immediate sale, job work, transfer' },
  { key: 'eway',        label: 'E-Way Bill',                    required: false, hint: 'When legally applicable (value > threshold)' },
  { key: 'po_so',       label: 'PO / SO / STO',                 required: false, hint: 'Purchase Order, Sales Order, or Stock Transfer Order' },
  { key: 'wbslip',      label: 'Weighbridge Slip',              required: true,  hint: 'Weight proof from weighbridge station' },
  { key: 'gatepass',    label: 'Gate Pass',                     required: true,  hint: 'Final outbound authorization document' },
  { key: 'coa',         label: 'Material Certificate / COA',    required: false, hint: 'Only if material / industry requires it' },
  { key: 'hazmat',      label: 'Hazardous Material Documents',  required: false, hint: 'Only for hazardous goods — MSDS, manifests' },
];


function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden ${className}`}>{children}</div>;
}

function CardHead({ icon, title, badge, note }: { icon: React.ReactNode; title: string; badge?: string; note?: string }) {
  return (
    <div className="flex items-center gap-2.5 px-5 py-3.5 border-b border-slate-100 bg-slate-50/60">
      <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center flex-shrink-0 text-slate-500 shadow-sm">{icon}</div>
      <span className="text-[13px] font-display font-bold text-slate-800 flex-1">{title}</span>
      {note && <span className="text-[10px] text-slate-400">{note}</span>}
      {badge && <span className="px-2 py-0.5 rounded-full text-[9px] font-bold border bg-orange-50 text-orange-700 border-orange-200 tracking-wider">{badge}</span>}
    </div>
  );
}

function DocUploadTile({ slot, status, onUpload, onRemove }: {
  slot: DocSlot;
  status: UploadStatus;
  onUpload: (k: string) => void;
  onRemove: (k: string) => void;
}) {
  return (
    <div className={`rounded-xl border-2 transition-all ${status === 'done' ? 'border-green-300 bg-green-50' : status === 'uploading' ? 'border-orange-300 bg-orange-50' : 'border-dashed border-slate-200 hover:border-orange-300 hover:bg-orange-50/40'}`}>
      <div className="px-3 py-3">
        <div className="flex items-start justify-between gap-1.5 mb-1.5">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <p className="text-[11px] font-semibold text-slate-800 leading-tight">{slot.label}</p>
              {slot.required
                ? <span className="text-[8px] font-bold text-red-500 tracking-wider flex-shrink-0">REQ</span>
                : <span className="text-[8px] font-bold text-slate-400 tracking-wider flex-shrink-0">OPT</span>}
            </div>
            <p className="text-[9px] text-slate-400 mt-0.5 leading-tight">{slot.hint}</p>
          </div>
          {status === 'done' && <CheckCircle size={14} className="text-green-600 flex-shrink-0" />}
        </div>
        {status === 'idle' && (
          <button onClick={() => onUpload(slot.key)} className="w-full mt-1.5 flex items-center justify-center gap-1.5 py-2 border border-dashed border-slate-300 rounded-lg hover:border-orange-400 hover:bg-orange-50 transition text-[10px] font-medium text-slate-400 hover:text-orange-700">
            <Upload size={11} /> Upload
          </button>
        )}
        {status === 'uploading' && (
          <div className="mt-1.5 h-1.5 bg-orange-100 rounded-full overflow-hidden">
            <div className="h-full bg-orange-500 rounded-full gt-upload-bar" />
          </div>
        )}
        {status === 'done' && (
          <div className="mt-1.5 flex items-center justify-between">
            <p className="text-[9px] text-green-700 font-semibold">Uploaded</p>
            <button onClick={() => onRemove(slot.key)} className="text-[9px] text-slate-400 hover:text-red-500 transition">Remove</button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ExitDriver() {
  const { pickFile, update } = useAnpr();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useAnprField<typeof DRIVERS[0] | null>('exitDriver.selected', null);
  const [showDropdown, setShowDropdown] = useState(false);
  const [uploads, setUploads] = useAnprField<Record<string, UploadStatus>>('exitDriver.uploads', {});
  const [notes, setNotes] = useAnprField('exitDriver.notes', '');

  const filtered = DRIVERS.filter(d =>
    d.name.toLowerCase().includes(search.toLowerCase()) ||
    d.dl.toLowerCase().includes(search.toLowerCase()) ||
    d.emp.toLowerCase().includes(search.toLowerCase())
  );

  async function simulateUpload(key: string) {
    if (await pickFile()) setUploads(u => ({ ...u, [key]: 'done' }));
  }

  const requiredDone = DOC_SLOTS.filter(slot => slot.required).every(slot => uploads[slot.key] === 'done');
  const canProceed = Boolean(selected) && requiredDone;
  const doneCount = Object.values(uploads).filter(v => v === 'done').length;

  return (
    <div className="p-6 space-y-6">
      <StepBar steps={EXIT_STEPS} current={1} />

      <div className="grid grid-cols-12 gap-5">

        {/* ── LEFT: Driver Selection ── */}
        <div className="col-span-4 space-y-4">
          <Card>
            <CardHead icon={<User size={14} />} title="Select Driver" note="Required" />
            <div className="p-4">

              {/* Search */}
              <div className="relative mb-3">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by name, DL, or EMP ID…"
                  value={search}
                  onChange={e => { setSearch(e.target.value); setShowDropdown(true); }}
                  onFocus={() => setShowDropdown(true)}
                  className="w-full pl-8 pr-3 py-2.5 border border-slate-200 rounded-xl text-[12px] focus:outline-none focus:ring-2 focus:ring-orange-400/40 focus:border-orange-400"
                />
                <ChevronDown size={13} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>

              {/* Dropdown */}
              {showDropdown && (
                <div className="border border-slate-200 rounded-xl overflow-hidden shadow-md mb-3">
                  {filtered.map(d => (
                    <button
                      key={d.id}
                      onClick={() => { setSelected(d); setShowDropdown(false); setSearch(''); }}
                      className="w-full flex items-center gap-3 px-4 py-3 hover:bg-orange-50 border-b border-slate-100 last:border-0 text-left transition"
                    >
                      <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white text-[11px] font-bold flex-shrink-0">
                        {d.name.split(' ').map(n => n[0]).join('')}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[12px] font-semibold text-slate-800 truncate">{d.name}</p>
                        <p className="text-[10px] text-slate-400 font-mono truncate">{d.dl} · {d.emp}</p>
                      </div>
                      {d.status === 'expiring' && (
                        <span className="px-1.5 py-0.5 bg-amber-50 border border-amber-200 text-amber-700 text-[9px] font-bold rounded-full flex-shrink-0">DL EXPIRING</span>
                      )}
                    </button>
                  ))}
                  {filtered.length === 0 && (
                    <div className="px-4 py-6 text-center text-[12px] text-slate-400">No drivers found</div>
                  )}
                </div>
              )}

              {/* Selected card */}
              {selected ? (
                <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white text-[13px] font-bold flex-shrink-0">
                      {selected.name.split(' ').map(n => n[0]).join('')}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="text-[14px] font-display font-bold text-slate-900">{selected.name}</p>
                        <CheckCircle size={14} className="text-green-600" />
                      </div>
                      <p className="text-[10px] text-slate-500 font-mono mb-2">{selected.emp}</p>
                      <div className="space-y-0.5">
                        <p className="text-[11px] text-slate-600"><span className="text-slate-400">DL:</span> {selected.dl}</p>
                        <p className="text-[11px] text-slate-600"><span className="text-slate-400">RFID:</span> {selected.rfid}</p>
                        <p className="text-[11px] text-slate-600"><span className="text-slate-400">Phone:</span> {selected.phone}</p>
                        <p className="text-[11px]"><span className="text-slate-400">DL Expiry:</span> <span className={selected.status === 'expiring' ? 'text-amber-600 font-semibold' : 'text-green-700'}>{selected.exp}</span></p>
                      </div>
                    </div>
                    <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-slate-600 flex-shrink-0">
                      <X size={14} />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="border-2 border-dashed border-slate-200 rounded-xl px-4 py-6 text-center">
                  <User size={20} className="text-slate-300 mx-auto mb-2" />
                  <p className="text-[12px] text-slate-400">No driver selected</p>
                  <p className="text-[10px] text-slate-300 mt-0.5">Search or click above to select</p>
                </div>
              )}
            </div>
          </Card>

          {/* Inbound driver reference */}
          <Card>
            <CardHead icon={<Clock size={14} />} title="Inbound Driver on Record" />
            <div className="px-4 py-4">
              <div className="flex items-center gap-3 mb-3">
                <div className="w-9 h-9 rounded-xl bg-slate-700 flex items-center justify-center text-white text-[12px] font-bold flex-shrink-0">RK</div>
                <div>
                  <p className="text-[13px] font-semibold text-slate-800">Rajesh Kumar</p>
                  <p className="text-[10px] text-slate-400 font-mono">EMP-98341 · Entered 09:14 AM</p>
                </div>
              </div>
              <div className="px-3 py-2.5 bg-blue-50 border border-blue-100 rounded-lg">
                <p className="text-[10px] text-blue-600 font-semibold">Same driver exiting as entered — recommended to select Rajesh Kumar above</p>
              </div>
            </div>
          </Card>

          {/* Guard notes */}
          <Card>
            <CardHead icon={<Shield size={14} />} title="Guard Observations" />
            <div className="px-4 py-4">
              <textarea
                rows={4}
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Any observations about the driver or vehicle at the exit gate…"
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[12px] text-slate-700 resize-none focus:outline-none focus:ring-2 focus:ring-orange-400/40 focus:border-orange-400"
              />
              <p className="text-[10px] text-slate-400 mt-1.5">Optional · logged in audit trail</p>
            </div>
          </Card>
        </div>

        {/* ── RIGHT: Document Upload ── */}
        <div className="col-span-8">
          <Card>
            <CardHead
              icon={<FileText size={14} />}
              title="Document Upload"
              badge={`${doneCount} / ${DOC_SLOTS.length} Uploaded`}
            />
            <div className="p-5">

              {/* Progress bar */}
              <div className="mb-5">
                <div className="flex items-center justify-between mb-1.5">
                  <p className="text-[11px] font-semibold text-slate-500">Upload progress</p>
                  <p className="text-[11px] font-mono font-bold text-orange-600">{doneCount}/{DOC_SLOTS.length}</p>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-orange-500 rounded-full transition-all duration-500"
                    style={{ width: `${(doneCount / DOC_SLOTS.length) * 100}%` }}
                  />
                </div>
                {!requiredDone && (
                  <p className="text-[10px] text-amber-600 mt-1.5 flex items-center gap-1">
                    <AlertCircle size={10} /> Upload all required documents to proceed
                  </p>
                )}
              </div>

              {/* Vehicle compliance */}
              <div className="mb-1">
                <p className="text-[9px] font-bold text-slate-400 tracking-widest uppercase mb-2">Vehicle Compliance</p>
                <div className="grid grid-cols-3 gap-2.5 mb-4">
                  {DOC_SLOTS.slice(0, 5).map(slot => <DocUploadTile key={slot.key} slot={slot} status={uploads[slot.key] || 'idle'} onUpload={simulateUpload} onRemove={k => setUploads(u => ({ ...u, [k]: 'idle' }))} />)}
                </div>
              </div>

              {/* Driver documents */}
              <div className="mb-1">
                <p className="text-[9px] font-bold text-slate-400 tracking-widest uppercase mb-2">Driver Documents</p>
                <div className="grid grid-cols-3 gap-2.5 mb-4">
                  {DOC_SLOTS.slice(5, 7).map(slot => <DocUploadTile key={slot.key} slot={slot} status={uploads[slot.key] || 'idle'} onUpload={simulateUpload} onRemove={k => setUploads(u => ({ ...u, [k]: 'idle' }))} />)}
                </div>
              </div>

              {/* Commercial documents */}
              <div className="mb-1">
                <p className="text-[9px] font-bold text-slate-400 tracking-widest uppercase mb-2">Commercial &amp; Dispatch Documents</p>
                <div className="grid grid-cols-3 gap-2.5">
                  {DOC_SLOTS.slice(7).map(slot => <DocUploadTile key={slot.key} slot={slot} status={uploads[slot.key] || 'idle'} onUpload={simulateUpload} onRemove={k => setUploads(u => ({ ...u, [k]: 'idle' }))} />)}
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Footer */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm px-5 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {!selected && (
            <div className="flex items-center gap-2 text-[12px] text-amber-600">
              <AlertCircle size={13} /> Select a driver to proceed
            </div>
          )}
          {selected && !requiredDone && (
            <div className="flex items-center gap-2 text-[12px] text-amber-600">
              <AlertCircle size={13} /> Upload all required documents ({DOC_SLOTS.filter(s => s.required && uploads[s.key] !== 'done').length} remaining)
            </div>
          )}
          {canProceed && (
            <div className="flex items-center gap-2 text-[12px] text-green-600">
              <CheckCircle size={13} /> Driver selected & required documents uploaded
            </div>
          )}
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate('/gate/exit/match')}
            className="flex items-center gap-2 px-5 py-2.5 border border-slate-300 rounded-xl text-[13px] font-medium text-slate-600 hover:bg-slate-50 transition"
          >
            <RotateCcw size={13} /> Back
          </button>
          <button
            onClick={() => { if (canProceed && selected) { update(previous => ({ ...previous, values: { ...previous.values, 'exitWeight.driverName': selected.name, 'exitWeight.driverMobile': selected.phone, 'exitWeight.dlNo': selected.dl, 'exitWeight.driverId': selected.emp } })); navigate('/gate/exit/weight'); } }}
            disabled={!canProceed}
            className="flex items-center justify-center gap-2 px-8 py-3 bg-orange-600 hover:bg-orange-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-display font-bold text-[14px] tracking-wide rounded-xl transition shadow-md"
          >
            PROCEED TO WEIGHBRIDGE <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
