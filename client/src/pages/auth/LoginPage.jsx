import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import useAuthStore from '../../store/authStore';

/* ── Role → dashboard route map ─────────────────────────────────── */
const ROLE_REDIRECT = {
  'Employee':        '/employee/dashboard',
  'Department Admin': '/admin/dashboard',
  'Super Admin':     '/superadmin/dashboard',
};

/* ── Icons (inline SVG, no extra dependency) ────────────────────────── */
const EyeIcon = ({ open }) =>
  open ? (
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

const MailIcon = () => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
  </svg>
);

const LockIcon = () => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
  </svg>
);

const ShieldIcon = () => (
  <svg className="w-8 h-8" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
  </svg>
);

/* ── Animated background blobs ───────────────────────────────────── */
const BackgroundOrbs = () => (
  <div className="fixed inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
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

export default function LoginPage() {
  const navigate = useNavigate();
  const { login, isLoading, error, clearError } = useAuthStore();

  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  /* ── Field change handler ─────────────────────────────────────── */
  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    if (error) clearError();
  };

  /* ── Client-side validation ───────────────────────────────────── */
  const validate = () => {
    const errs = {};
    if (!form.email.trim()) errs.email = 'Email or Employee ID is required.';
    if (!form.password)     errs.password = 'Password is required.';
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  /* ── Submit ───────────────────────────────────────────────────── */
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    try {
      const role = await login(form.email.toLowerCase().trim(), form.password);
      toast.success(`Welcome back! Redirecting to your dashboard…`);
      navigate(ROLE_REDIRECT[role] || '/employee/dashboard', { replace: true });
    } catch (err) {
      const msg = err?.response?.data?.message || 'Login failed. Please try again.';
      toast.error(msg);
    }
  };

  return (
    <div className="min-h-screen flex" style={{ background: 'var(--color-surface-900)' }}>
      <BackgroundOrbs />

      {/* LEFT PANEL — cinematic branding split for desktop */}
      <div
        className="hidden lg:flex flex-col justify-between w-[46%] relative overflow-hidden p-12"
        style={{
          background: 'linear-gradient(145deg, var(--color-brand-950) 0%, var(--color-surface-700) 100%)',
          borderRight: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        <div
          className="absolute inset-0 opacity-5"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />


        <div className="relative z-10 flex items-center gap-3">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, var(--color-brand-600), var(--color-brand-400))' }}
          >
            <ShieldIcon />
          </div>
          <div>
            <p className="text-white font-bold text-lg leading-tight">CDA-Insaaf</p>
            <p className="text-blue-300 text-xs font-medium tracking-widest uppercase">Grievance Portal</p>
          </div>
        </div>


        <div className="relative z-10 space-y-6">
          <h1 className="text-5xl font-extrabold text-white leading-tight">
            Accountable.<br />
            <span style={{ color: 'var(--color-brand-400)' }}>Transparent.</span><br />
            Resolved.
          </h1>
          <p className="text-blue-200 text-base leading-relaxed max-w-sm opacity-80">
            CDA-Insaaf transforms paper-based grievances into trackable digital trails — giving every CDA employee a voice backed by technology.
          </p>


          <div className="flex gap-8 pt-4">
            {[
              { label: 'Faster Resolution', value: '70%' },
              { label: 'Automated Workflows', value: '80+' },
              { label: 'BPS Grades Covered', value: '1–22' },
            ].map(({ label, value }) => (
              <div key={label}>
                <p className="text-3xl font-extrabold text-white">{value}</p>
                <p className="text-blue-300 text-xs mt-1 opacity-75">{label}</p>
              </div>
            ))}
          </div>
        </div>


        <div className="relative z-10 flex flex-wrap gap-2">
          {[
            '🔒 Whistleblower Privacy',
            '⚡ Real-time Tracking',
            '🧠 Smart Routing',
            '📊 Analytics Dashboard',
          ].map((feat) => (
            <span
              key={feat}
              className="text-xs font-medium px-3 py-1.5 rounded-full"
              style={{
                background: 'rgba(255,255,255,0.08)',
                border: '1px solid rgba(255,255,255,0.12)',
                color: '#93c5fd',
              }}
            >
              {feat}
            </span>
          ))}
        </div>
      </div>


      <div className="flex-1 flex items-center justify-center px-6 py-12 relative z-10">
        <div className="w-full max-w-md fade-in-up">


          <div className="flex lg:hidden items-center gap-3 mb-10 justify-center">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: 'linear-gradient(135deg, var(--color-brand-600), var(--color-brand-400))' }}
            >
              <ShieldIcon />
            </div>
            <div>
              <p className="text-white font-bold text-lg leading-tight">CDA-Insaaf</p>
              <p className="text-blue-300 text-xs font-medium tracking-widest uppercase">Grievance Portal</p>
            </div>
          </div>


          <div className="glass-card rounded-2xl p-8 shadow-2xl">


            <div className="mb-8">
              <h2 className="text-2xl font-bold text-white">Sign in to your account</h2>
              <p className="text-slate-400 text-sm mt-2">
                Enter your official CDA credentials to access the portal.
              </p>
            </div>


            {error && (
              <div
                className="flex items-start gap-3 rounded-xl p-3.5 mb-6 text-sm"
                style={{
                  background: 'rgba(239,68,68,0.12)',
                  border: '1px solid rgba(239,68,68,0.3)',
                  color: '#fca5a5',
                }}
                role="alert"
              >
                <svg className="w-4 h-4 mt-0.5 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-5">


              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-medium mb-2"
                  style={{ color: '#94a3b8' }}
                >
                  Official Email / Employee ID <span className="text-red-500 font-bold ml-1 inline-block">*</span>
                </label>
                <div className="relative">
                  <span
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ color: '#475569' }}
                  >
                    <MailIcon />
                  </span>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@cda.gov.pk"
                    value={form.email}
                    onChange={handleChange}
                    className={`cda-input pl-11 ${fieldErrors.email ? 'error' : ''}`}
                    aria-describedby={fieldErrors.email ? 'email-error' : undefined}
                    aria-invalid={!!fieldErrors.email}
                  />
                </div>
                {fieldErrors.email && (
                  <p id="email-error" className="mt-1.5 text-xs" style={{ color: 'var(--color-danger)' }}>
                    {fieldErrors.email}
                  </p>
                )}
              </div>


              <div>
                <div className="flex justify-between items-center mb-2">
                  <label
                    htmlFor="password"
                    className="text-sm font-medium"
                    style={{ color: '#94a3b8' }}
                  >
                    Password <span className="text-red-500 font-bold ml-1 inline-block">*</span>
                  </label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-medium hover:underline transition-colors"
                    style={{ color: 'var(--color-brand-400)' }}
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <span
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    style={{ color: '#475569' }}
                  >
                    <LockIcon />
                  </span>
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={form.password}
                    onChange={handleChange}
                    className={`cda-input pl-11 pr-12 ${fieldErrors.password ? 'error' : ''}`}
                    aria-describedby={fieldErrors.password ? 'password-error' : undefined}
                    aria-invalid={!!fieldErrors.password}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 transition-colors hover:opacity-80"
                    style={{ color: '#64748b' }}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    <EyeIcon open={showPassword} />
                  </button>
                </div>
                {fieldErrors.password && (
                  <p id="password-error" className="mt-1.5 text-xs" style={{ color: 'var(--color-danger)' }}>
                    {fieldErrors.password}
                  </p>
                )}
              </div>


              <div className="pt-1">
                <button
                  id="login-submit-btn"
                  type="submit"
                  disabled={isLoading}
                  className="cda-btn-primary flex items-center justify-center gap-2.5"
                >
                  {isLoading ? (
                    <>
                      <span className="spinner" />
                      <span>Signing in…</span>
                    </>
                  ) : (
                    'Sign In'
                  )}
                </button>
              </div>
            </form>


            <div className="flex items-center gap-4 my-7">
              <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.08)' }} />
              <span className="text-xs" style={{ color: '#475569' }}>New to CDA-Insaaf?</span>
              <div className="flex-1 h-px" style={{ background: 'rgba(255,255,255,0.08)' }} />
            </div>


            <Link
              to="/register"
              className="flex items-center justify-center gap-2 w-full py-3 rounded-xl text-sm font-semibold transition-all"
              style={{
                background: 'rgba(58,110,232,0.1)',
                border: '1px solid rgba(58,110,232,0.25)',
                color: 'var(--color-brand-400)',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(58,110,232,0.18)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(58,110,232,0.1)')}
            >
              Request Account Registration
            </Link>
          </div>


          <p className="text-center text-xs mt-6" style={{ color: '#334155' }}>
            Capital Development Authority · CDA-Insaaf v1.0<br />
            For internal CDA employees only. Unauthorized access is prohibited.
          </p>
        </div>
      </div>
    </div>
  );
}
