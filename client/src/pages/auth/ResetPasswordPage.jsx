import { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import api from '../../api/axiosInstance';
import heroBg from '../../assets/hero.jpg';
import cdaLogo from '../../assets/cda-logo.png';

/* ── Animated background blobs ───────────────────────────────────── */
const BackgroundOrbs = () => (
  <div className="absolute inset-0 overflow-hidden pointer-events-none z-0" aria-hidden="true">
    <div
      className="absolute rounded-full opacity-20 blur-3xl"
      style={{
        width: 600, height: 600,
        background: 'radial-gradient(circle, #3a6ee8 0%, transparent 70%)',
        top: '-15%', left: '-10%',
        animation: 'pulse 8s ease-in-out infinite',
      }}
    />
    <div
      className="absolute rounded-full opacity-10 blur-3xl"
      style={{
        width: 500, height: 500,
        background: 'radial-gradient(circle, #1d3ea6 0%, transparent 70%)',
        bottom: '-10%', right: '-5%',
        animation: 'pulse 10s ease-in-out infinite reverse',
      }}
    />
  </div>
);

const EyeIcon = ({ open }) => open ? (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
    <circle cx="12" cy="12" r="3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
) : (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.542-7a9.956 9.956 0 012.223-3.592M6.53 6.53A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.542 7a9.957 9.957 0 01-4.512 5.525M6.53 6.53L3 3m3.53 3.53l11.94 11.94M6.53 6.53A9.953 9.953 0 0112 5" />
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 3l18 18" />
  </svg>
);

/* ── Password strength meter ──────────────────────────────────── */
function getStrength(pw) {
  let score = 0;
  if (pw.length >= 8)               score++;
  if (pw.length >= 12)              score++;
  if (/[A-Z]/.test(pw))            score++;
  if (/[0-9]/.test(pw))            score++;
  if (/[^A-Za-z0-9]/.test(pw))    score++;
  return score; // 0–5
}

const STRENGTH_LABELS = ['', 'Very Weak', 'Weak', 'Fair', 'Strong', 'Very Strong'];
const STRENGTH_COLORS = ['', '#ef4444', '#f97316', '#f59e0b', '#22c55e', '#10b981'];

function StrengthMeter({ password }) {
  const score = getStrength(password);
  if (!password) return null;
  const color = STRENGTH_COLORS[score];
  return (
    <div className="mt-2">
      <div className="flex gap-1 mb-1">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex-1 h-1.5 rounded-full transition-all"
            style={{ background: i <= score ? color : 'rgba(255,255,255,0.06)' }} />
        ))}
      </div>
      <p className="text-xs font-medium" style={{ color }}>{STRENGTH_LABELS[score]}</p>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   ResetPasswordPage
   Verifies secure reset token via patch and resets user password.
   Styled identically to ForgotPasswordPage with a cinematic dark theme.
 ══════════════════════════════════════════════════════════════════ */
export default function ResetPasswordPage() {
  const { token }   = useParams();
  const navigate    = useNavigate();

  const [form, setForm] = useState({ password: '', confirm: '' });
  const [show, setShow] = useState({ password: false, confirm: false });
  const [loading, setLoading] = useState(false);
  const [done,    setDone]    = useState(false);
  const [error,   setError]   = useState('');

  // Redirect if no token
  useEffect(() => {
    if (!token) navigate('/forgot-password', { replace: true });
  }, [token, navigate]);

  /* ── Client-side validation ─────────────────────────────────── */
  const validate = () => {
    if (!form.password) return 'New password is required.';
    if (getStrength(form.password) < 2)
      return 'Password is too weak. Use at least 8 characters with uppercase, numbers, or symbols.';
    if (form.password !== form.confirm) return 'Passwords do not match.';
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const err = validate();
    if (err) { setError(err); return; }

    setLoading(true);
    try {
      await api.patch(`/auth/reset-password/${token}`, { password: form.password });
      setDone(true);
      toast.success('Password reset! Please sign in with your new password.');
      setTimeout(() => navigate('/login', { replace: true }), 3000);
    } catch (err) {
      const msg = err.response?.data?.message || 'Reset failed. The link may have expired.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 relative overflow-hidden"
      style={{
        backgroundImage: `linear-gradient(to bottom, rgba(15, 23, 42, 0.85), rgba(15, 23, 42, 0.95)), url(${heroBg})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}>
      <BackgroundOrbs />

      <div className="w-full max-w-md fade-in-up relative z-10">
        <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-8 shadow-2xl backdrop-blur-md">
          
          {/* CDA branding strip */}
          <div className="flex items-center gap-2 mb-6 pb-3 border-b border-slate-800/80">
            <img src={cdaLogo} alt="CDA logo" className="h-7 w-auto object-contain" />
            <span className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">
              Capital Development Authority
            </span>
          </div>

          {!done ? (
            <>
              {/* Header */}
              <div className="text-center mb-8">
                <div className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4 bg-blue-500/10 border border-blue-500/25">
                  <svg className="w-7 h-7 text-blue-400" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                </div>
                <h1 className="text-2xl font-bold mb-2 text-white">
                  Set New Password
                </h1>
                <p className="text-sm text-slate-300">
                  Your new password must be strong and unique.
                </p>
              </div>

              {/* Error banner */}
              {error && (
                <div className="flex items-start gap-3 rounded-xl px-4 py-3 mb-5 text-sm bg-red-500/10 border border-red-500/25 text-red-300">
                  <svg className="w-4 h-4 mt-0.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="space-y-5">
                {/* New password */}
                <div>
                  <label htmlFor="rp-password" className="block text-sm font-medium mb-2 text-slate-400">
                    New Password <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="rp-password"
                      type={show.password ? 'text' : 'password'}
                      placeholder="Min. 8 characters"
                      value={form.password}
                      onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                      className="cda-input pr-12 bg-slate-950/50 border border-slate-800/80 text-white placeholder-slate-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    />
                    <button type="button" onClick={() => setShow((s) => ({ ...s, password: !s.password }))}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-300">
                      <EyeIcon open={show.password} />
                    </button>
                  </div>
                  <StrengthMeter password={form.password} />
                  {/* Requirements checklist */}
                  {form.password && (
                    <ul className="mt-2.5 space-y-1">
                      {[
                        [form.password.length >= 8,              '8+ characters'],
                        [/[A-Z]/.test(form.password),            'Uppercase letter'],
                        [/[0-9]/.test(form.password),            'Number'],
                        [/[^A-Za-z0-9]/.test(form.password),     'Special character'],
                      ].map(([ok, label]) => (
                        <li key={label} className="flex items-center gap-1.5 text-xs font-medium"
                          style={{ color: ok ? '#22c55e' : '#94a3b8' }}>
                          <span>{ok ? '✓' : '○'}</span> {label}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Confirm */}
                <div>
                  <label htmlFor="rp-confirm" className="block text-sm font-medium mb-2 text-slate-400">
                    Confirm New Password <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="rp-confirm"
                      type={show.confirm ? 'text' : 'password'}
                      placeholder="Repeat your new password"
                      value={form.confirm}
                      onChange={(e) => setForm((p) => ({ ...p, confirm: e.target.value }))}
                      className={`cda-input pr-12 bg-slate-950/50 border text-white placeholder-slate-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 ${
                        form.confirm && form.confirm !== form.password ? 'border-red-500 focus:ring-red-500/20' : 'border-slate-800/80'
                      }`}
                    />
                    <button type="button" onClick={() => setShow((s) => ({ ...s, confirm: !s.confirm }))}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-300">
                      <EyeIcon open={show.confirm} />
                    </button>
                  </div>
                  {form.confirm && form.confirm !== form.password && (
                    <p className="mt-1.5 text-xs font-medium text-red-400">Passwords do not match.</p>
                  )}
                  {form.confirm && form.confirm === form.password && (
                    <p className="mt-1.5 text-xs font-medium text-green-400">✓ Passwords match</p>
                  )}
                </div>

                <button
                  id="rp-submit-btn"
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold text-sm transition-all disabled:opacity-60 flex items-center justify-center gap-2 mt-2 shadow-lg shadow-blue-500/20">
                  {loading ? (
                    <><span className="spinner" /><span>Resetting…</span></>
                  ) : 'Reset Password'}
                </button>
              </form>
            </>
          ) : (
            /* ── Done state ───────────────────────────────────── */
            <div className="text-center space-y-5 py-4">
              <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto bg-green-500/10 border border-green-500/25">
                <svg className="w-8 h-8 text-green-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h2 className="text-xl font-bold text-white">Password Reset!</h2>
              <p className="text-sm text-slate-300">
                Your password has been reset successfully. You will be redirected to the login page in a moment…
              </p>
              <Link to="/login"
                className="inline-block mt-2 text-sm font-semibold text-blue-400 hover:text-blue-300 hover:underline">
                Sign In Now →
              </Link>
            </div>
          )}

          <div className="mt-6 text-center">
            <Link to="/login" className="text-sm font-medium text-slate-400 hover:text-slate-200 hover:underline">
              ← Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
