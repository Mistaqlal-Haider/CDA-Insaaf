import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import useAuthStore from '../../store/authStore';

const DEPARTMENTS = ['HR','Finance','IT','Engineering','Administration','Legal','Procurement'];
const BPS_GRADES  = Array.from({ length: 22 }, (_, i) => i + 1);

/* ── Icons ─────────────────────────────────────────────────── */
const Icon = ({ d }) => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d={d} />
  </svg>
);
const iconPaths = {
  user:  'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z',
  mail:  'M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z',
  id:    'M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c0 1.306.835 2.418 2 2.83M17 12h-2',
  lock:  'M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z',
  dept:  'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4',
  grade: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z',
  check: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z',
  shield:'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z',
};

/* ── Field wrapper ──────────────────────────────────────────── */
function Field({ label, error, children }) {
  return (
    <div>
      <label className="block text-sm font-medium mb-2" style={{ color: '#94a3b8' }}>{label}</label>
      {children}
      {error && <p className="mt-1.5 text-xs" style={{ color: 'var(--color-danger)' }}>{error}</p>}
    </div>
  );
}

/* ── Input with left icon ────────────────────────────────────── */
function InputIcon({ icon, error, type = 'text', ...rest }) {
  const [show, setShow] = useState(false);
  const isPassword = type === 'password';
  return (
    <div className="relative">
      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: '#475569' }}>
        <Icon d={icon} />
      </span>
      <input
        type={isPassword ? (show ? 'text' : 'password') : type}
        className={`cda-input pl-11 ${isPassword ? 'pr-12' : ''} ${error ? 'error' : ''}`}
        {...rest}
      />
      {isPassword && (
        <button type="button" onClick={() => setShow(v => !v)}
          className="absolute right-3.5 top-1/2 -translate-y-1/2" style={{ color: '#64748b' }}>
          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
            {show
              ? <><path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></>
              : <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.542-7a9.956 9.956 0 012.223-3.592M6.53 6.53A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.542 7a9.957 9.957 0 01-4.512 5.525M3 3l18 18"/>}
          </svg>
        </button>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   RegisterPage
══════════════════════════════════════════════════════════════ */
export default function RegisterPage() {
  const { register, isLoading } = useAuthStore();
  const [submitted, setSubmitted] = useState(false);
  const [role, setRole] = useState('Employee');   // 'Employee' | 'Department Admin'
  const [errs, setErrs] = useState({});

  const [form, setForm] = useState({
    fullName: '', email: '', employeeId: '',
    password: '', bpsGrade: '', department: '',
  });

  const set = (k) => (e) => { setForm(f => ({ ...f, [k]: e.target.value })); setErrs(v => ({ ...v, [k]: '' })); };

  /* ── Validate ─────────────────────────────────────────────── */
  const validate = () => {
    const e = {};
    if (!form.fullName.trim())   e.fullName   = 'Full name is required.';
    if (!form.email.trim())      e.email      = 'Official CDA email is required.';
    else if (!/\S+@\S+\.\S+/.test(form.email)) e.email = 'Enter a valid email address.';
    if (!form.employeeId.trim()) e.employeeId = 'Employee ID is required.';
    if (!form.bpsGrade)          e.bpsGrade   = 'BPS Grade is required.';
    if (!form.department)        e.department = 'Department is required.';
    if (!form.password)          e.password   = 'Password is required.';
    else if (form.password.length < 8) e.password = 'Password must be at least 8 characters.';
    setErrs(e);
    return Object.keys(e).length === 0;
  };

  /* ── Submit ───────────────────────────────────────────────── */
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    try {
      await register({ ...form, role, bpsGrade: Number(form.bpsGrade) });
      setSubmitted(true);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Registration failed. Please try again.');
    }
  };

  /* ── Success screen ─────────────────────────────────────────── */
  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center px-6" style={{ background: 'var(--color-surface-900)' }}>
        <div className="glass-card rounded-2xl p-10 max-w-md w-full text-center fade-in-up"
          style={{ border: '1px solid rgba(34,197,94,0.25)' }}>
          <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-5"
            style={{ background: 'rgba(34,197,94,0.15)', border: '2px solid rgba(34,197,94,0.4)' }}>
            <svg className="w-8 h-8" style={{ color: '#22c55e' }} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7"/>
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-white mb-3">Request Submitted!</h2>
          <p className="text-sm leading-relaxed mb-2" style={{ color: '#94a3b8' }}>
            Registration request submitted. Please wait for Super Admin approval before logging in.
          </p>
          <p className="text-xs mb-8" style={{ color: '#475569' }}>
            You will be notified once your account is activated.
          </p>
          <Link to="/login" className="cda-btn-primary block text-center">
            Return to Login
          </Link>
        </div>
      </div>
    );
  }

  /* ── Orb background ─────────────────────────────────────────── */
  const Orbs = () => (
    <div className="fixed inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      <div className="absolute rounded-full opacity-15 blur-3xl" style={{ width:500,height:500,background:'radial-gradient(circle,#3a6ee8,transparent 70%)',top:'-10%',right:'-5%' }}/>
      <div className="absolute rounded-full opacity-10 blur-3xl" style={{ width:400,height:400,background:'radial-gradient(circle,#1d3ea6,transparent 70%)',bottom:'-10%',left:'-5%' }}/>
    </div>
  );

  return (
    <div className="min-h-screen flex" style={{ background: 'var(--color-surface-900)' }}>
      <Orbs />

      {/* ── LEFT PANEL ─────────────────────────────────────────── */}
      <div className="hidden lg:flex flex-col justify-between w-[42%] p-12 relative overflow-hidden"
        style={{ background:'linear-gradient(145deg,var(--color-brand-950) 0%,var(--color-surface-700) 100%)', borderRight:'1px solid rgba(255,255,255,0.06)' }}>
        <div className="absolute inset-0 opacity-5" style={{ backgroundImage:'linear-gradient(rgba(255,255,255,0.5) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,0.5) 1px,transparent 1px)', backgroundSize:'40px 40px' }}/>

        {/* Logo */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl flex items-center justify-center" style={{ background:'linear-gradient(135deg,var(--color-brand-600),var(--color-brand-400))' }}>
            <Icon d={iconPaths.shield} />
          </div>
          <div>
            <p className="text-white font-bold text-lg">CDA-Insaaf</p>
            <p className="text-xs font-medium tracking-widest uppercase" style={{ color:'var(--color-brand-400)',fontSize:'0.6rem' }}>Grievance Portal</p>
          </div>
        </div>

        {/* Body */}
        <div className="relative z-10 space-y-6">
          <h1 className="text-4xl font-extrabold text-white leading-tight">
            Join CDA-Insaaf.<br />
            <span style={{ color:'var(--color-brand-400)' }}>File. Track. Resolve.</span>
          </h1>
          <p className="text-blue-200 text-sm leading-relaxed max-w-xs opacity-80">
            Register your CDA employee account to access the grievance management system. All accounts require Super Admin approval.
          </p>

          {/* Steps */}
          <div className="space-y-4 pt-2">
            {[
              ['01', 'Fill registration form with your CDA credentials'],
              ['02', 'Wait for Super Admin approval'],
              ['03', 'Log in and file or track grievances'],
            ].map(([n, t]) => (
              <div key={n} className="flex items-start gap-4">
                <span className="text-xs font-bold px-2 py-1 rounded-lg shrink-0" style={{ background:'rgba(58,110,232,0.2)',color:'var(--color-brand-400)' }}>{n}</span>
                <p className="text-sm" style={{ color:'#93c5fd' }}>{t}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Footer note */}
        <p className="relative z-10 text-xs" style={{ color:'#1e3170' }}>
          For internal CDA employees only · Unauthorized access prohibited
        </p>
      </div>

      {/* ── RIGHT PANEL: Form ───────────────────────────────────── */}
      <div className="flex-1 flex items-start justify-center px-6 py-10 overflow-y-auto relative z-10">
        <div className="w-full max-w-lg fade-in-up">

          {/* Mobile logo */}
          <div className="flex lg:hidden items-center gap-3 mb-8 justify-center">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background:'linear-gradient(135deg,var(--color-brand-600),var(--color-brand-400))' }}>
              <Icon d={iconPaths.shield} />
            </div>
            <div>
              <p className="text-white font-bold text-lg">CDA-Insaaf</p>
              <p className="text-xs font-medium tracking-widest uppercase" style={{ color:'var(--color-brand-400)',fontSize:'0.6rem' }}>Grievance Portal</p>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-8 shadow-2xl" style={{ border:'1px solid rgba(255,255,255,0.08)' }}>

            <div className="mb-7">
              <h2 className="text-2xl font-bold text-white">Create Account</h2>
              <p className="text-sm mt-1.5" style={{ color:'#64748b' }}>All fields are required. Your account must be approved before you can log in.</p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-5">

              {/* ── Role Toggle ────────────────────────────────── */}
              <div>
                <p className="text-sm font-medium mb-2.5" style={{ color:'#94a3b8' }}>Account Type</p>
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl" style={{ background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.08)' }}>
                  {[['Employee','CDA Employee'],['Department Admin','Department Head']].map(([val, lbl]) => (
                    <button key={val} type="button" onClick={() => { setRole(val); setErrs({}); }}
                      className="py-2.5 px-3 rounded-lg text-sm font-semibold transition-all"
                      style={{
                        background: role === val ? 'linear-gradient(135deg,var(--color-brand-600),var(--color-brand-500))' : 'transparent',
                        color:      role === val ? '#fff' : '#64748b',
                        boxShadow:  role === val ? '0 2px 12px rgba(58,110,232,0.3)' : 'none',
                      }}>
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              {/* ── Full Name ──────────────────────────────────── */}
              <Field label={<>Full Name <span className="text-red-500 font-bold ml-1 inline-block">*</span></>} error={errs.fullName}>
                <InputIcon icon={iconPaths.user} placeholder="Muhammad Ali Khan" value={form.fullName} onChange={set('fullName')} error={errs.fullName} />
              </Field>

              {/* ── Email ─────────────────────────────────────── */}
              <Field label={<>Official CDA Email <span className="text-red-500 font-bold ml-1 inline-block">*</span></>} error={errs.email}>
                <InputIcon icon={iconPaths.mail} type="email" placeholder="you@cda.gov.pk" value={form.email} onChange={set('email')} error={errs.email} />
              </Field>

              {/* ── Employee ID + BPS Grade ────────────────────── */}
              <div className="grid grid-cols-2 gap-4">
                <Field label={<>Employee ID <span className="text-red-500 font-bold ml-1 inline-block">*</span></>} error={errs.employeeId}>
                  <InputIcon icon={iconPaths.id} placeholder="CDA-2026-001" value={form.employeeId} onChange={set('employeeId')} error={errs.employeeId} />
                </Field>
                <Field label={<>BPS Grade <span className="text-red-500 font-bold ml-1 inline-block">*</span></>} error={errs.bpsGrade}>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color:'#475569' }}><Icon d={iconPaths.grade}/></span>
                    <select value={form.bpsGrade} onChange={set('bpsGrade')}
                      className={`cda-input pl-11 ${errs.bpsGrade ? 'error' : ''}`}
                      style={{ appearance:'none' }}>
                      <option value="" style={{ background:'#1a2540' }}>Select grade</option>
                      {BPS_GRADES.map(g => <option key={g} value={g} style={{ background:'#1a2540' }}>BPS-{g}</option>)}
                    </select>
                  </div>
                </Field>
              </div>

              {/* ── Department ─────────────────────────────────── */}
              <Field label={<>Department <span className="text-red-500 font-bold ml-1 inline-block">*</span></>} error={errs.department}>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color:'#475569' }}><Icon d={iconPaths.dept}/></span>
                  <select value={form.department} onChange={set('department')}
                    className={`cda-input pl-11 ${errs.department ? 'error' : ''}`}
                    style={{ appearance:'none' }}>
                    <option value="" style={{ background:'#1a2540' }}>Select department</option>
                    {DEPARTMENTS.map(d => <option key={d} value={d} style={{ background:'#1a2540' }}>{d}</option>)}
                  </select>
                </div>
                {role === 'Department Admin' && (
                  <p className="mt-1.5 text-xs" style={{ color:'var(--color-brand-400)' }}>
                    As a Department Head, you'll manage the grievance queue for this department.
                  </p>
                )}
              </Field>

              {/* ── Password ───────────────────────────────────── */}
              <Field label={<>Password <span className="text-red-500 font-bold ml-1 inline-block">*</span></>} error={errs.password}>
                <InputIcon icon={iconPaths.lock} type="password" placeholder="Min. 8 characters" value={form.password} onChange={set('password')} error={errs.password} />
              </Field>

              {/* ── SRS notice ─────────────────────────────────── */}
              <div className="flex items-start gap-3 rounded-xl p-3.5 text-xs" style={{ background:'rgba(58,110,232,0.08)', border:'1px solid rgba(58,110,232,0.2)', color:'#93c5fd' }}>
                <svg className="w-4 h-4 mt-0.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
                <span>Accounts require Super Admin approval before access is granted. You will be notified once reviewed.</span>
              </div>

              <div className="pt-1">
                <button id="register-submit-btn" type="submit" disabled={isLoading} className="cda-btn-primary flex items-center justify-center gap-2.5">
                  {isLoading ? <><span className="spinner"/><span>Submitting…</span></> : 'Submit Registration Request'}
                </button>
              </div>
            </form>

            {/* ── Back to login ───────────────────────────────── */}
            <p className="text-center text-sm mt-6" style={{ color:'#475569' }}>
              Already have an account?{' '}
              <Link to="/login" className="font-semibold hover:underline" style={{ color:'var(--color-brand-400)' }}>
                Sign in
              </Link>
            </p>
          </div>

          <p className="text-center text-xs mt-5" style={{ color:'#1e3170' }}>
            Capital Development Authority · Internal Use Only
          </p>
        </div>
      </div>
    </div>
  );
}
