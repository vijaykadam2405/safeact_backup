import { realWorkspace } from '@/auth/workspace'
import { useState } from 'react';
import { useAnpr, useAnprCollection } from '../../state/AnprProvider';
import { DRIVERS } from './DriversList';
import { useNavigate } from '@/features/anpr/navigation';
import { ArrowLeft, Upload, CheckCircle, User } from 'lucide-react';

const BLOOD_GROUPS = ['A+', 'A−', 'B+', 'B−', 'O+', 'O−', 'AB+', 'AB−'];

const DOCS = [
  { key: 'photo',  label: 'Driver Photo',             required: true  },
  { key: 'aadhar', label: 'Aadhar Card',              required: true  },
  { key: 'pan',    label: 'PAN Card',                 required: false },
  { key: 'dl',     label: 'Driving Licence Document', required: true  },
  { key: 'empid',  label: 'Employee ID / Company ID', required: false },
  { key: 'other',  label: 'Other ID Proof',           required: false },
];

function Lbl({ t, req }: { t: string; req?: boolean }) {
  return (
    <label className="block text-[10px] font-bold text-slate-500 tracking-widest uppercase mb-1.5">
      {t}{req && <span className="text-red-400 ml-0.5">*</span>}
    </label>
  );
}
function Inp({ placeholder, value, onChange, type = 'text', mono }: { placeholder?: string; value: string; onChange: (v: string) => void; type?: string; mono?: boolean }) {
  return (
    <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      className={`w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[12px] text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition ${mono ? 'font-mono' : ''}`} />
  );
}
function Sel({ options, value, onChange, placeholder }: { options: string[]; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <select value={value} onChange={e => onChange(e.target.value)}
      className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[12px] text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition appearance-none">
      <option value="">{placeholder || '— Select —'}</option>
      {options.map(o => <option key={o}>{o}</option>)}
    </select>
  );
}
function SectionHead({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3 mb-4 mt-5 first:mt-0 pt-5 border-t border-slate-100 first:pt-0 first:border-0">
      <span className="text-[10px] font-bold text-slate-400 tracking-widest uppercase whitespace-nowrap">{label}</span>
      <div className="flex-1 h-px bg-slate-100" />
    </div>
  );
}

export default function AddDriver() {
  const { pickFile, log } = useAnpr();
  const [, setDrivers] = useAnprCollection('drivers', DRIVERS);
  const navigate = useNavigate();

  const [fullName, setFullName]       = useState('');
  const [mobile, setMobile]           = useState('');
  const [altMobile, setAltMobile]     = useState('');
  const [address, setAddress]         = useState('');
  const [dlNo, setDlNo]               = useState('');
  const [dlValidity, setDlValidity]   = useState('');
  const [dob, setDob]                 = useState('');
  const [blood, setBlood]             = useState('');
  const [emergency, setEmergency]     = useState('');
  const [uploads, setUploads]         = useState<Record<string, boolean>>({});
  const [saved, setSaved]             = useState(false);
  const [driverId]                    = useState(`DRV-${String(Math.floor(Math.random() * 900000) + 100000)}`);

  async function fakeUpload(key: string) {
    if (await pickFile()) setUploads(u => ({ ...u, [key]: true }));
  }

  const canSave = Boolean(fullName.trim() && mobile.trim() && dlNo.trim() && dlValidity && DOCS.filter(doc => doc.required).every(doc => uploads[doc.key]));
  function saveDriver() {
    if (!canSave) return;
    setDrivers(previous => [{ id: driverId, name: fullName, phone: mobile, dl: dlNo, dlExp: dlValidity, docStatus: realWorkspace ? 'Unverified' : 'Valid', avail: realWorkspace ? '—' : 'Available', lastVisit: 'No visits' }, ...previous]);
    log('Driver registered', fullName);
    setSaved(true);
  }

  if (saved) {
    return (
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 text-center">
          <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
            <CheckCircle size={28} className="text-green-600" />
          </div>
          <h2 className="text-[20px] font-display font-bold text-slate-900 mb-1">Driver Registered</h2>
          <p className="text-[12px] text-slate-500 mb-5">Unique driver ID has been generated.</p>
          <div className="bg-blue-50 border border-blue-200 rounded-xl px-5 py-4 mb-5">
            <p className="text-[10px] font-bold text-blue-500 tracking-widest uppercase mb-1">Unique Driver ID</p>
            <p className="font-mono font-bold text-[24px] text-blue-800">{driverId}</p>
          </div>
          <div className="bg-slate-50 rounded-xl p-4 mb-5 text-left space-y-1.5">
            <div className="flex justify-between text-[12px]"><span className="text-slate-400">Full Name</span><span className="font-semibold text-slate-800">{fullName}</span></div>
            <div className="flex justify-between text-[12px]"><span className="text-slate-400">Mobile</span><span className="font-mono text-slate-700">{mobile}</span></div>
            <div className="flex justify-between text-[12px]"><span className="text-slate-400">DL Number</span><span className="font-mono text-slate-700">{dlNo}</span></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <button onClick={() => navigate('/drivers/add')}
              className="py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-[13px] font-semibold rounded-xl transition">
              Add Another
            </button>
            <button onClick={() => navigate('/drivers')}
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

      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/drivers')} className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition">
          <ArrowLeft size={15} />
        </button>
        <div>
          <h2 className="text-[20px] font-display font-bold text-slate-900">Register New Driver</h2>
          <p className="text-[12px] text-slate-400 mt-0.5">Fill driver details and upload required documents</p>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-5">

        {/* Main form */}
        <div className="col-span-8 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="flex items-center gap-2.5 px-5 py-4 border-b border-slate-100 bg-slate-50/60">
            <User size={14} className="text-slate-500" />
            <span className="text-[13px] font-display font-bold text-slate-800">Driver Information</span>
          </div>
          <div className="px-5 py-5">

            <SectionHead label="Personal Details" />
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Lbl t="Full Name" req />
                <Inp value={fullName} onChange={setFullName} placeholder="Driver full name" />
              </div>
              <div>
                <Lbl t="Date of Birth" />
                <Inp type="date" value={dob} onChange={setDob} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 mt-4">
              <div>
                <Lbl t="Mobile Number" req />
                <Inp value={mobile} onChange={setMobile} placeholder="+91 XXXXX XXXXX" mono />
              </div>
              <div>
                <Lbl t="Alternate Contact Number" />
                <Inp value={altMobile} onChange={setAltMobile} placeholder="+91 XXXXX XXXXX" mono />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4 mt-4">
              <div>
                <Lbl t="Blood Group" />
                <Sel options={BLOOD_GROUPS} value={blood} onChange={setBlood} />
              </div>
              <div>
                <Lbl t="Emergency Contact Number" />
                <Inp value={emergency} onChange={setEmergency} placeholder="+91 XXXXX XXXXX" mono />
              </div>
            </div>
            <div className="mt-4">
              <Lbl t="Address" />
              <textarea rows={2} value={address} onChange={e => setAddress(e.target.value)}
                placeholder="Full residential address"
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-[12px] text-slate-700 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition" />
            </div>

            <SectionHead label="Driving Licence" />
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Lbl t="Driving Licence Number" req />
                <Inp value={dlNo} onChange={setDlNo} placeholder="State-Year-XXXXXXXX" mono />
              </div>
              <div>
                <Lbl t="Licence Validity Date" req />
                <Inp type="date" value={dlValidity} onChange={setDlValidity} />
              </div>
            </div>
          </div>
        </div>

        {/* Document upload */}
        <div className="col-span-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="flex items-center gap-2.5 px-5 py-4 border-b border-slate-100 bg-slate-50/60">
              <Upload size={14} className="text-slate-500" />
              <span className="text-[13px] font-display font-bold text-slate-800 flex-1">Driver Documents</span>
              <span className="text-[10px] font-mono text-slate-400">{Object.values(uploads).filter(Boolean).length}/{DOCS.length}</span>
            </div>

            {/* Photo upload prominent slot */}
            <div className="px-4 pt-4">
              <div className={`flex flex-col items-center justify-center py-5 rounded-xl border-2 border-dashed transition cursor-pointer mb-3 ${uploads['photo'] ? 'border-green-300 bg-green-50' : 'border-slate-200 hover:border-blue-300 hover:bg-blue-50/30'}`}
                onClick={() => fakeUpload('photo')}>
                {uploads['photo']
                  ? <CheckCircle size={22} className="text-green-600 mb-1" />
                  : <User size={22} className="text-slate-300 mb-1" />}
                <p className="text-[11px] font-semibold text-slate-600">{uploads['photo'] ? 'Photo uploaded' : 'Driver Photo'}</p>
                <p className="text-[9px] text-slate-400 mt-0.5">{uploads['photo'] ? '' : 'Click to upload · JPG, PNG'}</p>
              </div>
            </div>

            <div className="px-4 pb-4 space-y-2">
              {DOCS.slice(1).map(doc => {
                const done = uploads[doc.key];
                return (
                  <div key={doc.key} className={`flex items-center gap-3 px-3 py-3 rounded-xl border transition ${done ? 'bg-green-50 border-green-200' : 'border-slate-200 hover:border-blue-300'}`}>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-[11px] font-semibold text-slate-700 truncate">{doc.label}</p>
                        {doc.required && <span className="text-[8px] font-bold text-red-400 flex-shrink-0">REQ</span>}
                      </div>
                    </div>
                    {done
                      ? <CheckCircle size={15} className="text-green-600 flex-shrink-0" />
                      : <button onClick={() => fakeUpload(doc.key)}
                          className="flex items-center gap-1 px-2.5 py-1.5 border border-slate-200 rounded-lg text-[10px] font-medium text-slate-600 hover:bg-blue-50 hover:border-blue-300 transition flex-shrink-0">
                          <Upload size={10} /> Upload
                        </button>}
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
          {'Ready to register'}
        </p>
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/drivers')}
            className="px-5 py-2.5 border border-slate-300 rounded-xl text-[13px] font-medium text-slate-600 hover:bg-slate-50 transition">
            Cancel
          </button>
          <button onClick={saveDriver} disabled={!canSave}
            className="px-8 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-display font-semibold text-[13px] rounded-xl transition shadow-sm">
            Register Driver
          </button>
        </div>
      </div>
    </div>
  );
}
