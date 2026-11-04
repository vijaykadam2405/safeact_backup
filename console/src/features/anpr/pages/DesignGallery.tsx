import { useState, useEffect, useRef } from 'react';
import { useNavigate } from '@/features/anpr/navigation';
import { loadDesign, nodeText, type DesignNode } from '../design';
import {
  ExternalLink,
  Layers,
  Search,
  Monitor,
} from 'lucide-react';

interface ScreenMeta {
  id: string;
  name: string;
  category: 'Admin' | 'Security' | 'Modals / Flow';
  route?: string;
  desc: string;
}

const ALL_56_SCREENS: ScreenMeta[] = [
  // Security Guard Screens (Frame 38:*)
  { id: '38:8', name: 'Security Login', category: 'Security', route: 'login', desc: 'Guard authentication & gate-04 terminal login' },
  { id: '38:44', name: 'Inbound capture 1', category: 'Security', route: 'inbound/capture', desc: 'Security live gate camera feed & license plate trigger' },
  { id: '38:4771', name: 'Inbound capture 2', category: 'Security', route: 'inbound/captured', desc: 'Security confirmed vehicle capture & bounding box' },
  { id: '38:200', name: 'Inbound Identify & Verify', category: 'Security', route: 'inbound/verify', desc: 'Driver credential verification & entry pass check' },
  { id: '38:666', name: 'Inbound Material & weight', category: 'Security', route: 'inbound/material', desc: 'Guard gross weighbridge reading & cargo check' },
  { id: '38:1087', name: 'Inbound Review Step 1', category: 'Modals / Flow', route: 'inbound/review', desc: 'Gate entry verification summary section' },
  { id: '38:1169', name: 'Inbound Review Step 2', category: 'Modals / Flow', route: 'inbound/review', desc: 'Material & manifest confirmation section' },
  { id: '38:1423', name: 'Inbound Review Step 3', category: 'Modals / Flow', route: 'inbound/review', desc: 'Driver identity badge & biometric review' },
  { id: '38:1610', name: 'Inbound Review Step 4', category: 'Modals / Flow', route: 'inbound/review', desc: 'Guard authorization sign-off & barrier control' },
  { id: '38:1838', name: 'Outbound capture 3', category: 'Security', route: 'outbound/capture', desc: 'Security outbound camera plate recognition' },
  { id: '38:5102', name: 'Outbound capture 4', category: 'Security', route: 'outbound/captured', desc: 'Security outbound captured plate & OCR match' },
  { id: '38:2003', name: 'Outbound Driver & Documents 1', category: 'Security', route: 'outbound/documents', desc: 'Security driver clearance & DL inspection' },
  { id: '38:2370', name: 'Outbound Driver & Documents 2', category: 'Security', route: 'outbound/documents', desc: 'Security gate pass & delivery challan check' },
  { id: '38:2780', name: 'Outbound Driver & Documents 3', category: 'Security', route: 'outbound/documents', desc: 'Security e-way bill & physical inspection sheet' },
  { id: '38:3678', name: 'Outbound Match Transaction', category: 'Security', route: 'outbound/match', desc: 'Security matching open inbound trip record' },
  { id: '38:3882', name: 'Outbound Review & Confirm', category: 'Security', route: 'outbound/review', desc: 'Guard outbound exit checklist & final authorization' },
  { id: '38:4409', name: 'Live Feed (Security POV)', category: 'Security', route: 'cameras', desc: 'Security guard multi-camera gate monitoring' },
  { id: '38:5449', name: 'Inbound Popup', category: 'Modals / Flow', route: 'inbound/review', desc: 'Gate barrier raised - Vehicle Entry Authorized popup' },
  { id: '38:5577', name: 'Outbound Exit Popup', category: 'Modals / Flow', route: 'outbound/review', desc: 'Exit gate pass generated - Barrier Raised popup' },
  { id: '38:5711', name: 'Trip Status (Security)', category: 'Security', route: 'transaction/GT-2026-00481', desc: 'Trip ledger details & gate timestamps' },

  // Admin Screens (Frame 1:* & 59:*)
  { id: '1:612', name: 'Admin Login', category: 'Admin', route: 'login', desc: 'Administrator login portal & system credentials' },
  { id: '1:648', name: 'Admin Dashboard', category: 'Admin', route: 'dashboard', desc: 'Executive ANPR command center & throughput analytics' },
  { id: '1:1190', name: 'Inbound capture - 1', category: 'Admin', route: 'inbound/capture', desc: 'Admin camera view & real-time plate OCR' },
  { id: '1:9353', name: 'Inbound capture - 2', category: 'Admin', route: 'inbound/captured', desc: 'Admin captured plate evidence with high confidence' },
  { id: '1:1404', name: 'Inbound Identify and verify', category: 'Admin', route: 'inbound/verify', desc: 'Admin identity audit & blacklist cross-check' },
  { id: '1:1927', name: 'Inbound material/weight', category: 'Admin', route: 'inbound/material', desc: 'Admin weighbridge telemetry & cargo breakdown' },
  { id: '1:10187', name: 'Inbound popup', category: 'Modals / Flow', route: 'inbound/review', desc: 'Admin confirmation modal for inbound authorization' },
  { id: '1:3213', name: 'Outbound capture 1', category: 'Admin', route: 'outbound/capture', desc: 'Admin outbound ANPR camera recognition feed' },
  { id: '1:9767', name: 'Outbound capture 2', category: 'Admin', route: 'outbound/captured', desc: 'Admin outbound captured plate evidence' },
  { id: '1:3435', name: 'Driver and Documents 1', category: 'Admin', route: 'outbound/documents', desc: 'Admin driver verification & document status' },
  { id: '1:3858', name: 'Driver and Documents 2', category: 'Admin', route: 'outbound/documents', desc: 'Admin driver selection picker modal' },
  { id: '1:4324', name: 'Driver and Documents 3', category: 'Admin', route: 'outbound/documents', desc: 'Admin all 6 uploaded documents verification' },
  { id: '1:4767', name: 'Outbound Weighbridge', category: 'Admin', route: 'outbound/weight', desc: 'Admin weighbridge tare/gross payload comparison' },
  { id: '59:6747', name: 'Outbound Weightbridge Detail', category: 'Admin', route: 'outbound/weight', desc: 'High-precision sensor reading & tolerance check' },
  { id: '1:5334', name: 'Outbound Match Transaction', category: 'Admin', route: 'outbound/match', desc: 'Admin inbound trip correlation ledger' },
  { id: '1:5594', name: 'Outbound Review & Confirm', category: 'Admin', route: 'outbound/review', desc: 'Admin final exit sign-off & net payload audit' },
  { id: '1:10399', name: 'Outbound popup', category: 'Modals / Flow', route: 'outbound/review', desc: 'Admin exit authorization confirmation popup' },
  { id: '1:6177', name: 'Vehicle Registry List', category: 'Admin', route: 'vehicles', desc: 'Fleet master registry with compliance statuses' },
  { id: '1:6675', name: 'Add New Vehicle', category: 'Admin', route: 'vehicles/new', desc: 'Vehicle registration form with RC & PUC uploads' },
  { id: '1:6961', name: 'Add Vehicle Popup', category: 'Modals / Flow', route: 'vehicles', desc: 'Vehicle successfully registered modal dialog' },
  { id: '1:7148', name: 'Vehicle Information Detail', category: 'Admin', route: 'vehicles/MH-12-AB-1234', desc: 'Complete vehicle profile, maintenance & trips' },
  { id: '1:10614', name: 'Driver Master List', category: 'Admin', route: 'drivers', desc: 'Driver directory with RFID cards & safety scores' },
  { id: '1:10985', name: 'Add New Driver', category: 'Admin', route: 'drivers/new', desc: 'Driver onboarding form with license validation' },
  { id: '1:11468', name: 'Add Driver Popup', category: 'Modals / Flow', route: 'drivers', desc: 'Driver registered confirmation modal' },
  { id: '1:11240', name: 'Driver Profile & Logs', category: 'Admin', route: 'drivers/rajesh-kumar', desc: 'Driver credential history & biometric verification' },
  { id: '1:7431', name: 'Security & Blacklist', category: 'Admin', route: 'security', desc: 'Threat rules, blacklist management & watchlists' },
  { id: '1:11658', name: 'Add Security Blacklist', category: 'Modals / Flow', route: 'security', desc: 'Blacklist vehicle/driver restriction form' },
  { id: '1:12029', name: 'Daily Intelligence Report', category: 'Admin', route: 'reports', desc: 'Daily gate throughput, tonnage & turnaround times' },
  { id: '1:7691', name: 'Monthly Intelligence Report', category: 'Admin', route: 'reports', desc: 'Monthly cargo tonnage curves & peak traffic' },
  { id: '1:12472', name: 'Yearly Intelligence Report', category: 'Admin', route: 'reports', desc: 'Annual operational overview & carrier performance' },
  { id: '1:8105', name: 'Audit Log Registry', category: 'Admin', route: 'audit', desc: 'Tamper-evident audit trail & user activity log' },
  { id: '1:8542', name: 'User & Access Management', category: 'Admin', route: 'users', desc: 'Operator role assignments & permission matrix' },
  { id: '1:13339', name: 'Users Directory', category: 'Admin', route: 'users', desc: 'All plant operators and security guard profiles' },
  { id: '22:1450', name: 'Add User Popup', category: 'Modals / Flow', route: 'users', desc: 'New operator account created confirmation popup' },
  { id: '1:8934', name: 'Live Feed (Admin POV)', category: 'Admin', route: 'cameras', desc: 'Multi-camera CCTV security surveillance matrix' },
  { id: '1:13588', name: 'Trip Status / Ledger', category: 'Admin', route: 'transaction/GT-2026-00481', desc: 'Complete trip history, weight slips & sign-offs' },
];

export default function DesignGallery({ siteId: _siteId }: { siteId: string }) {
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState<string>('1:648');
  const [categoryFilter, setCategoryFilter] = useState<'All' | 'Admin' | 'Security' | 'Modals / Flow'>('All');
  const [search, setSearch] = useState('');
  const [tree, setTree] = useState<DesignNode | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const previewRef = useRef<HTMLDivElement>(null);

  const activeScreen = ALL_56_SCREENS.find(s => s.id === selectedId) ?? ALL_56_SCREENS[0];

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    loadDesign(selectedId)
      .then(res => {
        if (active) {
          setTree(res);
          setLoading(false);
        }
      })
      .catch(err => {
        if (active) {
          setError(String(err.message));
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [selectedId]);

  const filtered = ALL_56_SCREENS.filter(s => {
    const matchesCat = categoryFilter === 'All' || s.category === categoryFilter;
    const matchesSearch = !search || s.name.toLowerCase().includes(search.toLowerCase()) || s.desc.toLowerCase().includes(search.toLowerCase()) || s.id.includes(search);
    return matchesCat && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 rounded-2xl p-6 text-white border border-slate-800 shadow-md">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/20 text-blue-300 border border-blue-400/30">
                <Layers size={13} /> Complete 56-Screen Inventory
              </span>
              <span className="text-[11px] text-slate-400">Figma UI/UX Design System Specification</span>
            </div>
            <h2 className="text-xl font-bold tracking-tight text-white">
              ANPR & Gate Operations — Design Frames Catalog
            </h2>
            <p className="text-[13px] text-slate-300 max-w-2xl mt-1">
              Every screen, workflow step, modal popup, and role perspective (Admin and Security Guard) integrated from the original design system specification.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {activeScreen.route && (
              <button
                onClick={() => navigate(activeScreen.route!)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow transition"
              >
                <Monitor size={14} /> Open Live Interactive Page
                <ExternalLink size={12} />
              </button>
            )}
          </div>
        </div>

        {/* Category Pills & Stats */}
        <div className="flex items-center justify-between flex-wrap gap-3 mt-6 pt-4 border-t border-white/10">
          <div className="flex items-center gap-2">
            {(['All', 'Admin', 'Security', 'Modals / Flow'] as const).map(cat => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition ${
                  categoryFilter === cat
                    ? 'bg-white text-slate-900 font-semibold shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                {cat === 'All' ? `All Screens (56)` : cat === 'Admin' ? `Admin POV (36)` : cat === 'Security' ? `Security Guard POV (16)` : `Modals / Popups (4)`}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Filter screens..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-8 pr-3 py-1.5 rounded-lg text-xs bg-white/10 border border-white/20 text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-400 w-48"
            />
          </div>
        </div>
      </div>

      {/* Main Grid: Screen List (Left) + Detail & Spec Preview (Right) */}
      <div className="grid grid-cols-12 gap-6">
        {/* Screen List */}
        <div className="col-span-12 lg:col-span-4 bg-white rounded-xl border border-slate-200 p-4 shadow-sm max-h-[750px] overflow-y-auto">
          <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider px-2 mb-3">
            Available Screens ({filtered.length})
          </div>
          <div className="space-y-1">
            {filtered.map(screen => {
              const isSelected = screen.id === selectedId;
              return (
                <button
                  key={screen.id}
                  onClick={() => setSelectedId(screen.id)}
                  className={`w-full text-left p-3 rounded-lg border transition ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/60 shadow-xs'
                      : 'border-transparent hover:bg-slate-50 hover:border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] font-mono font-medium text-slate-400">{screen.id}</span>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                        screen.category === 'Admin'
                          ? 'bg-blue-100 text-blue-700'
                          : screen.category === 'Security'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {screen.category}
                    </span>
                  </div>
                  <div className={`text-xs font-bold ${isSelected ? 'text-blue-900' : 'text-slate-800'}`}>
                    {screen.name}
                  </div>
                  <div className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                    {screen.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Screen Inspector & Live Bridge */}
        <div className="col-span-12 lg:col-span-8 space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            <div className="flex items-start justify-between flex-wrap gap-4 pb-4 border-b border-slate-200">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono text-xs px-2 py-0.5 bg-slate-100 rounded text-slate-600 font-semibold">
                    FRAME {activeScreen.id}
                  </span>
                  <span
                    className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                      activeScreen.category === 'Admin'
                        ? 'bg-blue-100 text-blue-700'
                        : activeScreen.category === 'Security'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {activeScreen.category === 'Admin' ? 'Admin Perspective' : activeScreen.category === 'Security' ? 'Security Guard Perspective' : 'Shared Modal Dialog'}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">{activeScreen.name}</h3>
                <p className="text-xs text-slate-500 mt-1">{activeScreen.desc}</p>
              </div>

              {activeScreen.route && (
                <button
                  onClick={() => navigate(activeScreen.route!)}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-sm transition"
                >
                  <Monitor size={14} /> Open Live Screen
                </button>
              )}
            </div>

            {/* Frame Metadata cards */}
            <div className="grid grid-cols-3 gap-3 my-4">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Target Route</div>
                <div className="text-xs font-mono font-semibold text-slate-800 truncate mt-0.5">
                  {activeScreen.route ? `/${activeScreen.route}` : 'Modal / Dialog'}
                </div>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Access Scope</div>
                <div className="text-xs font-semibold text-slate-800 mt-0.5">
                  {activeScreen.category === 'Security' ? 'Duty Guard (Gate-04)' : activeScreen.category === 'Admin' ? 'Full Plant Admin' : 'Contextual Modal'}
                </div>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Design File</div>
                <div className="text-xs font-mono font-semibold text-slate-800 truncate mt-0.5">
                  {activeScreen.id.replace(':', '-')}.json
                </div>
              </div>
            </div>

            {/* Spec / Design Hierarchy Preview */}
            <div className="mt-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-700">Design Hierarchy & Components</span>
                <span className="text-[11px] text-slate-400">
                  {tree ? `${tree.children?.length ?? 0} root sections` : 'Loading...'}
                </span>
              </div>

              {loading ? (
                <div className="p-8 text-center text-xs text-slate-400 bg-slate-50 rounded-lg border border-dashed border-slate-200">
                  Loading design tree from manifest...
                </div>
              ) : error ? (
                <div className="p-6 text-center text-xs text-rose-600 bg-rose-50 rounded-lg border border-rose-200">
                  {error}
                </div>
              ) : tree ? (
                <div
                  ref={previewRef}
                  className="bg-slate-900 rounded-xl p-4 text-slate-200 font-mono text-[11px] max-h-96 overflow-y-auto border border-slate-800"
                >
                  <div className="text-blue-400 font-bold mb-2">
                    // Frame: {activeScreen.name} ({activeScreen.id})
                  </div>
                  <div className="text-slate-400 mb-2">
                    Tag: &lt;{tree.tag} className="{tree.className}" id="{tree.id}"&gt;
                  </div>
                  <div className="pl-4 space-y-1.5 border-l border-slate-700">
                    {tree.children?.slice(0, 15).map((child, idx) => {
                      if (typeof child === 'string') {
                        return (
                          <div key={idx} className="text-amber-300 truncate">
                            " {child.slice(0, 80)} "
                          </div>
                        );
                      }
                      return (
                        <div key={idx} className="text-slate-300">
                          <span className="text-cyan-400">&lt;{child.tag}&gt;</span>{' '}
                          <span className="text-slate-500">{child.name || child.id || ''}</span>{' '}
                          <span className="text-slate-400">{nodeText(child).slice(0, 60)}</span>
                        </div>
                      );
                    })}
                    {tree.children && tree.children.length > 15 && (
                      <div className="text-slate-500 italic pl-2">
                        + {tree.children.length - 15} more design nodes in this frame...
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
