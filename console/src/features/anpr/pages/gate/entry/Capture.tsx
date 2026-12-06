import { useEffect, useState } from 'react';
import { useAnpr } from '../../../state/AnprProvider';
import { useNavigate } from '@/features/anpr/navigation';
import {
  Camera, Upload, RotateCcw, Wifi, CheckCircle, AlertTriangle,
  Truck, User, Loader2, ArrowRight,
} from 'lucide-react';
import StepBar from '../../../components/StepBar';

function CardHead({ icon, title, badge, badgeColor = 'green' }: {
  icon: React.ReactNode; title: string; badge?: string;
  badgeColor?: 'green' | 'blue' | 'amber';
}) {
  const cls: Record<string, string> = {
    green: 'bg-green-50 text-green-700 border-green-200',
    blue:  'bg-blue-50 text-blue-700 border-blue-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
  };
  return (
    <div className="flex items-center gap-2.5 px-5 py-3.5 border-b border-slate-100 bg-slate-50/60">
      <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center flex-shrink-0 text-slate-500 shadow-sm">{icon}</div>
      <span className="text-[13px] font-display font-bold text-slate-800 flex-1">{title}</span>
      {badge && <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border tracking-wider ${cls[badgeColor]}`}>{badge}</span>}
    </div>
  );
}

const ENTRY_STEPS = ['Capture', 'Identify & Verify', 'Material / Weight', 'Review & Confirm'];

type Phase = 'idle' | 'fetching' | 'found' | 'notfound';

export default function Capture({ captured = false }: { captured?: boolean }) {
  const navigate = useNavigate();
  const { pickFile, notify } = useAnpr();
  const [imageUrl, setImageUrl] = useState('');
  useEffect(() => () => { if (imageUrl) URL.revokeObjectURL(imageUrl); }, [imageUrl]);
  async function attachImage() {
    const file = await pickFile();
    if (!file) return;
    if (!file.type.startsWith('image/')) { notify('Choose an image for plate evidence.', 'warning'); return; }
    setImageUrl(URL.createObjectURL(file));
    setPhase('found');
    notify('Plate image attached locally. Recognition results remain demo data.');
  }
  const [phase, setPhase] = useState<Phase>(captured ? 'found' : 'idle');

  function handleCapture() {
    setPhase('fetching');
    setTimeout(() => setPhase('found'), 2000);
  }

  function handleRetake() {
    setPhase('idle');
  }

  return (
    <div className="p-6 space-y-5">
      <StepBar steps={ENTRY_STEPS} current={0} />
      {imageUrl && <img src={imageUrl} alt="Uploaded plate evidence" className="w-full max-h-60 object-contain border border-slate-200" />}


      <div className="grid grid-cols-2 gap-5">

        {/* ── LEFT: Camera ── */}
        <div className="space-y-4">

          {/* Camera card */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="flex items-center gap-2.5 px-5 py-3.5 border-b border-slate-100 bg-slate-50/60">
              <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center flex-shrink-0 text-slate-500 shadow-sm"><Camera size={14} /></div>
              <span className="text-[13px] font-display font-bold text-slate-800 flex-1">Live Camera Feed</span>
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-green-50 border border-green-200">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                <span className="text-[10px] font-bold text-green-700 tracking-wider">LIVE FEED</span>
              </div>
            </div>

            <p className="px-4 py-2.5 text-[12px] text-slate-500 border-b border-slate-100">
              Position the vehicle front bumper clearly inside the camera framing area.
            </p>

            {/* Camera viewport */}
            <div className="gt-camera-bg gt-camera-h300 relative camera-scan">
              {/* Simulated vehicle silhouette */}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="relative">
                  <div className="gt-plate-vehicle w-52 h-36 rounded opacity-25" />
                  {/* Plate on vehicle */}
                  <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-white rounded-sm px-3 py-1 border-2 border-slate-800 shadow-lg">
                    <div className="text-[7px] font-bold text-blue-800 text-center mb-0.5">IND</div>
                    <div className="font-mono font-bold text-black text-[15px] tracking-[0.2em]">RJ14CV0002</div>
                  </div>
                </div>
              </div>

              {/* Detection bracket */}
              <div className="absolute bottom-16 left-1/2 -translate-x-1/2 w-44 h-10 border-2 border-dashed border-green-400 rounded opacity-60" />

              {/* ANPR badge */}
              <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2 py-1 rounded bg-black/50">
                <Wifi size={11} className="text-green-400" />
                <span className="text-[10px] text-green-400 font-mono">ANPR-1</span>
              </div>

              {/* Gate badge */}
              <div className="absolute top-3 right-3 px-2 py-1 rounded bg-black/50">
                <span className="text-[10px] text-white font-mono">GATE-04</span>
              </div>

              {/* Fetching overlay */}
              {phase === 'fetching' && (
                <div className="absolute inset-0 bg-black/65 flex flex-col items-center justify-center gap-4">
                  <Loader2 size={30} className="text-blue-400 animate-spin" />
                  <div className="text-center">
                    <p className="text-white text-[13px] font-semibold mb-1">Reading plate...</p>
                    <p className="text-slate-400 text-[11px]">Searching database</p>
                  </div>
                  <div className="w-44 h-1.5 bg-white/20 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-400 rounded-full gt-fetch-bar" />
                  </div>
                </div>
              )}

              {/* Confirmed overlay tag */}
              {phase === 'found' && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-3 py-1.5 bg-green-600 rounded-lg shadow-md">
                  <CheckCircle size={13} className="text-white" />
                  <span className="text-[11px] font-bold text-white tracking-wide">PLATE CONFIRMED</span>
                </div>
              )}

              {/* Not found overlay tag */}
              {phase === 'notfound' && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-3 py-1.5 bg-red-600 rounded-lg shadow-md">
                  <AlertTriangle size={13} className="text-white" />
                  <span className="text-[11px] font-bold text-white tracking-wide">NOT IN DATABASE</span>
                </div>
              )}
            </div>

            {/* Action buttons */}
            <div className="flex gap-3 p-4 border-t border-slate-100">
              <button
                onClick={handleCapture}
                disabled={phase === 'fetching' || phase === 'found'}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-[13px] font-semibold rounded-lg transition"
              >
                <Camera size={14} /> Capture Plate
              </button>
              <button
                onClick={attachImage}
                disabled={phase === 'fetching' || phase === 'found'}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 border border-slate-300 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-slate-700 text-[13px] font-medium rounded-lg transition"
              >
                <Upload size={14} /> Upload
              </button>
              <button
                onClick={handleRetake}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-[13px] font-medium rounded-lg transition"
              >
                <RotateCcw size={14} /> Retake
              </button>
            </div>
          </div>

          {/* ANPR OCR result */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="flex items-center gap-2.5 px-5 py-3.5 border-b border-slate-100 bg-slate-50/60">
              <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center flex-shrink-0 text-slate-500 shadow-sm"><Wifi size={14} /></div>
              <span className="text-[13px] font-display font-bold text-slate-800 flex-1">ANPR Recognition Result</span>
              {phase === 'idle' && <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[9px] font-bold text-slate-500 tracking-wider">WAITING</span>}
              {phase === 'fetching' && <span className="px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-[9px] font-bold text-blue-600 tracking-wider">READING</span>}
              {phase === 'found' && <span className="px-2 py-0.5 rounded-full bg-green-50 border border-green-200 text-[9px] font-bold text-green-700 tracking-wider">CONFIRMED</span>}
            </div>
            <div className="p-5">

            {phase === 'idle' && (
              <p className="text-[13px] text-slate-400 italic">Press &quot;Capture Plate&quot; to begin recognition.</p>
            )}

            {phase === 'fetching' && (
              <div className="space-y-3 animate-pulse">
                <div className="h-8 bg-slate-100 rounded-lg w-2/3" />
                <div className="h-3 bg-slate-100 rounded-full" />
                <div className="h-3 bg-slate-100 rounded-full w-4/5" />
              </div>
            )}

            {phase === 'found' && (
              <>
                <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Recognized Plate Number</p>
                <p className="font-mono font-bold text-[30px] text-slate-900 tracking-[0.15em] mb-4">RJ 14 CV 0002</p>
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-2">Confidence</p>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-green-500 rounded-full w-[92%]" />
                      </div>
                      <span className="text-[12px] font-bold text-green-600 font-mono">92%</span>
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-2">Image Quality</p>
                    <div className="flex items-center gap-1.5">
                      <CheckCircle size={14} className="text-green-600" />
                      <span className="text-[13px] font-semibold text-slate-700">Good</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 px-3 py-2.5 bg-green-50 border border-green-200 rounded-lg">
                  <CheckCircle size={14} className="text-green-600 flex-shrink-0" />
                  <span className="text-[12px] font-semibold text-green-800">Plate found in database — records auto-loaded</span>
                </div>
              </>
            )}
            </div>
          </div>
        </div>

        {/* ── RIGHT: Results ── */}
        <div className="space-y-4">

          {/* Idle state */}
          {phase === 'idle' && (
            <div className="flex flex-col items-center justify-center h-96 bg-white rounded-xl border border-slate-200 border-dashed gap-4">
              <div className="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center">
                <Camera size={24} className="text-slate-300" />
              </div>
              <div className="text-center">
                <p className="text-[15px] font-display font-semibold text-slate-400">Awaiting plate capture</p>
                <p className="text-[12px] text-slate-400 mt-1">Vehicle and driver details will appear here after recognition.</p>
              </div>
            </div>
          )}

          {/* Fetching skeleton */}
          {phase === 'fetching' && (
            <div className="space-y-4">
              {[1, 2].map(n => (
                <div key={n} className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 animate-pulse space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-slate-100" />
                    <div className="space-y-2 flex-1">
                      <div className="h-3 bg-slate-100 rounded-full w-1/2" />
                      <div className="h-2.5 bg-slate-100 rounded-full w-1/3" />
                    </div>
                  </div>
                  <div className="h-px bg-slate-100" />
                  <div className="space-y-2.5">
                    {[1, 2, 3].map(i => (
                      <div key={i} className="flex justify-between">
                        <div className="h-2.5 bg-slate-100 rounded-full w-1/3" />
                        <div className="h-2.5 bg-slate-100 rounded-full w-1/4" />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Found — short profiles */}
          {phase === 'found' && (
            <>
              {/* DB match banner */}
              <div className="flex items-center gap-3 px-4 py-3 bg-blue-50 border border-blue-200 rounded-xl">
                <CheckCircle size={15} className="text-blue-600 flex-shrink-0" />
                <div>
                  <p className="text-[13px] font-semibold text-blue-800">Plate found in database</p>
                  <p className="text-[11px] text-blue-600">Proceed to Step 2 for full verification and document check</p>
                </div>
              </div>

              {/* Short Vehicle Profile */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <CardHead icon={<Truck size={14} />} title="Vehicle Profile" badge="AUTHORIZED" badgeColor="green" />
                <div className="p-5">
                {/* Plate highlight */}
                <div className="mb-4 pb-4 border-b border-slate-100">
                  <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Number Plate</p>
                  <p className="font-mono font-bold text-[26px] text-slate-900 tracking-[0.12em]">RJ 14 CV 0002</p>
                </div>

                <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                  {[
                    ['Vehicle', 'Tata 4923.TCX / Prima'],
                    ['Category', 'Heavy Commercial Vehicle'],
                    ['Color', 'White'],
                    ['Transporter', 'ABC Transport Pvt. Ltd.'],
                    ['Payload Capacity', '25,000 kg'],
                    ['Blacklist Status', 'Clear'],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase">{label}</p>
                      <p className={`text-[13px] font-medium mt-0.5 ${label === 'Blacklist Status' ? 'text-green-600' : 'text-slate-800'}`}>{value}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-green-50 border border-green-200 text-[11px] font-semibold text-green-700">Active / Authorized</span>
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-medium text-slate-600">Contractor</span>
                </div>
                </div>
              </div>

              {/* Short Driver Profile */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <CardHead icon={<User size={14} />} title="Driver Profile" badge="ACTIVE" badgeColor="green" />
                <div className="p-5">

                {/* Avatar + name */}
                <div className="flex items-center gap-4 mb-4 pb-4 border-b border-slate-100">
                  <div className="w-12 h-12 rounded-xl bg-blue-600 flex items-center justify-center text-white text-[15px] font-bold flex-shrink-0">RK</div>
                  <div>
                    <p className="text-[16px] font-display font-bold text-slate-900">Rajesh Kumar</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">ID: EMP-98341</p>
                    <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full bg-green-50 border border-green-200 text-[10px] font-bold text-green-700">
                      <CheckCircle size={9} /> ACTIVE OPERATOR
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-x-6 gap-y-3">
                  {[
                    ['Contact', '+91 98765 43210'],
                    ['License Status', 'Valid'],
                    ['RFID / Pass', 'RFID-GH-98341'],
                    ['Blacklist Status', 'Clear'],
                    ['Total Visits', '89'],
                    ['Incidents', '0'],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase">{label}</p>
                      <p className={`text-[13px] font-medium mt-0.5 ${
                        value === 'Valid' || value === 'Clear' ? 'text-green-600' : 'text-slate-800'
                      }`}>{value}</p>
                    </div>
                  ))}
                </div>
                </div>
              </div>

              {/* Proceed CTA */}
              <button
                onClick={() => navigate('/gate/entry/verify')}
                className="w-full flex items-center justify-center gap-2.5 py-3.5 bg-green-600 hover:bg-green-700 text-white font-display font-semibold text-[14px] tracking-wide rounded-xl transition shadow-md"
              >
                CONFIRM PLATE &amp; PROCEED TO VERIFY
                <ArrowRight size={16} />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
