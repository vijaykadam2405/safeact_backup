import { RegistryRecord } from '../../components/RegistryRecord'
import { realWorkspace } from '@/auth/workspace'
import { useNavigate, useParams } from '@/features/anpr/navigation';
import { useAnprCollection } from '../../state/AnprProvider';
import { DRIVERS } from './DriversList';
import { ArrowLeft, CheckCircle, Truck } from 'lucide-react';

const logs = [
  { timestamp: 'Today 09:14', plate: 'MH 12 AB 1234', gate: 'GATE-04 (North Entry)', action: 'ENTRY VERIFIED', guard: 'Officer R. Prasad' },
  { timestamp: 'Yesterday 14:15', plate: 'MH 12 AB 1234', gate: 'GATE-04 (North Entry)', action: 'ENTRY VERIFIED', guard: 'Officer R. Prasad' },
  { timestamp: 'Yesterday 18:22', plate: 'MH 12 AB 1234', gate: 'GATE-04 (North Exit)', action: 'EXIT AUTHORIZED', guard: 'Officer A. K. Sinha' },
  { timestamp: '10 Oct 11:20', plate: 'MH 12 AB 1234', gate: 'GATE-04 (North Entry)', action: 'ENTRY VERIFIED', guard: 'Officer R. Prasad' },
  { timestamp: '10 Oct 14:40', plate: 'MH 12 AB 1234', gate: 'GATE-04 (North Exit)', action: 'EXIT AUTHORIZED', guard: 'Officer A. K. Sinha' },
];

export default function DriverDetails() {
  const { id } = useParams();
  const [drivers, setDrivers] = useAnprCollection('drivers', DRIVERS);
  const driver = drivers.find(item => item.id === id || item.name.toLowerCase().replace(/\s+/g, '-') === id) ?? (id ? undefined : drivers[0]);
  const navigate = useNavigate();

  if (realWorkspace) return <RegistryRecord
    title="Driver information"
    backLabel="Back to drivers"
    onBack={() => navigate('/drivers')}
    fields={{ Name: driver?.name, Contact: driver?.phone, 'Licence number': driver?.dl, 'Licence expiry': driver?.dlExp, Availability: driver?.avail }}
    sections={['Documents', 'Visit history', 'Assigned vehicle']}
  />
  if (!driver) return <section><h2>Driver not found</h2><button onClick={() => navigate('/drivers')}>Back to drivers</button></section>;
  const editContact = () => {
    const phone = window.prompt('Primary contact number', driver.phone)?.trim();
    if (phone) setDrivers(current => current.map(item => item.id === driver.id ? { ...item, phone } : item));
  };
  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <button aria-label="Back to drivers" onClick={() => navigate('/drivers')} className="text-slate-500 hover:text-slate-800 transition">
            <ArrowLeft size={16} />
          </button>
          <div className="w-14 h-14 rounded-full bg-blue-600 flex items-center justify-center text-white text-[18px] font-bold">{driver.name.split(/\s+/).slice(0, 2).map(word => word[0]).join('')}</div>
          <div>
            <h2 className="text-[22px] font-display font-bold text-slate-900">{driver.name}</h2>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-[12px] text-slate-500">Registered Driver Profile</span>
              <span className="text-slate-300">·</span>
              <span className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-50 border border-green-200 text-[10px] font-bold text-green-700">
                <CheckCircle size={10} /> ACTIVE OPERATOR
              </span>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={editContact} className="px-4 py-2 border border-slate-300 rounded-lg text-[13px] font-medium text-slate-600 hover:bg-slate-50 transition">Edit contact number</button>
        </div>
      </div>

      {/* 3 info cards */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-[13px] font-semibold text-slate-700 mb-3">Personal & Compliance Details</h3>
          <div className="space-y-2.5">
            {[
              ['Full Registered Name', driver.name],
              ['Primary Contact', driver.phone],
              ['DL License Number', driver.dl],
              ['Yard Status Permitted', 'Authorized Contractor (Yes)'],
            ].map(([l, v]) => (
              <div key={l}>
                <p className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">{l}</p>
                <p className={`text-[13px] font-medium mt-0.5 ${l === 'Yard Status Permitted' ? 'text-green-600' : l === 'DL License Number' ? 'font-mono text-slate-800' : 'text-slate-800'}`}>{v}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-[13px] font-semibold text-slate-700 mb-3">Associated Fleet Vehicles</h3>
          <div className="space-y-3">
            {[
              { plate: 'MH 12 AB 1234', type: 'Heavy Dumper Truck' },
              { plate: 'DL 03 XY 8847', type: 'Heavy Cargo Carrier' },
            ].map(v => (
              <div key={v.plate} className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg border border-slate-200">
                <Truck size={15} className="text-slate-500 flex-shrink-0" />
                <div>
                  <p className="font-mono font-bold text-[13px] text-slate-900 tracking-wide">{v.plate}</p>
                  <p className="text-[11px] text-slate-500">{v.type}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-[13px] font-semibold text-slate-700 mb-3">Visit Activity Stats</h3>
          <div className="space-y-3">
            {[
              { label: 'Total Logs', value: '89 registered trans.' },
              { label: 'Last Transit Visit', value: 'Today (Gate-04 Entry)' },
              { label: 'Incident Flags', value: '0 flags', green: true },
            ].map(({ label, value, green }) => (
              <div key={label} className="flex items-center justify-between">
                <span className="text-[12px] text-slate-500">{label}</span>
                <span className={`text-[13px] font-semibold ${green ? 'text-green-600' : 'text-slate-800'}`}>{value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Security logs table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="text-[14px] font-display font-semibold text-slate-800">Recent Security Verification Logs</h3>
        </div>
        <table className="w-full">
          <thead>
            <tr className="bg-slate-50">
              {['Timestamp', 'Vehicle Plate', 'Gate Location', 'Action', 'Verifying Guard'].map(h => (
                <th key={h} className="px-5 py-3 text-left text-[10px] font-bold text-slate-500 tracking-widest uppercase">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {logs.map((row, i) => (
              <tr key={i} className="border-t border-slate-100 hover:bg-slate-50/50 transition-colors">
                <td className="px-5 py-3.5 font-mono text-[12px] text-slate-500">{row.timestamp}</td>
                <td className="px-5 py-3.5 font-mono font-semibold text-[13px] text-blue-600 tracking-wide">{row.plate}</td>
                <td className="px-5 py-3.5 text-[12px] text-slate-600">{row.gate}</td>
                <td className="px-5 py-3.5">
                  <span className={`text-[11px] font-bold ${row.action.includes('ENTRY') ? 'text-green-600' : 'text-teal-600'}`}>{row.action}</span>
                </td>
                <td className="px-5 py-3.5 text-[12px] text-slate-600">{row.guard}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
