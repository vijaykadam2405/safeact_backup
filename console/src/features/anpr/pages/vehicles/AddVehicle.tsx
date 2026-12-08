import { realWorkspace } from '@/auth/workspace'
import { useState } from 'react';
import { useAnpr, useAnprCollection } from '../../state/AnprProvider';
import { ALL_VEHICLES } from './VehiclesList';
import { useNavigate } from '@/features/anpr/navigation';
import { ArrowLeft, Upload, CheckCircle, Truck } from 'lucide-react';

const VEH_TYPES  = ['Heavy Truck / HCV', 'Dumper Truck', 'Fuel Tanker', 'Cargo Carrier', 'Flatbed Trailer', 'Container Truck', 'Tipper', 'Utility Pickup', 'Tanker / Bowser'];
const FUEL_TYPES = ['Diesel', 'Petrol', 'CNG', 'LNG', 'Electric', 'Hybrid'];

type UpSt = 'idle' | 'done';

const DOCS = [
  { key: 'rc',        label: 'RC Book / Registration Certificate', required: true },
  { key: 'puc',       label: 'PUC Certificate',                    required: true },
  { key: 'insurance', label: 'Insurance Certificate',              required: true },
  { key: 'fitness',   label: 'Fitness Certificate',                required: false },
  { key: 'permit',    label: 'Permit (National / State)',           required: false },
  { key: 'tax',       label: 'Tax Document / Road Tax Receipt',    required: false },
  { key: 'other',     label: 'Other Vehicle Documents',            required: false },
];

function Lbl({ t, req }: { t: string; req?: boolean }) {
  return (
    <label className="block text-[10px] font-bold text-slate-500 tracking-widest uppercase mb-1.5">
      {t}{req && <span className="text-red-400 ml-0.5">*</span>}
    </label>
  );
}
function Inp({ placeholder, value, onChange, mono, type = 'text' }: { placeholder?: string; value: string; onChange: (v: string) => void; mono?: boolean; type?: string }) {
  return (
    <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      className={`w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[12px] text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition ${mono ? 'font-mono' : ''}`} />
  );
}
function Sel({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <select value={value} onChange={e => onChange(e.target.value)}
      className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[12px] text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition appearance-none">
      <option value="">— Select —</option>
      {options.map(o => <option key={o}>{o}</option>)}
    </select>
  );
}
function SectionHead({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 mb-4 mt-5 first:mt-0">
      <span className="text-[10px] font-bold text-slate-500 tracking-widest uppercase whitespace-nowrap">{label}</span>
      <div className="flex-1 h-px bg-slate-200" />
    </div>
  );
}

export default function AddVehicle() {
  const navigate = useNavigate();
  const { pickFile, log } = useAnpr();
  const [, setVehicles] = useAnprCollection('vehicles', ALL_VEHICLES);

  const [plate, setPlate]           = useState('');
  const [vehType, setVehType]       = useState('');
  const [ownerName, setOwnerName]   = useState('');
  const [transporter, setTransporter] = useState('');
  const [capacity, setCapacity]     = useState('');
  const [regNo, setRegNo]           = useState('');
  const [regDate, setRegDate]       = useState('');
  const [model, setModel]           = useState('');
  const [fuelType, setFuelType]     = useState('');
  const [chassis, setChassis]       = useState('');
  const [engine, setEngine]         = useState('');
  const [uploads, setUploads]       = useState<Record<string, UpSt>>({});
  const [saved, setSaved]           = useState(false);

  async function fakeUpload(key: string) {
    if (await pickFile()) setUploads(u => ({ ...u, [key]: 'done' }));
  }

  const canSave = Boolean(plate.trim() && vehType && ownerName.trim() && regNo.trim() && DOCS.filter(doc => doc.required).every(doc => uploads[doc.key] === 'done'));
  function saveVehicle() {
    if (!canSave) return;
    setVehicles(previous => [{ plate: plate.toUpperCase(), type: vehType, owner: ownerName, transporter, capacity, docStatus: realWorkspace ? 'Unverified' : 'Valid', status: realWorkspace ? 'No visits' : 'Exited', txn: 'Not yet visited' }, ...previous]);
    log('Vehicle registered', plate.toUpperCase());
    setSaved(true);
  }

  if (saved) {
    return (
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 text-center">
          <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
            <CheckCircle size={28} className="text-green-600" />
          </div>
          <h2 className="text-[20px] font-display font-bold text-slate-900 mb-2">Vehicle Registered</h2>
          <p className="text-[13px] text-slate-500 mb-5">Vehicle has been added to the registry successfully.</p>
          <div className="bg-slate-50 rounded-xl p-4 mb-5 text-left space-y-1.5">
            <div className="flex justify-between text-[12px]"><span className="text-slate-400">Plate Number</span><span className="font-mono font-bold text-slate-800">{plate}</span></div>
            <div className="flex justify-between text-[12px]"><span className="text-slate-400">Type</span><span className="font-medium text-slate-700">{vehType}</span></div>
            <div className="flex justify-between text-[12px]"><span className="text-slate-400">Owner</span><span className="font-medium text-slate-700">{ownerName}</span></div>
            <div className="flex justify-between text-[12px]"><span className="text-slate-400">Reg. No.</span><span className="font-mono text-slate-700">{regNo}</span></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button onClick={() => { setSaved(false); setPlate(''); setVehType(''); setOwnerName(''); setRegNo(''); setUploads({}); }}
              className="py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-[13px] font-semibold rounded-xl transition">
              Add Another
            </button>
            <button onClick={() => navigate('/vehicles')}
              className="py-2.5 border border-slate-300 text-[13px] font-medium text-slate-600 rounded-xl hover:bg-slate-50 transition">
              Back to List
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-5">

      {/* Header */}
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/vehicles')} className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition">
          <ArrowLeft size={15} />
        </button>
        <div>
          <h2 className="text-[20px] font-display font-bold text-slate-900">Register New Vehicle</h2>
          <p className="text-[12px] text-slate-400 mt-0.5">Add vehicle details and upload required documents</p>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-5">

        {/* ── Main form ── */}
        <div className="col-span-8 space-y-0 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="flex items-center gap-2.5 px-5 py-4 border-b border-slate-100 bg-slate-50/60">
            <Truck size={14} className="text-slate-500" />
            <span className="text-[13px] font-display font-bold text-slate-800">Vehicle Information</span>
          </div>
          <div className="px-5 py-5">

            <SectionHead label="Basic Details" />
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2 md:col-span-1">
                <Lbl t="Plate Number" req />
                <Inp value={plate} onChange={setPlate} placeholder="e.g. MH 12 AB 1234" mono />
                <p className="text-[10px] text-slate-400 mt-1">Standard Indian registration format</p>
              </div>
              <div>
                <Lbl t="Vehicle Type" req />
                <Sel options={VEH_TYPES} value={vehType} onChange={setVehType} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 mt-4">
              <div>
                <Lbl t="Owner Name" req />
                <Inp value={ownerName} onChange={setOwnerName} placeholder="Registered owner full name" />
              </div>
              <div>
                <Lbl t="Transporter Name" />
                <Inp value={transporter} onChange={setTransporter} placeholder="Transport company name" />
              </div>
            </div>

            <SectionHead label="Registration Details" />
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Lbl t="Registration Number" req />
                <Inp value={regNo} onChange={setRegNo} placeholder="RC number" mono />
              </div>
              <div>
                <Lbl t="Registration Date" />
                <Inp type="date" value={regDate} onChange={setRegDate} />
              </div>
              <div>
                <Lbl t="Vehicle Capacity (Tonnes)" />
                <Inp value={capacity} onChange={setCapacity} placeholder="e.g. 25" type="number" mono />
              </div>
            </div>

            <SectionHead label="Technical Details" />
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Lbl t="Vehicle Model" />
                <Inp value={model} onChange={setModel} placeholder="e.g. Tata 4923.TCX Prima" />
              </div>
              <div>
                <Lbl t="Fuel Type" />
                <Sel options={FUEL_TYPES} value={fuelType} onChange={setFuelType} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 mt-4">
              <div>
                <Lbl t="Chassis Number" />
                <Inp value={chassis} onChange={setChassis} placeholder="MAT447XXXXXXXX" mono />
              </div>
              <div>
                <Lbl t="Engine Number" />
                <Inp value={engine} onChange={setEngine} placeholder="TATNG1XXXXXXX" mono />
              </div>
            </div>
          </div>
        </div>

        {/* ── Document Upload ── */}
        <div className="col-span-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="flex items-center gap-2.5 px-5 py-4 border-b border-slate-100 bg-slate-50/60">
              <Upload size={14} className="text-slate-500" />
              <span className="text-[13px] font-display font-bold text-slate-800 flex-1">Vehicle Documents</span>
              <span className="text-[10px] font-mono text-slate-400">{Object.values(uploads).filter(v => v === 'done').length}/{DOCS.length}</span>
            </div>
            <div className="px-4 py-4 space-y-2.5">
              {DOCS.map(doc => {
                const st = uploads[doc.key] || 'idle';
                return (
                  <div key={doc.key} className={`flex items-center gap-3 px-3 py-3 rounded-xl border transition ${st === 'done' ? 'bg-green-50 border-green-200' : 'border-slate-200 hover:border-blue-300'}`}>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-[11px] font-semibold text-slate-700 truncate">{doc.label}</p>
                        {doc.required && <span className="text-[8px] font-bold text-red-400 flex-shrink-0">REQ</span>}
                      </div>
                    </div>
                    {st === 'done'
                      ? <CheckCircle size={15} className="text-green-600 flex-shrink-0" />
                      : (
                        <button onClick={() => fakeUpload(doc.key)}
                          className="flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 rounded-lg text-[10px] font-medium text-slate-600 hover:bg-blue-50 hover:border-blue-300 transition flex-shrink-0">
                          <Upload size={10} /> Upload
                        </button>
                      )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm px-5 py-4 flex items-center justify-between">
        <p className="text-[11px] text-slate-500">
          {'Ready to save'}
        </p>
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/vehicles')}
            className="px-5 py-2.5 border border-slate-300 rounded-xl text-[13px] font-medium text-slate-600 hover:bg-slate-50 transition">
            Cancel
          </button>
          <button onClick={saveVehicle} disabled={!canSave}
            className="px-8 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-display font-semibold text-[13px] rounded-xl transition shadow-sm">
            Save Vehicle
          </button>
        </div>
      </div>
    </div>
  );
}
