import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { X, KeyRound, Mail } from 'lucide-react';
import api from '../../api/axiosInstance';
import heroBg from '../../assets/hero.jpg';
import cdaLogo from '../../assets/cda-logo.png';

/* ── ForgotPasswordPage ───────────────────────────────────────────
   An exact, pixel-perfect clone of our 'Sign In' modal interface.
 ══════════════════════════════════════════════════════════════════ */
export default function ForgotPasswordPage() {
  const [email,     setEmail]     = useState('');
  const [loading,   setLoading]   = useState(false);
  const [sent,      setSent]      = useState(false);
  const [error,     setError]     = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim()) {
      setError('Please enter your official CDA email address.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email: email.toLowerCase().trim() });
      setSent(true);
      toast.success('Reset instructions sent!');
    } catch (err) {
      const msg = err.response?.data?.message || 'Something went wrong. Please try again.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 relative overflow-hidden"
      style={{
        backgroundImage: `linear-gradient(rgba(0, 0, 0, 0.72), rgba(0, 0, 0, 0.72)), url(${heroBg})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backdropFilter: 'blur(4px)',
      }}>
      
      {/* Modal Container Card */}
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 mx-4 border border-slate-100 relative z-10">
        
        {/* Floating Close Button */}
        <Link to="/login" className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors" aria-label="Close modal">
          <X className="w-4 h-4" />
        </Link>

        {/* CDA Branding Strip */}
        <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
          <img src={cdaLogo} alt="CDA logo" className="h-7 w-auto object-contain" />
          <span className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">
            Capital Development Authority
          </span>
        </div>

        {!sent ? (
          <>
            {/* Title Section Layout Row */}
            <div className="flex gap-4 mb-6 items-start">
              <div className="w-12 h-12 bg-blue-600/10 dark:bg-blue-600/15 rounded-xl flex items-center justify-center text-blue-600 shrink-0">
                <KeyRound className="w-5 h-5" />
              </div>
              <div className="items-start justify-center flex flex-col">
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">Forgot Password</h1>
                <p className="text-xs text-slate-500 font-normal mt-0.5">Enter your official CDA email to reset your account</p>
              </div>
            </div>

            {/* General validation/API error banner */}
            {error && !error.includes('Invalid Email') && !error.toLowerCase().includes('no account') && (
              <div className="flex items-start gap-3 rounded-xl px-4 py-3 mb-5 text-sm bg-red-50 border border-red-200 text-red-700">
                <svg className="w-4 h-4 mt-0.5 shrink-0 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
                <span className="font-medium">{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              <div>
                <label htmlFor="fp-email" className="text-xs font-bold text-slate-700 tracking-wide mb-1.5 block uppercase">
                  OFFICIAL CDA EMAIL
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none">
                    <Mail className="w-4 h-4" />
                  </span>
                  <input
                    id="fp-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@cda.gov.pk"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); setError(''); }}
                    className={`w-full pl-10 pr-4 py-2.5 bg-white border rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/10 focus:border-blue-600 transition-all ${
                      error && (error.includes('Invalid Email') || error.toLowerCase().includes('no account')) ? 'border-red-500 focus:ring-red-500/10' : 'border-slate-200'
                    }`}
                  />
                </div>

                {/* Inline Validation Warning for database lookups */}
                {error && (error.includes('Invalid Email') || error.toLowerCase().includes('no account')) && (
                  <p className="mt-2 text-xs text-red-500 font-bold" id="fp-email-error">
                    Invalid Email. No account linked to this address.
                  </p>
                )}
              </div>

              <button
                id="fp-submit-btn"
                type="submit"
                disabled={loading}
                className="w-full py-2.5 bg-[#1e56b8] hover:bg-[#1744a0] active:scale-[0.98] text-white font-semibold text-sm rounded-xl shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer">
                {loading ? (
                  <><span className="spinner" /><span>Sending…</span></>
                ) : (
                  <span>Send Reset Link &rarr;</span>
                )}
              </button>
            </form>
          </>
        ) : (
          /* ── Success state ──────────────────────────────────── */
          <div className="text-center space-y-5 py-4">
            <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto bg-green-100 border border-green-200">
              <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-950">Check your email</h2>
              <p className="text-sm mt-2 text-slate-600">
                If <strong>{email}</strong> is registered, a secure reset link has been sent to your verified inbox.
                It expires in <strong>10 minutes</strong>.
              </p>
            </div>

            <button onClick={() => { setSent(false); setEmail(''); }}
              className="text-xs font-bold text-blue-600 hover:text-[#1744a0] hover:underline mt-2 cursor-pointer" style={{ background: 'none', border: 'none' }}>
              Try a different email
            </button>
          </div>
        )}

        {/* Back to login */}
        <Link to="/login" className="text-slate-500 hover:text-blue-600 font-bold text-xs transition-all mt-6 text-center block">
          ← Back to Sign In
        </Link>
      </div>
    </div>
  );
}
