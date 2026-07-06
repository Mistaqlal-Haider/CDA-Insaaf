import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import useAuthStore from '../../store/authStore';
import heroBg  from '../../assets/hero.jpg';
import cdaLogo from '../../assets/cda-logo.png';
import cda1    from '../../assets/cda1.jpg';
import cda2    from '../../assets/cda2.jpg';
import cda3    from '../../assets/cda3.jpg';

/* ═══════════════════════════════════════════════════════════════════
   Constants & Data
═══════════════════════════════════════════════════════════════════ */
const ROLE_REDIRECT = {
  Employee: '/employee/dashboard',
  'Department Admin': '/admin/dashboard',
  'Super Admin': '/superadmin/dashboard',
};

const DEPARTMENTS = ['HR', 'Finance', 'IT', 'Engineering', 'Administration', 'Legal', 'Procurement'];
const BPS_GRADES = Array.from({ length: 22 }, (_, i) => i + 1);



/* ─── Hero background slide data (3 local Islamabad scenic shots) ──── */
const backgroundSlides = [
  { url: cda1, label: 'Islamabad scenic view 1' },
  { url: cda2, label: 'Islamabad scenic view 2' },
  { url: cda3, label: 'Islamabad scenic view 3' },
];

/* ═══════════════════════════════════════════════════════════════════
   Inline SVG Icons
═══════════════════════════════════════════════════════════════════ */
const Icon = ({ path, cls = 'w-5 h-5' }) => (
  <svg className={cls} fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d={path} />
  </svg>
);

const ICONS = {
  user:     'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z',
  mail:     'M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z',
  lock:     'M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z',
  id:       'M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0',
  dept:     'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4',
  grade:    'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z',
  shield:   'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z',
  arrow:    'M13 7l5 5m0 0l-5 5m5-5H6',
  chevDown: 'M19 9l-7 7-7-7',
  check:    'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z',
  eye:      'M15 12a3 3 0 11-6 0 3 3 0 016 0zM2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z',
  eyeOff:   'M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.542-7a9.956 9.956 0 012.223-3.592M6.53 6.53A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.542 7a9.957 9.957 0 01-4.512 5.525M3 3l18 18',
  captcha:  'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z',
};

/* ═══════════════════════════════════════════════════════════════════
   How It Works steps data
═══════════════════════════════════════════════════════════════════ */
const HOW_STEPS = [
  {
    num: '1',
    title: 'Create an Account',
    desc: 'Register using your official CNIC, CDA Employee ID, and profile credentials. Your account is verified and activated by the system administrator.',
    icon: ICONS.id,
    color: '#1e56b8',
    iconBg: '#e8f0fe',
  },
  {
    num: '2',
    title: 'Submit Your Complaint',
    desc: 'File your grievance with full details and supporting documents. The system automatically routes it to the relevant directorate for prompt action.',
    icon: ICONS.dept,
    color: '#0e7c45',
    iconBg: '#e6f4ec',
  },
  {
    num: '3',
    title: 'Track in Real Time',
    desc: 'Monitor your complaint status through a live timeline. Receive instant notifications at every stage until your case is fully resolved.',
    icon: ICONS.check,
    color: '#b45309',
    iconBg: '#fef3c7',
  },
];

/* ═══════════════════════════════════════════════════════════════════
   Small re-usable input
═══════════════════════════════════════════════════════════════════ */
function AuthInput({ label, id, icon, type = 'text', error, rightSlot, ...rest }) {
  return (
    <div>
      {label && (
        <label htmlFor={id} className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide mb-0.5">
          {label} <span className="text-red-500 ml-0.5">*</span>
        </label>
      )}
      <div className="relative">
        {icon && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
            <Icon path={icon} cls="w-4 h-4" />
          </span>
        )}
        <input
          id={id}
          type={type}
          className={`w-full bg-white border border-slate-300 rounded-lg py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all ${
            icon ? 'pl-9' : 'pl-3'
          } ${rightSlot ? 'pr-10' : 'pr-3'} ${
            error
              ? 'border-red-400 focus:ring-red-200 bg-red-50'
              : 'focus:border-blue-400'
          }`}
          {...rest}
        />
        {rightSlot && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2">{rightSlot}</span>
        )}
      </div>
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  );
}

function AuthSelect({ label, id, icon, error, children, ...rest }) {
  return (
    <div>
      {label && (
        <label htmlFor={id} className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide mb-0.5">
          {label} <span className="text-red-500 ml-0.5">*</span>
        </label>
      )}
      <div className="relative">
        {icon && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
            <Icon path={icon} cls="w-4 h-4" />
          </span>
        )}
        <select
          id={id}
          className={`w-full bg-white border border-slate-300 rounded-lg py-1.5 px-3 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all appearance-none ${
            icon ? 'pl-9' : 'pl-3'
          } pr-8 ${
            error
              ? 'border-red-400 focus:ring-red-200 bg-red-50'
              : 'focus:border-blue-400'
          }`}
          {...rest}
        >
          {children}
        </select>
        <span className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
          <Icon path={ICONS.chevDown} cls="w-4 h-4" />
        </span>
      </div>
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   Auth Modal  (login + signup unified)
═══════════════════════════════════════════════════════════════════ */
function AuthModal({ view, onClose, onSwitchView, showAuthModal }) {
  const navigate = useNavigate();
  const { login, register, isLoading } = useAuthStore();

  /* ── State ────────────────────────────────────────────────── */
  const [form, setForm] = useState({
    fullName: '', email: '', employeeId: '',
    password: '', bpsGrade: '', department: '',
  });
  const [showPwd, setShowPwd]         = useState(false);
  const [captcha, setCaptcha]         = useState({ num1: 11, num2: 4, correctAnswer: 7 });
  const [captchaInput, setCaptchaInput] = useState('');
  const [errs, setErrs]               = useState({});
  const [submitted, setSubmitted]     = useState(false); // signup success state

  const isLogin = view === 'login';

  const set = (k) => (e) => {
    setForm(f => ({ ...f, [k]: e.target.value }));
    setErrs(v => ({ ...v, [k]: '' }));
  };

  /* ── Captcha Generator & Lifecycle ────────────────────────── */
  const generateCaptcha = () => {
    const num1 = Math.floor(Math.random() * 11) + 10;
    const num2 = Math.floor(Math.random() * 9) + 1;
    const correctAnswer = num1 - num2;
    setCaptcha({ num1, num2, correctAnswer });
    setCaptchaInput('');
  };

  useEffect(() => {
    generateCaptcha();
  }, [showAuthModal, view]);

  /* ── Validation ───────────────────────────────────────────── */
  const validate = () => {
    const e = {};
    if (!isLogin && !form.fullName.trim())   e.fullName   = 'Full name is required.';
    if (!form.email.trim())                  e.email      = 'Email is required.';
    if (!isLogin && !form.employeeId.trim()) e.employeeId = 'Employee ID is required.';
    if (!form.password || form.password.length < 8) e.password = 'Password must be at least 8 characters.';
    if (!isLogin && !form.bpsGrade)          e.bpsGrade   = 'BPS Grade is required.';
    if (!isLogin && !form.department)        e.department = 'Department is required.';
    setErrs(e);
    return Object.keys(e).length === 0;
  };

  /* ── Submit ───────────────────────────────────────────────── */
  const handleSubmit = async (e) => {
    e.preventDefault();

    // ── 1. CAPTCHA gate ──────────────────────────────────────
    if (parseInt(captchaInput, 10) !== captcha.correctAnswer) {
      toast.error('Invalid Security Verification Code. Please try again.');
      generateCaptcha();
      return;
    }

    // ── 2. Client-side pre-validation ────────────────────────
    if (!form.email.trim() || !form.password.trim()) {
      toast.error('Please fill in all required fields.');
      return;
    }

    // Email format check — must contain @ and a dot after it
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim());
    if (!emailOk) {
      toast.error('Please enter a valid email address.');
      setErrs(v => ({ ...v, email: 'Invalid email format.' }));
      return;
    }

    // Full field-level validation (includes signup-only fields)
    if (!validate()) return;

    // ── 3. Login flow ─────────────────────────────────────────
    if (isLogin) {
      const loadingToastId = toast.loading('Verifying credentials…');
      try {
        const role = await login(form.email.toLowerCase().trim(), form.password);
        toast.dismiss(loadingToastId);
        toast.success('Welcome back! Redirecting…');
        onClose();
        navigate(ROLE_REDIRECT[role] || '/employee/dashboard', { replace: true });
      } catch (error) {
        toast.dismiss(loadingToastId);
        // Log the full error object for DevTools inspection
        console.error('Auth error:', error);
        const errMsg = error.response?.data?.message || 'Authentication failed';
        toast.error(errMsg);
        // Clear password — never re-submit stale credentials
        setForm(f => ({ ...f, password: '' }));
        setErrs(v => ({ ...v, password: 'Please enter your password again.' }));
      }

    // ── 4. Sign-up flow ───────────────────────────────────────
    } else {
      // Pre-submission strict validation check
      const { fullName, email, password, employeeId, bpsGrade, department } = form;
      if (
        !fullName || !fullName.trim() ||
        !email || !email.trim() ||
        !password || !password.trim() ||
        !employeeId || !employeeId.trim() ||
        !bpsGrade || !String(bpsGrade).trim() ||
        !department || !department.trim()
      ) {
        return toast.error('All fields are mandatory. Please fill in every field before submitting.');
      }

      const loadingToastId = toast.loading('Submitting your registration…');
      try {
        await register({
          fullName:   form.fullName.trim(),
          email:      form.email.toLowerCase().trim(),
          employeeId: form.employeeId.trim().toUpperCase(),
          password:   form.password,
          bpsGrade:   Number(form.bpsGrade),
          department: form.department,
        });
        toast.dismiss(loadingToastId);
        setSubmitted(true);
        toast.success('Registration submitted! Await admin approval.');
      } catch (err) {
        toast.dismiss(loadingToastId);
        const errorMsg =
          err?.response?.data?.message ||
          'Registration failed. Please check your details and try again.';
        toast.error(errorMsg);
      }
    }
  };


  /* ── Signup success screen ─────────────────────────────────── */
  if (submitted) {
    return (
      <ModalShell onClose={onClose}>
        <div className="flex flex-col items-center text-center py-8 px-4 gap-5">
          <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
            <Icon path={ICONS.check} cls="w-8 h-8 text-green-600" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-slate-900">Registration Submitted!</h3>
            <p className="text-slate-500 text-sm mt-2 max-w-xs">
              Your account request is under review. You will be notified once the administrator approves your account.
            </p>
          </div>
          <button
            onClick={() => { setSubmitted(false); onSwitchView('login'); }}
            className="mt-2 px-6 py-2.5 rounded-lg bg-[#1e56b8] text-white text-sm font-semibold hover:bg-[#1744a0] transition-colors"
          >
            Back to Sign In
          </button>
        </div>
      </ModalShell>
    );
  }

  return (
    <ModalShell onClose={onClose}>
      {/* Header */}
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-xl bg-[#1e56b8] flex items-center justify-center shrink-0">
          <Icon path={ICONS.shield} cls="w-5 h-5 text-white" />
        </div>
        <div className="space-y-0.5">
          <h2 className="text-xl font-bold text-slate-900 leading-tight">
            {isLogin ? 'Sign In' : 'Create Account'}
          </h2>
          <p className="text-xs text-slate-500 leading-normal">
            {isLogin
              ? 'Enter your official CDA credentials'
              : 'Register with your CDA profile details'}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className={isLogin ? "space-y-2.5" : "grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-2.5"}>
        {/* Full Name — signup only */}
        {!isLogin && (
          <AuthInput
            label="Full Name"
            id="lp-fullName"
            icon={ICONS.user}
            placeholder="e.g. Muhammad Ali Khan"
            value={form.fullName}
            onChange={set('fullName')}
            error={errs.fullName}
          />
        )}

        {/* Email */}
        <AuthInput
          label="Email Address"
          id="lp-email"
          icon={ICONS.mail}
          type="email"
          placeholder="you@cda.gov.pk"
          value={form.email}
          onChange={set('email')}
          error={errs.email}
        />

        {/* Employee ID — signup only */}
        {!isLogin && (
          <AuthInput
            label="Employee ID"
            id="lp-empId"
            icon={ICONS.id}
            placeholder="e.g. CDA-00123"
            value={form.employeeId}
            onChange={set('employeeId')}
            error={errs.employeeId}
          />
        )}

        {/* Password */}
        <AuthInput
          label="Password"
          id="lp-password"
          icon={ICONS.lock}
          type={showPwd ? 'text' : 'password'}
          placeholder={isLogin ? 'Enter your password' : 'Min. 8 characters'}
          value={form.password}
          onChange={set('password')}
          error={errs.password}
          rightSlot={
            <button
              type="button"
              onClick={() => setShowPwd(v => !v)}
              className="text-slate-400 hover:text-slate-600 transition-colors"
              aria-label={showPwd ? 'Hide password' : 'Show password'}
            >
              <Icon path={showPwd ? ICONS.eye : ICONS.eyeOff} cls="w-4 h-4" />
            </button>
          }
        />

        {/* BPS Grade — signup only */}
        {!isLogin && (
          <AuthSelect
            label="BPS Grade"
            id="lp-bps"
            icon={ICONS.grade}
            value={form.bpsGrade}
            onChange={set('bpsGrade')}
            error={errs.bpsGrade}
          >
            <option value="">Select grade</option>
            {BPS_GRADES.map(g => (
              <option key={g} value={g}>BPS-{g}</option>
            ))}
          </AuthSelect>
        )}

        {/* Department — signup only */}
        {!isLogin && (
          <AuthSelect
            label="Department"
            id="lp-dept"
            icon={ICONS.dept}
            value={form.department}
            onChange={set('department')}
            error={errs.department}
          >
            <option value="">Select dept.</option>
            {DEPARTMENTS.map(d => (
              <option key={d} value={d}>{d}</option>
            ))}
          </AuthSelect>
        )}

        {/* ── Security Captcha Panel & Forgot Password ────── */}
        <div className="space-y-1.5 md:col-span-2">
          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wide mb-0.5">
              Security Verification <span className="text-red-500 ml-0.5">*</span>
            </label>
            <div className={`flex gap-2 items-stretch border border-slate-300 rounded-lg overflow-hidden ${
              errs.captcha ? 'border-red-400' : 'border-slate-200'
            }`}>
              {/* Left: formula box */}
              <div className="flex items-center gap-1.5 px-3 py-1 bg-slate-100 border-r border-slate-200 shrink-0 select-none">
                <span className="font-mono font-bold text-sm text-slate-700 tracking-wider whitespace-nowrap">
                  {captcha.num1} &minus; {captcha.num2} =
                </span>
                <button
                  type="button"
                  onClick={generateCaptcha}
                  title="Generate new equation"
                  className="text-slate-400 hover:text-slate-600 transition-colors focus:outline-none focus:ring-1 focus:ring-blue-500 rounded p-0.5"
                >
                  <span className="text-xs">↻</span>
                </button>
              </div>
              {/* Right: answer input */}
              <input
                id="lp-captcha"
                type="text"
                inputMode="numeric"
                placeholder="Answer Here"
                value={captchaInput}
                onChange={e => { setCaptchaInput(e.target.value); setErrs(v => ({ ...v, captcha: '' })); }}
                className="flex-1 px-3 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-0 bg-white"
              />
            </div>
            {errs.captcha && <p className="mt-1 text-xs text-red-500">{errs.captcha}</p>}
          </div>

          {/* Forgot password link — login only */}
          {isLogin && (
            <div className="text-right">
              <button
                type="button"
                onClick={() => { onClose(); navigate('/forgot-password'); }}
                className="text-xs text-[#1e56b8] hover:underline font-medium"
              >
                Forgot password?
              </button>
            </div>
          )}
        </div>

        {/* Submit */}
        <button
          id={isLogin ? 'lp-signin-submit' : 'lp-signup-submit'}
          type="submit"
          disabled={isLoading}
          className="w-full py-2 rounded-lg bg-[#1e56b8] hover:bg-[#1744a0] active:bg-[#1337a0] text-white font-semibold text-sm transition-colors disabled:opacity-60 flex items-center justify-center gap-2 mt-1 md:col-span-2"
        >
          {isLoading ? (
            <>
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              {isLogin ? 'Signing in…' : 'Submitting…'}
            </>
          ) : (
            isLogin ? 'Sign In →' : 'Submit Registration'
          )}
        </button>

        {/* Toggle link */}
        <p className="text-center text-xs text-slate-500 mt-4 md:col-span-2">
          {isLogin ? "Don't have an account? " : 'Already registered? '}
          <button
            type="button"
            onClick={() => onSwitchView(isLogin ? 'signup' : 'login')}
            className="text-[#1e56b8] font-semibold hover:underline"
          >
            {isLogin ? 'Sign Up' : 'Sign In'}
          </button>
        </p>
      </form>
    </ModalShell>
  );
}

/* ── Modal shell: full-viewport dark blurred overlay ── */
function ModalShell({ onClose, children }) {
  return (
    <div
      id="auth-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{
        backgroundImage: `linear-gradient(rgba(0,0,0,0.72), rgba(0,0,0,0.72)), url(${heroBg})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backdropFilter: 'blur(4px)',
      }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        id="auth-modal-box"
        className="w-full max-w-md bg-white border border-slate-200 rounded-2xl py-5 px-6 shadow-2xl relative max-h-[95vh] overflow-y-auto"
        style={{ animation: 'modalSlideIn 0.25s ease' }}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {/* CDA branding strip */}
        <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
          <img src={cdaLogo} alt="CDA logo" className="h-7 w-auto object-contain" />
          <span className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">
            Capital Development Authority
          </span>
        </div>

        {children}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   LandingPage — main component
═══════════════════════════════════════════════════════════════════ */
export default function LandingPage() {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authView, setAuthView]           = useState('login'); // 'login' | 'signup'
  const [currentSlide, setCurrentSlide]   = useState(0);       // hero carousel index
  const howItWorksRef = useRef(null);

  /* ── URL path → modal auto-open ────────────────────────────────
   *  /login  → open modal in login view
   *  /signup → open modal in signup view
   *  / (root)  → leave modal closed (hero page)
   */
  useEffect(() => {
    if (pathname === '/login') {
      setAuthView('login');
      setShowAuthModal(true);
    } else if (pathname === '/signup') {
      setAuthView('signup');
      setShowAuthModal(true);
    } else {
      setShowAuthModal(false);
    }
  }, [pathname]);

  /* ── Auto-advance carousel every 5 s ─────────────────────── */
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % backgroundSlides.length);
    }, 5000);
    return () => clearInterval(timer); // cleanup on unmount
  }, []);

  const openAuth = useCallback((view = 'login') => {
    setAuthView(view);
    setShowAuthModal(true);
    // Sync URL so browser back button and direct links work
    navigate(view === 'signup' ? '/signup' : '/login', { replace: true });
  }, [navigate]);

  const closeAuth = useCallback(() => {
    setShowAuthModal(false);
    // Reset URL to root without a hard reload — hero page stays in view
    navigate('/', { replace: true });
  }, [navigate]);

  const scrollToHowItWorks = () => {
    howItWorksRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-white font-[Inter,system-ui,sans-serif]">

      {/* ════════════════════════════════════════════════════════
          1. TOP NAV BAR
      ════════════════════════════════════════════════════════ */}
      <header id="landing-topnav" className="sticky top-0 z-40 bg-[#1e56b8] shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-16">

          {/* Left — CDA badge + titles */}
          <div className="flex items-center gap-3">
            {/* CDA badge container */}
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-white/15 border border-white/25 shrink-0">
              <img src={cdaLogo} alt="CDA" className="h-7 w-auto object-contain" />
            </div>
            <div className="hidden sm:block">
              <p className="text-white font-bold text-sm leading-tight tracking-wide">
                Capital Development Authority
              </p>
              <p className="text-blue-200 text-[10px] font-medium tracking-widest uppercase">
                CDA-Insaaf · Grievance Portal
              </p>
            </div>
            <div className="sm:hidden">
              <p className="text-white font-bold text-sm">CDA-Insaaf</p>
            </div>
          </div>

          {/* Right — auth action buttons */}
          <div className="flex items-center gap-2">
            <button
              id="landing-signin-btn"
              onClick={() => openAuth('login')}
              className="px-4 py-2 rounded-lg text-sm font-semibold text-white border border-white/30 hover:bg-white/10 transition-all duration-200"
            >
              Sign In
            </button>
            <button
              id="landing-signup-btn"
              onClick={() => openAuth('signup')}
              className="px-4 py-2 rounded-lg text-sm font-semibold text-[#1e56b8] bg-white hover:bg-blue-50 transition-all duration-200 shadow-sm"
            >
              Sign Up
            </button>
          </div>
        </div>
      </header>

      {/* ════════════════════════════════════════════════════════
          2. HERO CANVAS BLOCK — Auto Cross-Fade Image Carousel
      ════════════════════════════════════════════════════════ */}
      <section
        id="landing-hero"
        className="relative w-full min-h-[600px] flex items-center justify-center overflow-hidden"
      >
        {/* ── Stacked carousel slides (absolute, cross-fade via opacity) ── */}
        {backgroundSlides.map((slide, idx) => (
          <div
            key={slide.url}
            aria-hidden={idx !== currentSlide}
            className={`absolute inset-0 w-full h-full bg-cover bg-center transition-opacity duration-1000 ease-in-out ${
              idx === currentSlide ? 'opacity-100' : 'opacity-0'
            }`}
            style={{ backgroundImage: `url('${slide.url}')` }}
          />
        ))}

        {/* ── Constant dark gradient overlay — WCAG contrast shield ── */}
        <div
          className="absolute inset-0 z-[1]"
          style={{
            background: 'linear-gradient(to bottom, rgba(15,23,42,0.45), rgba(15,23,42,0.75))',
          }}
        />

        {/* ── Wide glassmorphic content card ── */}
        <div
          className="w-full max-w-4xl mx-auto text-center relative z-10 px-4"
          style={{ animation: 'fadeSlideUp 0.7s ease both' }}
        >
          {/* Main heading — bold, punchy, uppercase */}
          <h1 className="text-white text-4xl md:text-6xl font-black tracking-tight uppercase leading-none mb-2">
            Your Complaint,
          </h1>
          <h1 className="text-4xl md:text-6xl font-black tracking-tight uppercase leading-none mb-6">
            <span
              style={{
                background: 'linear-gradient(90deg, #34d399, #60a5fa)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}
            >
              Our Priority.
            </span>
          </h1>

          {/* Description sub-text */}
          <p className="text-slate-200/90 max-w-2xl mx-auto text-sm md:text-base font-medium mt-4 leading-relaxed">
            A secure, transparent digital platform for CDA employees to file, track, and resolve
            workplace grievances — backed by real-time status updates and an immutable audit trail.
          </p>

          {/* Action buttons — side by side, centered */}
          <div className="flex flex-wrap justify-center gap-4 mt-8">
            <button
              id="hero-proceed-btn"
              onClick={scrollToHowItWorks}
              className="bg-white text-blue-700 hover:bg-blue-50 font-bold px-6 py-3 rounded-xl shadow-lg transition-all flex items-center gap-2 text-sm active:scale-95"
            >
              Let's Proceed
              <Icon path={ICONS.arrow} cls="w-4 h-4" />
            </button>
            <button
              id="hero-login-btn"
              onClick={() => openAuth('login')}
              className="bg-transparent border-2 border-white/80 text-white hover:bg-white/10 font-semibold px-6 py-3 rounded-xl transition-all flex items-center gap-2 text-sm active:scale-95"
            >
              <Icon path={ICONS.shield} cls="w-4 h-4" />
              Employee Login
            </button>
          </div>

          {/* Stats strip */}
          <div className="flex flex-wrap items-center justify-center gap-8 mt-10 pt-8 border-t border-white/15">
            {[
              { value: '7',        label: 'Departments' },
              { value: '80+',      label: 'Automated Workflows' },
              { value: 'BPS 1–22', label: 'Grades Covered' },
              { value: '100%',     label: 'Digital Tracking' },
            ].map(({ value, label }) => (
              <div key={label} className="text-center">
                <p className="text-xl font-extrabold text-white">{value}</p>
                <p className="text-white/50 text-[10px] uppercase tracking-wider mt-0.5">{label}</p>
              </div>
            ))}
          </div>

          {/* ── Pagination dot indicators ──────────────────────────── */}
          <div className="flex items-center justify-center gap-2 mt-8" aria-label="Slide indicators">
            {backgroundSlides.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setCurrentSlide(idx)}
                aria-label={`Go to slide ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all duration-500 ${
                  idx === currentSlide
                    ? 'w-6 bg-emerald-400'
                    : 'w-1.5 bg-white/40 hover:bg-white/60'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Animated scroll chevron */}
        <button
          onClick={scrollToHowItWorks}
          aria-label="Scroll down to How It Works"
          className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10 text-white/50 hover:text-white/80 transition-colors animate-bounce"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      </section>


      {/* ════════════════════════════════════════════════════════
          3. HOW IT WORKS — 3-Column Processing Grid
      ════════════════════════════════════════════════════════ */}
      <section
        id="how-it-works"
        ref={howItWorksRef}
        className="py-20 px-4 bg-slate-50"
      >
        <div className="max-w-7xl mx-auto">
          {/* Section header */}
          <div className="text-center mb-14">
            <span className="inline-block px-3 py-1 rounded-full bg-blue-50 border border-blue-100 text-blue-700 text-xs font-bold uppercase tracking-wider mb-4">
              Simple Process
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 leading-tight">
              How It Works
            </h2>
            <p className="text-slate-500 mt-3 max-w-xl mx-auto text-base">
              Three easy steps to file and resolve your workplace grievance digitally.
            </p>
          </div>

          {/* Steps grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            {HOW_STEPS.map((step) => (
              <div
                key={step.num}
                id={`how-step-${step.num}`}
                className="relative bg-white border border-slate-200/80 rounded-xl p-6 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300 overflow-hidden"
              >
                {/* Large background numeral accent */}
                <span
                  className="absolute -top-2 -right-1 text-slate-100 font-black select-none pointer-events-none"
                  style={{ fontSize: '6rem', lineHeight: 1 }}
                >
                  {step.num}
                </span>

                {/* Icon */}
                <div
                  className="relative z-10 w-12 h-12 rounded-xl flex items-center justify-center mb-5 shrink-0"
                  style={{ background: step.iconBg }}
                >
                  <svg className="w-6 h-6" fill="none" stroke={step.color} strokeWidth={1.8} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d={step.icon} />
                  </svg>
                </div>

                {/* Step number label */}
                <span
                  className="relative z-10 inline-block text-xs font-bold uppercase tracking-widest mb-2"
                  style={{ color: step.color }}
                >
                  Step {step.num}
                </span>

                <h3 className="relative z-10 text-lg font-bold text-slate-900 mb-3">
                  {step.title}
                </h3>
                <p className="relative z-10 text-slate-500 text-sm leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════
          4a. INSTITUTIONAL PROFILE BLOCK
      ════════════════════════════════════════════════════════ */}
      <section id="about-cda" className="py-16 px-4 bg-white border-t border-slate-100">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col lg:flex-row items-start gap-10">
            {/* Left: CDA logo + badge */}
            <div className="flex flex-col items-center lg:items-start gap-4 shrink-0">
              <div className="w-20 h-20 rounded-2xl bg-[#1e56b8] flex items-center justify-center shadow-lg">
                <img src={cdaLogo} alt="CDA" className="h-12 w-auto object-contain" />
              </div>
              <div className="text-center lg:text-left">
                <p className="font-extrabold text-slate-900 text-sm leading-tight">
                  Capital Development Authority
                </p>
                <p className="text-slate-400 text-xs mt-0.5">Government of Pakistan</p>
              </div>
            </div>

            {/* Right: justified about text */}
            <div className="flex-1">
              <h2 className="text-2xl font-extrabold text-slate-900 mb-4">
                About Capital Development Authority
              </h2>
              <div className="space-y-3 text-slate-600 text-sm leading-relaxed text-justify">
                <p>
                  The Capital Development Authority (CDA) is a federal government body responsible
                  for planning, developing, and maintaining Islamabad, the capital of Pakistan.
                  Established under the CDA Ordinance 1960, the authority oversees urban planning,
                  infrastructure development, municipal services, and civic amenities for the
                  nation's capital territory.
                </p>
                <p>
                  CDA-Insaaf is the Authority's official digital grievance management portal,
                  designed to uphold transparency and institutional accountability. The system
                  provides every CDA employee — across BPS grades 1 through 22 and across all
                  seven operational directorates — a secure, structured mechanism to formally
                  file, track, and resolve workplace complaints without procedural barriers.
                </p>
                <p>
                  Complaint records are maintained in an immutable audit trail, ensuring that
                  every action taken on a grievance is time-stamped, attributed, and permanently
                  logged for administrative and legal compliance purposes.
                </p>
              </div>

              {/* Feature highlights */}
              <div className="flex flex-wrap gap-3 mt-6">
                {[
                  '🔒 Whistleblower Privacy',
                  '📍 Real-Time Status Tracking',
                  '🧠 Automated Department Routing',
                  '📊 Performance Analytics',
                  '⚖️ Immutable Audit Trail',
                ].map(feat => (
                  <span
                    key={feat}
                    className="inline-block px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-full text-xs text-slate-700 font-medium"
                  >
                    {feat}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════
          4b. BLUE ACTION FOOTER BANNER
      ════════════════════════════════════════════════════════ */}
      <section id="cta-banner" className="bg-[#1e56b8] py-16 px-4">
        <div className="max-w-7xl mx-auto text-center">
          {/* Uppercase layout statement */}
          <p className="text-blue-200 text-xs font-bold tracking-[0.25em] uppercase mb-3">
            Official · Secure · Transparent
          </p>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white leading-tight mb-2 tracking-tight">
            CDA'S COMPLAINT MANAGEMENT SYSTEM.
          </h2>
          <p className="text-blue-200 text-base max-w-lg mx-auto mt-4 mb-10 leading-relaxed">
            File your grievance today and let the system work for you — with full accountability at every step.
          </p>

          {/* Twin CTA buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              id="cta-signin-btn"
              onClick={() => openAuth('login')}
              className="px-10 py-3.5 rounded-xl bg-white text-[#1e56b8] font-bold text-sm hover:bg-blue-50 hover:shadow-lg active:scale-95 transition-all duration-200 shadow-md min-w-[160px]"
            >
              Sign In
            </button>
            <button
              id="cta-signup-btn"
              onClick={() => openAuth('signup')}
              className="px-10 py-3.5 rounded-xl border-2 border-white text-white font-bold text-sm hover:bg-white/10 active:scale-95 transition-all duration-200 min-w-[160px]"
            >
              Sign Up
            </button>
          </div>

          {/* Trust indicators */}
          <div className="flex flex-wrap items-center justify-center gap-6 mt-12 pt-8 border-t border-white/20">
            {[
              { icon: ICONS.shield, text: 'Government-Grade Security' },
              { icon: ICONS.check,  text: '80+ Automated Workflows' },
              { icon: ICONS.lock,   text: 'End-to-End Encrypted' },
            ].map(({ icon, text }) => (
              <div key={text} className="flex items-center gap-2 text-white/70">
                <Icon path={icon} cls="w-4 h-4" />
                <span className="text-xs font-medium">{text}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════
          PAGE FOOTER
      ════════════════════════════════════════════════════════ */}
      <footer className="bg-slate-900 py-6 px-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <img src={cdaLogo} alt="CDA" className="h-6 w-auto object-contain opacity-70" />
            <span className="text-slate-500 text-xs">
              © {new Date().getFullYear()} Capital Development Authority · CDA-Insaaf v1.0
            </span>
          </div>
          <p className="text-slate-600 text-xs text-center sm:text-right">
            For internal CDA employees only. Unauthorized access is strictly prohibited.
          </p>
        </div>
      </footer>

      {/* ════════════════════════════════════════════════════════
          5. FULL-SCREEN AUTH OVERLAY MODAL
      ════════════════════════════════════════════════════════ */}
      {showAuthModal && (
        <AuthModal
          view={authView}
          onClose={closeAuth}
          onSwitchView={v => setAuthView(v)}
          showAuthModal={showAuthModal}
        />
      )}

      {/* Keyframe injection */}
      <style>{`
        @keyframes fadeSlideUp {
          from { opacity: 0; transform: translateY(28px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes modalSlideIn {
          from { opacity: 0; transform: scale(0.95) translateY(12px); }
          to   { opacity: 1; transform: scale(1) translateY(0); }
        }
      `}</style>
    </div>
  );
}
