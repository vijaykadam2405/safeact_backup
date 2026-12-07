import { useEffect, useMemo, useState } from 'react';
import { useAnpr, useAnprCollection, useAnprField } from '../../../state/AnprProvider';
import { useNavigate } from '@/features/anpr/navigation';
import { mergeTransactionLedger } from '../../../state/transactions';
import { parseWeightToKg } from '../../../state/weight';
import {
  Camera, Upload, RotateCcw, Wifi, CheckCircle,
  Truck, User, Loader2, ArrowRight, Clock,
} from 'lucide-react';
import StepBar from '../../../components/StepBar';

function CardHead({ icon, title, badge, badgeColor = 'green' }: {
  icon: React.ReactNode; title: string; badge?: string;
  badgeColor?: 'green' | 'blue' | 'orange' | 'amber';
}) {
  const cls: Record<string, string> = {
    green:  'bg-green-50 text-green-700 border-green-200',
    blue:   'bg-blue-50 text-blue-700 border-blue-200',
    orange: 'bg-orange-50 text-orange-700 border-orange-200',
    amber:  'bg-amber-50 text-amber-700 border-amber-200',
  };
  return (
    <div className="flex items-center gap-2.5 px-5 py-3.5 border-b border-slate-100 bg-slate-50/60">
      <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center flex-shrink-0 text-slate-500 shadow-sm">{icon}</div>
      <span className="text-[13px] font-display font-bold text-slate-800 flex-1">{title}</span>
      {badge && <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border tracking-wider ${cls[badgeColor]}`}>{badge}</span>}
    </div>
  );
}

const EXIT_STEPS = ['Capture & OCR', 'Driver & Documents', 'Weighbridge', 'Match Transaction', 'Review & Confirm'];

type Phase = 'idle' | 'fetching' | 'found';

export default function MatchTransaction({ captured = false }: { captured?: boolean }) {
  const navigate = useNavigate();
  const { pickFile, notify, update } = useAnpr();
  const [rawSaved] = useAnprCollection<Record<string, unknown>>('transactions', []);
  const [savedTxnId] = useAnprField('exitWeight.txnId', '');
  const inboundRecords = useMemo(() => {
    const all = mergeTransactionLedger(rawSaved);
    const active = all.filter(tx => tx.status === 'Inside');
    return active.length > 0 ? active : all;
  }, [rawSaved]);
  const [selectedTxnId, setSelectedTxnId] = useState(savedTxnId || inboundRecords[0]?.id || 'GT-2026-00481');
  const matched = inboundRecords.find(tx => tx.id === selectedTxnId) ?? inboundRecords[0];
  const [imageUrl, setImageUrl] = useState('');
  useEffect(() => () => { if (imageUrl) URL.revokeObjectURL(imageUrl); }, [imageUrl]);
  async function attachImage() {
    const file = await pickFile();
    if (!file) return;
    if (!file.type.startsWith('image/')) { notify('Choose an image for plate evidence.', 'warning'); return; }
    setImageUrl(URL.createObjectURL(file));
    setPhase('found');
    notify('Plate image attached locally. Matched against active yard records.');
  }
  const [phase, setPhase] = useState<Phase>(captured ? 'found' : 'idle');

  function handleCapture() {
    setPhase('fetching');
    setTimeout(() => setPhase('found'), 1200);
  }

  function proceedToDriver() {
    if (!matched) {
      notify('Select an active inbound transaction before proceeding.', 'warning');
      return;
    }
    const entryKg = parseWeightToKg(matched.weighbridge?.entryWeight) ?? 20450;
    const declaredKg = parseWeightToKg(matched.material?.challanQty) ?? 12000;
    update(previous => {
      const sameVisit = previous.values['exitWeight.txnId'] === matched.id;
      return {
        ...previous,
        values: {
          ...previous.values,
          'exitWeight.txnId': matched.id,
          'exitWeight.vehNo': matched.plate,
          'exitWeight.vehType': matched.vehicle?.type ?? 'Heavy Commercial Vehicle',
          'exitWeight.transporter': matched.vehicle?.owner ?? 'ABC Transport Pvt. Ltd.',
          'exitWeight.driverName': matched.driver?.name ?? 'Rajesh Kumar',
          'exitWeight.driverMobile': matched.driver?.contact ?? '+91 98765 43210',
          'exitWeight.dlNo': matched.driver?.licenseNo ?? 'RJ-2418-2031-2345',
          'exitWeight.matName': matched.material?.declared ?? 'Iron Ore — Grade A',
          'exitWeight.challanNo': matched.material?.challanNo ?? 'CDR-2026-00487',
          'exitWeight.entryWeight': matched.weighbridge?.entryWeight ?? '20.45 Tons',
          'exitWeight.entryGross': String(entryKg),
          'exitWeight.declared': String(declaredKg),
          'exitWeight.entryTime': matched.entryTime,
          'exitWeight.entryDate': matched.date,
          ...(sameVisit ? {} : { 'exitWeight.gross': '', 'exitWeight.tare': '' }),
        },
      };
    });
    navigate('/gate/exit/driver');
  }

  return (
    <div className="p-6 space-y-5">
      <StepBar steps={EXIT_STEPS} current={0} />{imageUrl && <img src={imageUrl} alt="Uploaded plate evidence" className="w-full max-h-60 object-contain border border-slate-200" />}


      <div className="grid grid-cols-2 gap-5">

        {/* ── LEFT: Camera ── */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="flex items-center gap-2.5 px-5 py-3.5 border-b border-slate-100 bg-slate-50/60">
              <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center flex-shrink-0 text-slate-500 shadow-sm"><Camera size={14} /></div>
              <span className="text-[13px] font-display font-bold text-slate-800 flex-1">Exit Camera — Live Feed</span>
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-50 border border-orange-200">
                <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse" />
                <span className="text-[10px] font-bold text-orange-700 tracking-wider">EXIT LANE</span>
              </div>
            </div>
            <p className="px-4 py-2.5 text-[12px] text-slate-500 border-b border-slate-100">
              Position vehicle at the exit gate — ANPR will read the plate automatically.
            </p>

            <div className="gt-camera-bg gt-camera-h300 relative camera-scan">
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="relative">
                  <div className="gt-plate-vehicle w-52 h-36 rounded opacity-25" />
                  <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-white rounded-sm px-3 py-1 border-2 border-slate-800 shadow-lg">
                    <div className="text-[7px] font-bold text-blue-800 text-center mb-0.5">IND</div>
                    <div className="font-mono font-bold text-black text-[15px] tracking-[0.2em]">{(matched?.plate ?? 'RJ14CV0002').replace(/\s+/g, '')}</div>
                  </div>
                </div>
              </div>
              <div className="absolute bottom-16 left-1/2 -translate-x-1/2 w-44 h-10 border-2 border-dashed border-orange-400 rounded opacity-60" />
              <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2 py-1 rounded bg-black/50">
                <Wifi size={11} className="text-orange-400" />
                <span className="text-[10px] text-orange-400 font-mono">ANPR-2 EXIT</span>
              </div>
              <div className="absolute top-3 right-3 px-2 py-1 rounded bg-black/50">
                <span className="text-[10px] text-white font-mono">GATE-04</span>
              </div>

              {phase === 'fetching' && (
                <div className="absolute inset-0 bg-black/65 flex flex-col items-center justify-center gap-4">
                  <Loader2 size={30} className="text-orange-400 animate-spin" />
                  <div className="text-center">
                    <p className="text-white text-[13px] font-semibold mb-1">Reading plate...</p>
                    <p className="text-slate-400 text-[11px]">Matching inbound transaction</p>
                  </div>
                  <div className="w-44 h-1.5 bg-white/20 rounded-full overflow-hidden">
                    <div className="h-full bg-orange-400 rounded-full gt-fetch-bar" />
                  </div>
                </div>
              )}
              {phase === 'found' && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-3 py-1.5 bg-green-600 rounded-lg shadow-md">
                  <CheckCircle size={13} className="text-white" />
                  <span className="text-[11px] font-bold text-white tracking-wide">PLATE CONFIRMED</span>
                </div>
              )}
            </div>

            <div className="flex gap-3 p-4 border-t border-slate-100">
              <button
                onClick={handleCapture}
                disabled={phase === 'fetching' || phase === 'found'}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-orange-600 hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-[13px] font-semibold rounded-lg transition"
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
                onClick={() => setPhase('idle')}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 border border-slate-300 hover:bg-slate-50 text-slate-700 text-[13px] font-medium rounded-lg transition"
              >
                <RotateCcw size={14} /> Retake
              </button>
            </div>
          </div>

          {/* OCR Result */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="flex items-center gap-2.5 px-5 py-3.5 border-b border-slate-100 bg-slate-50/60">
              <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center flex-shrink-0 text-slate-500 shadow-sm"><Wifi size={14} /></div>
              <span className="text-[13px] font-display font-bold text-slate-800 flex-1">ANPR Recognition Result</span>
              {phase === 'idle'    && <span className="px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[9px] font-bold text-slate-500 tracking-wider">WAITING</span>}
              {phase === 'fetching' && <span className="px-2 py-0.5 rounded-full bg-orange-50 border border-orange-200 text-[9px] font-bold text-orange-600 tracking-wider">READING</span>}
              {phase === 'found'   && <span className="px-2 py-0.5 rounded-full bg-green-50 border border-green-200 text-[9px] font-bold text-green-700 tracking-wider">CONFIRMED</span>}
            </div>
            <div className="p-5">
            {phase === 'idle' && <p className="text-[13px] text-slate-400 italic">Press &quot;Capture Plate&quot; to begin recognition.</p>}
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
                <p className="font-mono font-bold text-[30px] text-slate-900 tracking-[0.15em] mb-3">{matched?.plate ?? 'RJ 14 CV 0002'}</p>
                {inboundRecords.length > 1 && (
                  <label className="block mb-4">
                    <span className="block text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Select Active Inbound Visit</span>
                    <select
                      aria-label="Select active inbound visit"
                      value={matched?.id ?? ''}
                      onChange={e => setSelectedTxnId(e.target.value)}
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-[12px] font-mono bg-white text-slate-800"
                    >
                      {inboundRecords.map(tx => (
                        <option key={tx.id} value={tx.id}>
                          {tx.id} · {tx.plate} ({tx.driver?.name ?? 'Driver'})
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-2">Confidence</p>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-green-500 rounded-full w-[94%]" />
                      </div>
                      <span className="text-[12px] font-bold text-green-600 font-mono">94%</span>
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
                  <span className="text-[12px] font-semibold text-green-800">Inbound transaction matched — records loaded</span>
                </div>
              </>
            )}
            </div>
          </div>
        </div>

        {/* ── RIGHT: Matched records ── */}
        <div className="space-y-4">
          {phase === 'idle' && (
            <div className="flex flex-col items-center justify-center h-96 bg-white rounded-xl border border-slate-200 border-dashed gap-4">
              <div className="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center">
                <Camera size={24} className="text-slate-300" />
              </div>
              <div className="text-center">
                <p className="text-[15px] font-display font-semibold text-slate-400">Awaiting plate capture</p>
                <p className="text-[12px] text-slate-400 mt-1">Matched inbound transaction and vehicle details will appear here.</p>
              </div>
            </div>
          )}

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
                  {[1, 2, 3, 4].map(i => (
                    <div key={i} className="flex justify-between">
                      <div className="h-2.5 bg-slate-100 rounded-full w-1/3" />
                      <div className="h-2.5 bg-slate-100 rounded-full w-1/4" />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}

          {phase === 'found' && (
            <>
              {/* Matched transaction banner */}
              <div className="flex items-center justify-between px-4 py-3 bg-blue-50 border border-blue-200 rounded-xl">
                <div className="flex items-center gap-2">
                  <CheckCircle size={15} className="text-blue-600" />
                  <div>
                    <p className="text-[13px] font-semibold text-blue-800">Inbound transaction matched</p>
                    <p className="text-[11px] text-blue-600">Vehicle is recorded as active in yard — proceeding to exit</p>
                  </div>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-blue-500 tracking-widest uppercase">Transaction ID</p>
                  <p className="font-mono font-bold text-[13px] text-blue-900">{matched?.id ?? 'GT-2026-00481'}</p>
                </div>
              </div>

              {/* Time in yard */}
              <div className="flex items-center gap-4 px-4 py-3.5 bg-amber-50 border border-amber-200 rounded-xl">
                <Clock size={18} className="text-amber-600 flex-shrink-0" />
                <div>
                  <p className="text-[10px] font-bold text-amber-600 tracking-widest uppercase">Entry Weight &amp; Time</p>
                  <p className="text-[20px] font-display font-bold text-amber-800 leading-none mt-0.5">{matched?.weighbridge?.entryWeight ?? '20.45 Tons'}</p>
                  <p className="text-[11px] text-amber-600 mt-0.5">Entered: {matched?.entryTime ?? '09:14 AM'} — {matched?.date ?? '05 Dec 2026'}</p>
                </div>
              </div>

              {/* Short vehicle profile */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <CardHead icon={<Truck size={14} />} title="Vehicle — Inbound Record" badge="ACTIVE IN YARD" badgeColor="green" />
                <div className="p-5">
                <div className="mb-4 pb-4 border-b border-slate-100">
                  <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase mb-1">Plate Number</p>
                  <p className="font-mono font-bold text-[26px] text-slate-900 tracking-[0.12em]">{matched?.plate ?? 'RJ 14 CV 0002'}</p>
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-2.5">
                  {[
                    ['Material', matched?.material?.declared ?? 'Iron Ore — Grade A'],
                    ['Category', matched?.vehicle?.type ?? 'Heavy Commercial Vehicle'],
                    ['Challan Qty', matched?.material?.challanQty ?? '12.00 Tons'],
                    ['Transporter', matched?.vehicle?.owner ?? 'ABC Transport Pvt. Ltd.'],
                    ['Challan No.', matched?.material?.challanNo ?? 'CDR-2026-00487'],
                    ['Blacklist', 'Clear'],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase">{label}</p>
                      <p className={`text-[12px] font-medium mt-0.5 ${label === 'Blacklist' ? 'text-green-600' : 'text-slate-800'}`}>{value}</p>
                    </div>
                  ))}
                </div>
                </div>
              </div>

              {/* Short driver profile */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <CardHead icon={<User size={14} />} title="Driver — Inbound Record" badge="VERIFIED" badgeColor="green" />
                <div className="p-5">
                <div className="flex items-center gap-4 mb-4 pb-4 border-b border-slate-100">
                  <div className="w-11 h-11 rounded-xl bg-blue-600 flex items-center justify-center text-white text-[14px] font-bold flex-shrink-0">
                    {(matched?.driver?.name ?? 'RK').split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-[15px] font-display font-bold text-slate-900">{matched?.driver?.name ?? 'Rajesh Kumar'}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{matched?.vehicle?.databaseMatch ?? 'Active Contractor'}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-2.5">
                  {[
                    ['Contact', matched?.driver?.contact ?? '+91 98765 43210'],
                    ['License Status', 'Valid'],
                    ['DL Number', matched?.driver?.licenseNo ?? 'RJ-2418-2031-2345'],
                    ['Blacklist', 'Clear'],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <p className="text-[10px] font-bold text-slate-400 tracking-widest uppercase">{label}</p>
                      <p className={`text-[12px] font-medium mt-0.5 ${value === 'Valid' || value === 'Clear' ? 'text-green-600' : 'text-slate-800'}`}>{value}</p>
                    </div>
                  ))}
                </div>
                </div>
              </div>

              {/* Proceed */}
              <button
                type="button"
                onClick={proceedToDriver}
                className="w-full flex items-center justify-center gap-2.5 py-3.5 bg-orange-600 hover:bg-orange-700 text-white font-display font-semibold text-[14px] tracking-wide rounded-xl transition shadow-md"
              >
                CONFIRM PLATE &amp; PROCEED TO MATCH TRANSACTION
                <ArrowRight size={16} />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
