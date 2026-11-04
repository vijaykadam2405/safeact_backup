import { useState } from 'react';
import { useNavigate } from '@/features/anpr/navigation';
import { Eye, EyeOff, Shield, Lock, UserCog, ShieldCheck } from 'lucide-react';
import { useAnprRole } from '../state/AnprProvider';
import type { Role } from '../role';

export default function Login() {
  const navigate = useNavigate();
  const { role, setRole } = useAnprRole();
  const [showPass, setShowPass] = useState(false);
  const [operatorId, setOperatorId] = useState(role === 'admin' ? 'Admin' : 'SECURITY');
  const [password, setPassword] = useState('••••••••••');
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [selectedRole, setSelectedRole] = useState<Role>(role);

  function selectRole(r: Role) {
    setSelectedRole(r);
    setOperatorId(r === 'admin' ? 'Admin' : 'SECURITY');
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setRole(selectedRole);
    setTimeout(() => {
      if (selectedRole === 'admin') {
        navigate('/dashboard');
      } else {
        navigate('/gate/entry/capture');
      }
    }, 600);
  }

  return (
    <div className="gt-login-bg py-12 px-4 rounded-2xl flex items-center justify-center font-sans relative overflow-hidden">
      <div className="gt-login-dots absolute inset-0 opacity-10 pointer-events-none" />

      <div className="relative w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-blue-600 mb-3 shadow-lg">
            <Shield size={28} className="text-white" />
          </div>
          <h1 className="text-white font-display font-bold text-2xl tracking-tight">GateTrack</h1>
          <p className="text-slate-400 text-[11px] tracking-[0.2em] uppercase mt-1 font-medium">Secure Access Control & ANPR</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-200">
          <div className="bg-blue-600 px-6 py-3.5">
            <p className="text-blue-100 text-[12px] font-medium text-center">
              Gate Operations Console — Authorized Workstation
            </p>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {/* Role selector */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 tracking-wider uppercase mb-2">
                Select Operator Perspective
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => selectRole('admin')}
                  className={`flex flex-col items-center gap-1.5 py-3 px-3 rounded-xl border-2 transition-all ${
                    selectedRole === 'admin'
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-slate-200 text-slate-500 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <UserCog size={22} />
                  <span className="text-[12px] font-bold tracking-wide uppercase">Admin POV</span>
                  <span className="text-[10px] text-slate-400 font-normal">Full console access</span>
                </button>
                <button
                  type="button"
                  onClick={() => selectRole('security')}
                  className={`flex flex-col items-center gap-1.5 py-3 px-3 rounded-xl border-2 transition-all ${
                    selectedRole === 'security'
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-slate-200 text-slate-500 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <ShieldCheck size={22} />
                  <span className="text-[12px] font-bold tracking-wide uppercase">Security Guard</span>
                  <span className="text-[10px] text-slate-400 font-normal">Gate & cameras only</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 tracking-wider uppercase mb-1">
                Operator ID
              </label>
              <input
                type="text"
                value={operatorId}
                onChange={e => setOperatorId(e.target.value)}
                placeholder="e.g. R.PRASAD"
                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-lg text-[13px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition font-medium"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 tracking-wider uppercase mb-1">
                Access Password / Passcode
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••••"
                  className="w-full px-3.5 py-2.5 pr-10 border border-slate-200 rounded-lg text-[13px] text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition"
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-[12px] text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={e => setRemember(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-600"
                />
                Remember workstation
              </label>
              <span className="text-[11px] font-mono text-slate-400">10.128.4.1</span>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-[13px] tracking-wide rounded-xl transition-all shadow-md disabled:opacity-70 flex items-center justify-center gap-2"
            >
              {loading ? (
                <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Lock size={15} />
              )}
              {loading ? 'Authorizing Operator...' : `SIGN IN AS ${selectedRole === 'admin' ? 'ADMINISTRATOR' : 'SECURITY GUARD'}`}
            </button>
          </form>
        </div>

        <div className="mt-4 text-center">
          <p className="text-[11px] text-slate-400">System Access · Gate-04 (North Entry) · Demo Mode Active</p>
        </div>
      </div>
    </div>
  );
}

