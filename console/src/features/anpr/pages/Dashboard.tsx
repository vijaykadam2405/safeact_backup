import { realWorkspace } from '@/auth/workspace'
import { useNavigate } from '@/features/anpr/navigation';
import { Eye, ChevronRight, TrendingUp, AlertTriangle, Clock, FileText, CheckCircle, XCircle } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

const recentDetections = realWorkspace ? [] : [
  { plate: 'MH 12 AB 4587', driver: 'Rajesh K.', company: 'ABC Logistics', time: '10:41:22', status: 'Approved', img: 'bg-blue-100' },
  { plate: 'KA 03 X 9921', driver: 'Unknown', company: 'Unregistered', time: '10:38:15', status: 'Pending', img: 'bg-slate-200' },
  { plate: 'DL 4C AB 1234', driver: 'Amit S.', company: 'Vendor FastFix', time: '10:35:01', status: 'Approved', img: 'bg-red-100' },
  { plate: 'UP 16 Z 8888', driver: 'Suresh V.', company: 'Blacklisted', time: '10:30:45', status: 'Denied', img: 'bg-slate-900' },
  { plate: 'HR 26 BC 9901', driver: 'Rajesh Yadav', company: 'FastFreight', time: '10:22:10', status: 'Approved', img: 'bg-green-100' },
];

const hourlyActivity = realWorkspace ? [] : [
  { h: '06', entries: 8, exits: 3 },
  { h: '07', entries: 15, exits: 9 },
  { h: '08', entries: 24, exits: 17 },
  { h: '09', entries: 31, exits: 22 },
  { h: '10', entries: 28, exits: 24 },
  { h: '11', entries: 19, exits: 20 },
  { h: '12', entries: 12, exits: 14 },
  { h: '13', entries: 5, exits: 6 },
];

const verdictData = [
  { name: 'Approved', value: 134, color: 'var(--ok)' },
  { name: 'Pending', value: 5,   color: 'var(--warn)' },
  { name: 'Denied',  value: 3,   color: 'var(--crit)' },
];

const materialFlow = realWorkspace ? [] : [
  { name: 'Iron Ore',     inbound: 4200, outbound: 0 },
  { name: 'Limestone',    inbound: 3100, outbound: 0 },
  { name: 'Coal',         inbound: 2800, outbound: 0 },
  { name: 'Flyash',       inbound: 0,    outbound: 5000 },
  { name: 'Cement',       inbound: 0,    outbound: 1000 },
];

const overstayRows = realWorkspace ? [] : [
  { plate: 'MH 12 QQ 2021', driver: 'Satish Sawant', elapsed: '9h 40m', level: 'red' },
  { plate: 'UP 16 AT 7732', driver: 'Vipin Kumar',   elapsed: '6h 55m', level: 'amber' },
  { plate: 'GJ 01 ZZ 9090', driver: 'Manish Patel',  elapsed: '5h 30m', level: 'amber' },
];

const docsExpiring = realWorkspace ? [] : [
  { plate: 'DL 03 XY 8847', type: 'National Permit',      days: 2 },
  { plate: 'KA 51 MM 3020', type: 'Insurance',             days: 5 },
  { plate: 'HR 26 BC 9901', type: 'Fitness Certificate',   days: 6 },
  { plate: 'AP 21 TT 4455', type: 'PUC Certificate',       days: 7 },
];

function StatusPill({ status }: { status: string }) {
  const map: Record<string, string> = {
    Approved: 'bg-green-50 text-green-700 border border-green-200',
    Pending:  'bg-amber-50 text-amber-700 border border-amber-200',
    Denied:   'bg-red-50 text-red-700 border border-red-200',
  };
  return (
    <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${map[status] || 'bg-slate-100 text-slate-600'}`}>
      {status}
    </span>
  );
}

export default function Dashboard({ shared = false }: { shared?: boolean }) {
  const navigate = useNavigate();

  return (
    <div className="p-6 space-y-5">

      {/* ── Row 1: KPI tiles ── */}
      <div className="grid grid-cols-5 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5"><p className="text-[10px] font-bold text-slate-500 tracking-widest uppercase">Vehicles inside</p><p className="text-[30px] font-display font-bold text-slate-900">{realWorkspace ? '—' : '47'}</p><p className="text-[11px] text-slate-500 mt-1">{realWorkspace ? '—' : '47% yard capacity'}</p></div>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <p className="text-[11px] font-semibold text-slate-500 tracking-wider uppercase">Entries Today</p>
          <p className="text-[32px] font-display font-bold text-slate-900 leading-none mt-2">{realWorkspace ? '—' : '142'}</p>
          <div className="flex items-center gap-1 mt-3">
            {!realWorkspace && <TrendingUp size={12} className="text-green-600" />}
            <p className="text-[11px] text-green-600 font-medium">{realWorkspace ? '—' : '+12% vs yesterday'}</p>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <p className="text-[11px] font-semibold text-slate-500 tracking-wider uppercase">Exits Today</p>
          <p className="text-[32px] font-display font-bold text-slate-900 leading-none mt-2">{realWorkspace ? '—' : '95'}</p>
          <p className="text-[11px] text-slate-400 font-medium mt-3">{realWorkspace ? '—' : 'Active flow stable'}</p>
        </div>

        <div className="bg-red-50 border border-red-200 rounded-xl shadow-sm p-5">
          <p className="text-[11px] font-bold text-red-700 tracking-wider uppercase">Blocked Today</p>
          <p className="text-[32px] font-display font-bold text-red-600 leading-none mt-2">{realWorkspace ? '—' : '1'}</p>
          <p className="text-[11px] text-red-600 mt-3">{realWorkspace ? '—' : 'Blacklist match'}</p>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-xl shadow-sm p-5">
          <p className="text-[11px] font-bold text-amber-700 tracking-wider uppercase">Verification Reqd</p>
          <p className="text-[32px] font-display font-bold text-amber-600 leading-none mt-2">{realWorkspace ? '—' : '3'}</p>
          <p className="text-[11px] text-amber-600 mt-3">{realWorkspace ? '—' : 'Needs review'}</p>
        </div>
      </div>

      {/* ── Row 2: Gate activity chart + Verdicts donut + Material flow ── */}
      <div className="grid grid-cols-12 gap-5">

        {/* Gate activity bar chart — 5 cols */}
        <div className="col-span-5 bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-[14px] font-display font-semibold text-slate-800">Gate Activity — Today by Hour</h3>
            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-blue-500 inline-block" />Entries</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-slate-400 inline-block" />Exits</span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={hourlyActivity} barGap={3} barCategoryGap="30%">
              <XAxis dataKey="h" tick={{ fontSize: 11, fill: 'var(--ink-3)' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--ink-3)' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid var(--line)' }} cursor={{ fill: 'var(--surface-2)' }} />
              <Bar dataKey="entries" fill="var(--accent)" radius={[3, 3, 0, 0]} />
              <Bar dataKey="exits"   fill="var(--ink-3)" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Verdicts donut — 3 cols */}
        <div className="col-span-3 bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-[14px] font-display font-semibold text-slate-800 mb-3">Verdicts Today</h3>
          <div className="flex items-center justify-center">
            <PieChart width={130} height={130}>
              <Pie data={realWorkspace ? [] : verdictData} cx={65} cy={65} innerRadius={38} outerRadius={60} dataKey="value" paddingAngle={3}>
                {verdictData.map((d, i) => <Cell key={i} fill={d.color} />)}
              </Pie>
            </PieChart>
          </div>
          <div className="space-y-2 mt-2">
            {verdictData.map(d => (
              <div key={d.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                  <span className="text-[12px] text-slate-600">{d.name}</span>
                </div>
                <span className="font-mono font-bold text-[13px] text-slate-800">{realWorkspace ? '—' : d.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Material flow bar chart — 4 cols */}
        <div className="col-span-4 bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-[14px] font-display font-semibold text-slate-800">Material Flow (Tonnes)</h3>
            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-green-500 inline-block" />In</span>
              <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-orange-400 inline-block" />Out</span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={materialFlow} barGap={3} barCategoryGap="30%" layout="vertical">
              <XAxis type="number" tick={{ fontSize: 10, fill: 'var(--ink-3)' }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: 'var(--ink-2)' }} axisLine={false} tickLine={false} width={60} />
              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid var(--line)' }} cursor={{ fill: 'var(--surface-2)' }} />
              <Bar dataKey="inbound"  fill="var(--ok)" radius={[0, 3, 3, 0]} />
              <Bar dataKey="outbound" fill="var(--warn)" radius={[0, 3, 3, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {!shared && <>
      {/* ── Row 3: Overstay watchlist + Docs expiring ── */}
      <div className="grid grid-cols-12 gap-5">

        {/* Overstay watchlist — 8 cols */}
        <div className="col-span-8 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Clock size={15} className="text-amber-500" />
              <h3 className="text-[14px] font-display font-semibold text-slate-800">Overstay Watchlist</h3>
            </div>
            <button onClick={() => navigate('/vehicles')} className="flex items-center gap-1 text-[12px] text-blue-600 hover:text-blue-800 font-medium transition">
              View all <ChevronRight size={13} />
            </button>
          </div>
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50">
                {['Plate', 'Driver', 'Time in Yard', 'Status', 'Action'].map(h => (
                  <th key={h} className="px-5 py-3 text-left text-[10px] font-bold text-slate-500 tracking-widest uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {overstayRows.map((r, i) => (
                <tr key={i} className={`border-t border-slate-100 ${r.level === 'red' ? 'bg-red-50/40' : 'bg-amber-50/30'}`}>
                  <td className="px-5 py-3.5">
                    <span className="font-mono font-bold text-[13px] text-slate-900">{r.plate}</span>
                  </td>
                  <td className="px-5 py-3.5 text-[13px] text-slate-700">{r.driver}</td>
                  <td className="px-5 py-3.5">
                    <span className={`flex items-center gap-1.5 text-[13px] font-semibold font-mono ${r.level === 'red' ? 'text-red-600' : 'text-amber-600'}`}>
                      {r.level === 'red' ? <XCircle size={13} /> : <AlertTriangle size={13} />}
                      {r.elapsed}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${r.level === 'red' ? 'bg-red-50 text-red-700 border-red-200' : 'bg-amber-50 text-amber-700 border-amber-200'}`}>
                      {r.level === 'red' ? 'OVERSTAY' : 'WARNING'}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <button onClick={() => navigate('/gate/exit/match')} className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold transition">
                      Process Exit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Documents expiring — 4 cols */}
        <div className="col-span-4 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-100">
            <FileText size={15} className="text-amber-500" />
            <h3 className="text-[14px] font-display font-semibold text-slate-800">Documents Expiring in 7 Days</h3>
          </div>
          <div className="divide-y divide-slate-100">
            {docsExpiring.map((d, i) => (
              <div key={i} className="px-5 py-3.5 flex items-center justify-between hover:bg-slate-50/50 transition">
                <div>
                  <p className="font-mono font-bold text-[13px] text-slate-900">{d.plate}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{d.type}</p>
                </div>
                <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                  d.days <= 3 ? 'bg-red-50 text-red-700 border-red-200' : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}>
                  {d.days}d left
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Row 4: Recent vehicle entries + Security summary ── */}
      <div className="grid grid-cols-12 gap-5">

        {/* Recent vehicle entries table — 8 cols */}
        <div className="col-span-8 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h3 className="text-[14px] font-display font-semibold text-slate-800">Recent Vehicle Entries</h3>
            <button onClick={() => navigate('/audit')} className="flex items-center gap-1 text-[12px] text-blue-600 hover:text-blue-800 font-medium transition">
              View Full Log <ChevronRight size={13} />
            </button>
          </div>
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50">
                {['Plate', 'Driver / Company', 'Time', 'Status', 'Action'].map(h => (
                  <th key={h} className="px-5 py-3 text-left text-[10px] font-bold text-slate-500 tracking-widest uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {recentDetections.map((row, i) => (
                <tr key={i} className="border-t border-slate-100 hover:bg-slate-50/50 transition-colors">
                  <td className="px-5 py-3.5">
                    <span className="font-mono font-semibold text-[13px] text-slate-800 tracking-wide">{row.plate}</span>
                  </td>
                  <td className="px-5 py-3.5">
                    <p className={`text-[13px] font-medium ${row.driver === 'Unknown' ? 'italic text-slate-400' : 'text-slate-800'}`}>{row.driver}</p>
                    <p className={`text-[11px] ${row.company === 'Blacklisted' ? 'text-red-600 font-semibold' : row.company === 'Unregistered' ? 'text-amber-600' : 'text-slate-500'}`}>{row.company}</p>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="font-mono text-[12px] text-slate-500">{row.time}</span>
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusPill status={row.status} />
                  </td>
                  <td className="px-5 py-3.5">
                    <button onClick={() => navigate('/transaction/GT-2026-00481')} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-[12px] font-medium text-slate-600 hover:bg-slate-100 transition">
                      <Eye size={13} /> Review
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Security summary — 4 cols */}
        <div className="col-span-4 bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <h3 className="text-[14px] font-display font-semibold text-slate-800 mb-4">Security Log Summary</h3>
          <div className="space-y-3">
            {[
              { label: 'System Authorized', value: '134', icon: <CheckCircle size={15} className="text-green-600" />, color: 'text-green-600' },
              { label: 'Manual Override', value: '4', icon: <AlertTriangle size={15} className="text-amber-600" />, color: 'text-amber-600' },
              { label: 'Blocked / Rejected', value: '3', icon: <XCircle size={15} className="text-red-600" />, color: 'text-red-600' },
              { label: 'Pending Review', value: '5', icon: <Clock size={15} className="text-blue-600" />, color: 'text-blue-600' },
            ].map(({ label, value, icon, color }) => (
              <div key={label} className="flex items-center justify-between py-2.5 border-b border-slate-100 last:border-0">
                <div className="flex items-center gap-2">
                  {icon}
                  <span className="text-[13px] text-slate-600">{label}</span>
                </div>
                <span className={`text-[15px] font-display font-bold ${color}`}>{realWorkspace ? '—' : value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      </>}
    </div>
  );
}
