import { RegistryRecord } from '../../components/RegistryRecord'
import { realWorkspace } from '@/auth/workspace'
import { useNavigate, useParams } from '@/features/anpr/navigation';
import { ArrowLeft, Truck, CheckCircle, ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { useAnprCollection } from '../../state/AnprProvider';
import { ALL_VEHICLES } from './VehiclesList';

const tabs = ['Overview', 'Visit History', 'Drivers', 'Security', 'Audit'];

const recentVisits = [
  { date: 'Today', entry: '09:14 AM', exit: '01:46 PM', duration: '4h 32m', material: 'Iron Ore', weight: '12,000 kg', status: 'COMPLETED' },
  { date: '12 Oct', entry: '10:20 AM', exit: '02:05 PM', duration: '3h 45m', material: 'Coal Grade-A', weight: '18,200 kg', status: 'COMPLETED' },
  { date: '10 Oct', entry: '08:45 AM', exit: '12:30 PM', duration: '3h 45m', material: 'Iron Ore', weight: '11,500 kg', status: 'COMPLETED' },
];

export default function VehicleDetails() {
  const { id } = useParams();
  const vehiclePlate = id ? id.replace(/-/g, ' ') : 'MH 12 AB 1234';
  const [vehicles, setVehicles] = useAnprCollection('vehicles', ALL_VEHICLES);
  const vehicle = vehicles.find(item => item.plate.replace(/\s+/g, '').toUpperCase() === vehiclePlate.replace(/\s+/g, '').toUpperCase());
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('Overview');

  if (realWorkspace) return <RegistryRecord
    title="Vehicle information"
    backLabel="Back to vehicles"
    onBack={() => navigate('/vehicles')}
    fields={{ 'Plate number': vehicle?.plate, 'Vehicle type': vehicle?.type, Owner: vehicle?.owner, Transporter: vehicle?.transporter, Capacity: vehicle?.capacity }}
    sections={['Visit history', 'Security', 'Audit']}
  />
  if (!vehicle) return <section><h2>Vehicle not found</h2><button onClick={() => navigate('/vehicles')}>Back to vehicles</button></section>;
  const editOwner = () => {
    const owner = window.prompt('Vehicle owner', vehicle.owner)?.trim();
    if (owner) setVehicles(current => current.map(item => item.plate === vehicle.plate ? { ...item, owner } : item));
  };
  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/vehicles')} className="flex items-center gap-1.5 text-slate-500 hover:text-slate-800 transition">
            <ArrowLeft size={16} />
          </button>
          <div>
            <div className="flex items-center gap-3">
              <h2 className="font-mono font-bold text-[26px] text-slate-900 tracking-[0.08em]">{vehiclePlate}</h2>
              <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold border border-slate-200 flex items-center gap-1.5">
                <Truck size={12} /> {vehicle?.type ?? 'Heavy truck'}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold border border-slate-200">{vehicle?.status ?? 'Sample'}</span>
            </div>
            <p className="text-[12px] text-slate-500 mt-1">{[vehicle.owner, vehicle.transporter].filter(Boolean).join(' · ')}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={editOwner} className="px-4 py-2 border border-slate-300 rounded-lg text-[13px] font-medium text-slate-600 hover:bg-slate-50 transition">Edit owner</button>
          <button onClick={() => navigate('/gate/exit/match')} className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-[13px] font-semibold text-white transition">
            Process Exit <ArrowRight size={13} />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-0 border-b border-slate-200">
        {tabs.map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-5 py-3 text-[13px] font-medium transition border-b-2 -mb-px ${
              activeTab === tab
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-[1fr_280px] gap-5">
        {/* Left content */}
        <div className="space-y-4">
          {/* Vehicle info card */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <h3 className="text-[14px] font-display font-semibold text-slate-800 mb-4">Vehicle Information</h3>
            <div className="grid grid-cols-2 gap-y-3 gap-x-6">
              {[
                ['Plate Number', vehiclePlate],
                ['Manufacturer', 'Tata Motors'],
                ['Model', '4923.TCX / Prima'],
                ['Category', vehicle?.type ?? 'Heavy Commercial Vehicle'],
                ['Color', 'White'],
                ['Payload Capacity', vehicle?.capacity ?? '25,000 kg'],
                ['Registered Vendor', vehicle?.transporter ?? 'ABC Transport Pvt. Ltd.'],
                ['Database Match', 'Active Contractor'],
              ].map(([l, v]) => (
                <div key={l}>
                  <p className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">{l}</p>
                  <p className={`text-[13px] font-medium mt-0.5 ${l === 'Plate Number' ? 'font-mono text-slate-900 tracking-wide' : l === 'Database Match' ? 'text-green-600' : 'text-slate-800'}`}>{v}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Current driver */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <h3 className="text-[14px] font-display font-semibold text-slate-800 mb-4">Current Driver</h3>
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-blue-600 flex items-center justify-center text-white text-[15px] font-bold flex-shrink-0">RK</div>
              <div>
                <p className="text-[15px] font-semibold text-slate-900">Rajesh Kumar</p>
                <p className="text-[11px] text-slate-500">ID: EMP-98341 · License: DL-03-20220184</p>
                <span className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded-full bg-green-50 border border-green-200 text-[10px] font-bold text-green-700">
                  <CheckCircle size={10} /> ACTIVE OPERATOR
                </span>
              </div>
            </div>
          </div>

          {/* Visit statistics */}
          <div className="grid grid-cols-4 gap-3">
            {[
              { label: 'Total Visits', value: '89' },
              { label: 'This Month', value: '14' },
              { label: 'Avg Duration', value: '3.2h' },
              { label: 'Incident Flags', value: '0', green: true },
            ].map(({ label, value, green }) => (
              <div key={label} className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 text-center">
                <p className={`text-[24px] font-display font-bold ${green ? 'text-green-600' : 'text-slate-900'}`}>{value}</p>
                <p className="text-[11px] text-slate-500 mt-1">{label}</p>
              </div>
            ))}
          </div>

          {/* Recent visits table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="text-[14px] font-display font-semibold text-slate-800">Recent Visit Logs</h3>
            </div>
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50">
                  {['Date', 'Entry', 'Exit', 'Duration', 'Material', 'Net Weight', 'Status'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-[10px] font-bold text-slate-500 tracking-widest uppercase">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recentVisits.map((row, i) => (
                  <tr key={i} className="border-t border-slate-100 hover:bg-slate-50/50 transition-colors">
                    <td className="px-4 py-3 text-[12px] font-medium text-slate-700">{row.date}</td>
                    <td className="px-4 py-3 font-mono text-[12px] text-slate-500">{row.entry}</td>
                    <td className="px-4 py-3 font-mono text-[12px] text-slate-500">{row.exit}</td>
                    <td className="px-4 py-3 text-[12px] text-slate-700">{row.duration}</td>
                    <td className="px-4 py-3 text-[12px] text-slate-700">{row.material}</td>
                    <td className="px-4 py-3 font-mono text-[12px] text-slate-700">{row.weight}</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full bg-green-50 border border-green-200 text-[10px] font-bold text-green-700">{row.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right — Live yard status */}
        <div className="space-y-4">
          <div className="gt-yard-status rounded-xl p-5 text-white">
            <p className="text-[10px] font-bold tracking-widest uppercase text-blue-200 mb-2">Live Yard Status</p>
            <div className="flex items-center gap-2 mb-3">
              <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
              <span className="text-[13px] font-semibold">Currently Inside Yard</span>
            </div>
            <p className="text-[28px] font-display font-bold">4h 32m</p>
            <p className="text-[11px] text-blue-200 mt-1">Entered at 09:14 AM · Gate 04</p>
            <div className="mt-4 pt-4 border-t border-white/20 space-y-1.5">
              <div className="flex justify-between text-[12px]">
                <span className="text-blue-200">Material</span>
                <span className="font-semibold">Iron Ore</span>
              </div>
              <div className="flex justify-between text-[12px]">
                <span className="text-blue-200">Driver</span>
                <span className="font-semibold">Rajesh Kumar</span>
              </div>
              <div className="flex justify-between text-[12px]">
                <span className="text-blue-200">Trans ID</span>
                <span className="font-mono text-[11px]">GT-2026-00481</span>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <h3 className="text-[13px] font-semibold text-slate-700 mb-3">Quick Actions</h3>
            <div className="space-y-2">
              <button onClick={() => navigate('/gate/exit/match')} className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-[13px] font-semibold rounded-lg transition">
                Process Exit Now
              </button>
              <button onClick={() => navigate(`/transaction/${encodeURIComponent(vehicle.txn)}`)} className="w-full py-2.5 border border-slate-300 text-slate-600 text-[13px] font-medium rounded-lg hover:bg-slate-50 transition">
                View Full Transaction
              </button>

            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
