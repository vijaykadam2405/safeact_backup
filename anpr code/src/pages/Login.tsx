import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Eye, EyeOff, Shield, Lock, UserCog, ShieldCheck } from 'lucide-react';
import { setRole, type Role } from '../lib/role';

export default function Login() {
  const navigate = useNavigate();
  const [showPass, setShowPass] = useState(false);
  const [operatorId, setOperatorId] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);

  function selectRole(role: Role) {
    setSelectedRole(role);
    setOperatorId(role === 'admin' ? 'Admin' : 'SECURITY');
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setRole(selectedRole ?? 'admin');
    setTimeout(() => navigate('/dashboard'), 800);
  }

  return (
    <div className="gt-login-bg min-h-screen flex items-center justify-center font-sans">
      <div className="gt-login-dots absolute inset-0 opacity-5" />

      <div className="relative w-full max-w-md px-6">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-blue-600 mb-4 shadow-lg">
            <Shield size={26} className="text-white" />
          </div>
          <h1 className="text-white font-display font-bold text-3xl tracking-tight">GateTrack</h1>
          <p className="text-slate-400 text-[11px] tracking-[0.25em] uppercase mt-1 font-medium">Secure Access Control</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          <div className="bg-blue-600 px-6 py-4">
            <p className="text-blue-100 text-[13px] font-medium">Gate Operations Console — Authorized Personnel Only</p>
          </div>

          <form onSubmit={handleSubmit} className="p-8 space-y-5">

            {/* Role selector */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 tracking-wider uppercase mb-2">
                Login As
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => selectRole('admin')}
                  className={`flex flex-col items-center gap-2 py-3.5 px-3 rounded-xl border-2 transition-all ${
                    selectedRole === 'admin'
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-slate-200 text-slate-500 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <UserCog size={22} />
                  <span className="text-[12px] font-bold tracking-wide uppercase">Admin</span>
                </button>
                <button
                  type="button"
                  onClick={() => selectRole('security')}
                  className={`flex flex-col items-center gap-2 py-3.5 px-3 rounded-xl border-2 transition-all ${
                    selectedRole === 'security'
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-slate-200 text-slate-500 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <ShieldCheck size={22} />
                  <span className="text-[12px] font-bold tracking-wide uppercase">Security Guard</span>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 tracking-wider uppercase mb-1.5">
                Operator ID
              </label>
              <input
                type="text"
                value={operatorId}
                onChange={e => setOperatorId(e.target.value)}
                placeholder="e.g. R.PRASAD"
                className="w-full px-4 py-3 border border-slate-200 rounded-xl text-[14px] text-slate-800 placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition font-medium"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 tracking-wider uppercase mb-1.5">
                Access Password
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••••"
                  className="w-full px-4 py-3 pr-11 border border-slate-200 rounded-xl text-[14px] text-slate-800 placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition"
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

            <div className="flex items-center gap-3">
              <input
                id="remember"
                type="checkbox"
                checked={remember}
                onChange={e => setRemember(e.target.checked)}
                className="w-4 h-4 accent-blue-600 rounded"
              />
              <label htmlFor="remember" className="text-[13px] text-slate-600 select-none cursor-pointer">
                Remember this workstation
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white font-display font-semibold text-[14px] tracking-wide rounded-xl transition-all shadow-md hover:shadow-lg disabled:opacity-70 flex items-center justify-center gap-2"
            >
              {loading ? (
                <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <Lock size={15} />
              )}
              {loading ? 'Authorizing...' : 'AUTHORIZE & SIGN IN'}
            </button>

            <div className="text-center">
              <a href="#" className="text-[12px] text-blue-500 hover:text-blue-700 transition">
                Forgot credentials? Contact system administrator
              </a>
            </div>
          </form>
        </div>

        <div className="mt-6 text-center">
          <p className="text-[11px] text-slate-600">System Access · Gate-04 (North Entry) · 10.128.4.1</p>
          <p className="text-[10px] text-slate-700 mt-1">Unauthorized access is prohibited and monitored</p>
        </div>
      </div>
    </div>
  );
}
