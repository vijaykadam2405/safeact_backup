import { realWorkspace } from '@/auth/workspace'
import { useParams } from 'react-router-dom';
import { useNavigate } from '@/features/anpr/navigation';
import { useSession } from '@/auth/SessionProvider';
import { exportCsv } from '../export';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Download, Calendar, TrendingUp, Truck, LogIn, LogOut, Ban } from 'lucide-react';

type Period = 'daily' | 'monthly' | 'yearly';

const DAILY_DATA = [
  { label: 'Mon 26', entries: 142, exits: 95,  blocked: 1 },
  { label: 'Tue 27', entries: 118, exits: 102, blocked: 3 },
  { label: 'Wed 28', entries: 155, exits: 148, blocked: 0 },
  { label: 'Thu 29', entries: 134, exits: 130, blocked: 2 },
  { label: 'Fri 30', entries: 160, exits: 155, blocked: 1 },
  { label: 'Sat 31', entries: 88,  exits: 80,  blocked: 0 },
  { label: 'Sun 01', entries: 45,  exits: 40,  blocked: 0 },
];

const MONTHLY_DATA = [
  { label: 'Jan', entries: 3120, exits: 3045, blocked: 28, trips: 3045 },
  { label: 'Feb', entries: 2890, exits: 2801, blocked: 19, trips: 2801 },
  { label: 'Mar', entries: 3340, exits: 3300, blocked: 35, trips: 3300 },
  { label: 'Apr', entries: 3100, exits: 3050, blocked: 22, trips: 3050 },
  { label: 'May', entries: 3500, exits: 3450, blocked: 30, trips: 3450 },
  { label: 'Jun', entries: 3200, exits: 3180, blocked: 18, trips: 3180 },
  { label: 'Jul', entries: 3410, exits: 3390, blocked: 25, trips: 3390 },
  { label: 'Aug', entries: 2800, exits: 2750, blocked: 15, trips: 2750 },
];

const YEARLY_DATA = [
  { label: '2021', entries: 32100, exits: 31800, blocked: 215, trips: 31800 },
  { label: '2022', entries: 38400, exits: 37900, blocked: 280, trips: 37900 },
  { label: '2023', entries: 41200, exits: 40700, blocked: 310, trips: 40700 },
  { label: '2024', entries: 39800, exits: 39200, blocked: 295, trips: 39200 },
  { label: '2025', entries: 44100, exits: 43600, blocked: 330, trips: 43600 },
  { label: '2026', entries: 26360, exits: 25800, blocked: 153, trips: 25800 },
];

function StatTile({ icon, label, value, sub, accent }: { icon: React.ReactNode; label: string; value: string | number; sub?: string; accent?: string }) {
  return (
    <div className={`bg-white rounded-xl border shadow-sm p-5 ${accent || 'border-slate-200'}`}>
      <div className="flex items-center gap-2 mb-3">
        <span className="text-slate-400">{icon}</span>
        <p className="text-[10px] font-bold text-slate-500 tracking-widest uppercase">{label}</p>
      </div>
      <p className="text-[28px] font-display font-bold text-slate-900 leading-none">{typeof value === 'number' ? value.toLocaleString() : value}</p>
      {sub && <p className="text-[11px] text-slate-400 mt-1.5">{sub}</p>}
    </div>
  );
}

export default function Reports() {
  const { siteId = '', '*': rawPeriod = '' } = useParams();
  const { isAdmin } = useSession();
  const navigate = useNavigate();
  const segment = rawPeriod.replace(/^\/+|\/+$/g, '').toLowerCase();
  const knownPeriod = segment === '' || segment === 'daily' || segment === 'monthly' || segment === 'yearly';
  if (!knownPeriod) {
    return (
      <div className="p-6 space-y-4">
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <h2 className="text-[18px] font-display font-bold text-slate-900">Report view not found</h2>
          <p className="text-[12px] text-slate-500 mt-1">Unknown report period “{segment}”.</p>
          <button
            type="button"
            onClick={() => navigate('/reports/daily')}
            className="mt-4 px-4 py-2 rounded-lg bg-blue-600 text-white text-[12px] font-semibold"
          >
            Return to Daily Summary
          </button>
        </div>
      </div>
    );
  }
  const period: Period = segment === 'yearly' ? 'yearly' : segment === 'monthly' ? 'monthly' : 'daily';

  const data = realWorkspace ? [] : period === 'daily' ? DAILY_DATA : period === 'monthly' ? MONTHLY_DATA : YEARLY_DATA;
  const totalEntries = data.reduce((s, d) => s + d.entries, 0);
  const totalExits   = data.reduce((s, d) => s + d.exits,   0);
  const totalBlocked = data.reduce((s, d) => s + d.blocked, 0);
  const totalTrips   = data.reduce((s, d) => s + ('trips' in d ? (d as { trips: number }).trips : d.exits), 0);

  const labels: Record<Period, string> = { daily: 'Daily', monthly: 'Monthly', yearly: 'Yearly' };

  return (
    <div className="p-4 sm:p-6 space-y-5 min-w-0">

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-[22px] font-display font-bold text-slate-900">Reports</h2>
          <p className="text-[12px] text-slate-500 mt-0.5">Vehicle movement and gate activity summary</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {(['daily', 'monthly', 'yearly'] as Period[]).map(p => (
            <button key={p} type="button" onClick={() => navigate(`/reports/${p}`)}
              className={`px-5 py-2.5 rounded-xl text-[12px] font-semibold transition border ${period === p ? 'bg-blue-600 text-white border-blue-600 shadow-sm' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}>
              {labels[p]} Summary
            </button>
          ))}
          <button type="button" disabled={!isAdmin(siteId)} onClick={() => { if (isAdmin(siteId)) exportCsv(`safeact-${siteId}-anpr-${period}.csv`, [['Period', 'Entries', 'Exits', 'Blocked', 'Trips'], ...data.map(row => [row.label, row.entries, row.exits, row.blocked, 'trips' in row ? Number(row.trips) : row.exits])]) }} className="flex items-center gap-2 px-4 py-2.5 border border-slate-200 rounded-xl text-[12px] font-medium text-slate-600 hover:bg-slate-50 transition disabled:opacity-45">
            <Download size={13} /> Export
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <StatTile icon={<LogIn size={15} />}    label="Total Entries"          value={totalEntries} sub={`${labels[period]} period`} />
        <StatTile icon={<LogOut size={15} />}   label="Total Exits"            value={totalExits}   sub={`${labels[period]} period`} />
        <StatTile icon={<Truck size={15} />}    label="Completed Trips"        value={totalTrips}   sub="Successfully closed" />
        <StatTile icon={<Ban size={15} />}      label="Blocked Vehicles"       value={totalBlocked} sub="Blacklist / doc / security" accent="border-red-200" />
      </div>

      {/* Chart */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <TrendingUp size={15} className="text-slate-500" />
            <h3 className="text-[14px] font-display font-semibold text-slate-800">{labels[period]} Summary — Entries vs Exits</h3>
          </div>
          <div className="flex items-center gap-3">
            {[['Entries', 'var(--accent)'], ['Exits', 'var(--ink-3)'], ['Blocked', '#ef4444']].map(([l, c]) => (
              <span key={l} className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ backgroundColor: c }} />{l}
              </span>
            ))}
            <button className="flex items-center gap-1.5 text-[11px] text-slate-400 border border-slate-200 px-2.5 py-1 rounded-lg hover:bg-slate-50 transition">
              <Calendar size={11} /> {period === 'daily' ? 'This Week' : period === 'monthly' ? '2026' : 'All Years'}
            </button>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={data} barGap={3} barCategoryGap="30%">
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--ink-3)' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: 'var(--ink-3)' }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid var(--line)' }} cursor={{ fill: 'var(--surface-2)' }} />
            <Bar dataKey="entries" name="Entries" fill="var(--accent)" radius={[3, 3, 0, 0]} />
            <Bar dataKey="exits"   name="Exits"   fill="var(--ink-3)" radius={[3, 3, 0, 0]} />
            <Bar dataKey="blocked" name="Blocked" fill="var(--crit)" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Breakdown table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-slate-50/60">
          <h3 className="text-[13px] font-display font-semibold text-slate-800">{labels[period]} Breakdown</h3>
        </div>
        <table className="w-full">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              {['Period', 'Inbound Entries', 'Outbound Exits', 'Blocked', 'Completed Trips', 'Entry Rate'].map(h => (
                <th key={h} className="px-5 py-3 text-left text-[10px] font-bold text-slate-500 tracking-widest uppercase">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.map((row, i) => {
              const rate = ((row.exits / Math.max(row.entries, 1)) * 100).toFixed(0);
              return (
                <tr key={i} className="hover:bg-slate-50/60 transition-colors">
                  <td className="px-5 py-3 font-semibold text-[13px] text-slate-800">{row.label}</td>
                  <td className="px-5 py-3 font-mono text-[13px] text-blue-700">{row.entries.toLocaleString()}</td>
                  <td className="px-5 py-3 font-mono text-[13px] text-slate-700">{row.exits.toLocaleString()}</td>
                  <td className="px-5 py-3">
                    <span className={`font-mono text-[13px] ${row.blocked > 0 ? 'text-red-600 font-semibold' : 'text-slate-400'}`}>{row.blocked}</span>
                  </td>
                  <td className="px-5 py-3 font-mono text-[13px] text-green-700">{row.exits.toLocaleString()}</td>
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-blue-500 rounded-full" style={{ width: `${rate}%` }} />
                      </div>
                      <span className="text-[11px] font-mono text-slate-600 w-8">{rate}%</span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="bg-slate-50 border-t border-slate-200">
              <td className="px-5 py-3 text-[11px] font-bold text-slate-600 uppercase tracking-wider">Total</td>
              <td className="px-5 py-3 font-mono font-bold text-[13px] text-blue-700">{totalEntries.toLocaleString()}</td>
              <td className="px-5 py-3 font-mono font-bold text-[13px] text-slate-800">{totalExits.toLocaleString()}</td>
              <td className="px-5 py-3 font-mono font-bold text-[13px] text-red-600">{totalBlocked}</td>
              <td className="px-5 py-3 font-mono font-bold text-[13px] text-green-700">{totalTrips.toLocaleString()}</td>
              <td className="px-5 py-3" />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
