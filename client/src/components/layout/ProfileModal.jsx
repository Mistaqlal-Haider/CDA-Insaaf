import { useState, useEffect, useRef } from 'react';
import { toast } from 'react-hot-toast';
import useAuthStore from '../../store/authStore';
import { getMyProfile, updateMyProfile, changePassword } from '../../api/settingsApi';
import useBodyLock from '../../hooks/useBodyLock';

/* ── Helpers ─────────────────────────────────────────────────── */
const EyeIcon = ({ open }) => open ? (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
) : (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
  </svg>
);

/* ── SRS-22: Complexity rules (mirror server-side) ──────────── */
const RULES = [
  { id: 'len',   label: '8+ characters',           test: (p) => p.length >= 8 },
  { id: 'upper', label: 'Uppercase letter (A–Z)',   test: (p) => /[A-Z]/.test(p) },
  { id: 'num',   label: 'Number (0–9)',             test: (p) => /[0-9]/.test(p) },
  { id: 'spec',  label: 'Special character (@#$%^&*)', test: (p) => /[@#$%^&*!_\-+=?<>]/.test(p) },
];

const getPwStrength = (pw) => RULES.filter(r => r.test(pw)).length;

const STRENGTH_META = [
  { label: '',          color: '#475569'  },
  { label: 'Too Weak',  color: '#ef4444'  },
  { label: 'Weak',      color: '#f97316'  },
  { label: 'Fair',      color: '#f59e0b'  },
  { label: 'Strong',    color: '#22c55e'  },
];

/** Returns null if valid, error string if not **/
const validateComplexity = (pw) => {
  for (const rule of RULES) if (!rule.test(pw)) return `Missing: ${rule.label}`;
  return null;
};

/* ── Read-only field ─────────────────────────────────────────── */
function ReadField({ label, value }) {
  return (
    <div className="rounded-xl px-4 py-3"
      style={{ background: 'var(--theme-card)', border: '1px solid var(--theme-border)' }}>
      <p className="text-xs mb-0.5" style={{ color: 'var(--theme-text-muted)' }}>{label}</p>
      <p className="text-sm font-semibold" style={{ color: 'var(--theme-text)' }}>{value || '—'}</p>
    </div>
  );
}

/* ── Password input ──────────────────────────────────────────── */
function PwInput({ label, value, onChange, show, onToggle, placeholder = '••••••••' }) {
  return (
    <div>
      <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--theme-text-muted)' }}>
        {label} <span style={{ color: '#ef4444' }}>*</span>
      </label>
      <div className="relative">
        <input
          type={show ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className="cda-input text-sm pr-10"
        />
        <button type="button" onClick={onToggle}
          className="absolute right-3 top-1/2 -translate-y-1/2"
          style={{ color: 'var(--theme-text-muted)' }}>
          <EyeIcon open={show} />
        </button>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   ProfileModal — universal profile + security panel
   Opened from TopNav profile chip (all roles)
══════════════════════════════════════════════════════════════ */
export default function ProfileModal({ onClose, initialTab = 'profile' }) {
  const { user, updateUser } = useAuthStore();
  const [activeTab, setActiveTab] = useState(initialTab);

  /* ── Profile state ───────────────────────────────────────── */
  const [contact,      setContact]      = useState('');
  const [profileLoad,  setProfileLoad]  = useState(true);
  const [savingProfile,setSavingProfile]= useState(false);

  /* ── Password state ──────────────────────────────────────── */
  const [pwForm, setPwForm]     = useState({ current: '', newPw: '', confirm: '' });
  const [showPw, setShowPw]     = useState({ current: false, newPw: false, confirm: false });
  const [savingPw, setSavingPw] = useState(false);
  const [curPwErr, setCurPwErr] = useState(''); // highlights current-pw field on 401

  /* ── Fetch profile on mount ──────────────────────────────── */
  useEffect(() => {
    (async () => {
      try {
        const res = await getMyProfile();
        setContact(res.data.data.user.contactNumber || '');
        if (updateUser) updateUser(res.data.data.user);
      } catch { /* silent */ }
      finally { setProfileLoad(false); }
    })();
  }, []);

  /* ── Close on Escape ─────────────────────────────────────── */
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  /* ── Profile save ────────────────────────────────────────── */
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await updateMyProfile({ contactNumber: contact.trim() });
      // Update Zustand store so TopNav reflects change instantly (SRS-17)
      if (updateUser) updateUser(res.data.data.user);
      toast.success('Profile updated successfully ✓');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Update failed');
    } finally { setSavingProfile(false); }
  };

  /* ── Password save (SRS-21-23) ──────────────────────────── */
  const pwStrength = getPwStrength(pwForm.newPw);
  const pwStrMeta  = STRENGTH_META[Math.min(pwStrength, STRENGTH_META.length - 1)];
  const pwMismatch = pwForm.confirm && pwForm.newPw !== pwForm.confirm;
  // All 4 complexity rules must pass + confirm must match + current must be filled
  const complexityOk = validateComplexity(pwForm.newPw) === null;
  const pwValid = pwForm.current && pwForm.newPw && pwForm.confirm && !pwMismatch && complexityOk;

  const handleSavePassword = async (e) => {
    e.preventDefault();
    if (!pwValid) return;
    setCurPwErr('');
    setSavingPw(true);
    try {
      await changePassword({ currentPassword: pwForm.current, newPassword: pwForm.newPw });
      toast.success('Password changed successfully ✓', { duration: 4000 }); // SRS-23
      setPwForm({ current: '', newPw: '', confirm: '' });
    } catch (err) {
      const msg = err.response?.data?.message || 'Password change failed';
      // If backend says current password wrong, highlight that field specifically
      if (err.response?.status === 401 || err.response?.data?.field === 'currentPassword') {
        setCurPwErr(msg);
      } else {
        toast.error(msg);
      }
    } finally { setSavingPw(false); }
  };

  const initials = user?.fullName
    ? user.fullName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
    : '??';

  const ROLE_COLORS = {
    'Super Admin':      { bg: 'rgba(168,85,247,0.15)', color: '#c084fc' },
    'Department Admin': { bg: 'rgba(58,110,232,0.15)',  color: '#5992ff' },
    'Employee':         { bg: 'rgba(34,197,94,0.15)',   color: '#22c55e' },
  };
  const roleBadge = ROLE_COLORS[user?.role] || ROLE_COLORS['Employee'];

  useBodyLock();

  return (
    <div className="fixed inset-0 flex items-center justify-center p-4" style={{ zIndex: 200 }}>
      {/* Backdrop */}
      <div className="absolute inset-0 backdrop-blur-xl" style={{ background: 'rgba(0,0,0,0.88)' }}
        onClick={onClose} />

      <div
        className="relative w-full max-w-lg max-h-[92vh] flex flex-col rounded-2xl overflow-hidden fade-in-up"
        style={{ background: 'var(--theme-surface)', border: '1px solid var(--theme-border)' }}>

        {/* ── Header ──────────────────────────────────────────── */}
        <div className="flex items-center gap-4 p-6 shrink-0"
          style={{ borderBottom: '1px solid var(--theme-border)' }}>

          {/* Avatar */}
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-lg font-bold text-white shrink-0"
            style={{ background: 'linear-gradient(135deg,var(--color-brand-600),var(--color-brand-400))' }}>
            {initials}
          </div>

          <div className="flex-1 min-w-0">
            <h2 className="text-base font-bold truncate" style={{ color: 'var(--theme-text)' }}>
              {user?.fullName || 'My Profile'}
            </h2>
            <p className="text-xs truncate mt-0.5" style={{ color: 'var(--theme-text-muted)' }}>
              {user?.email}
            </p>
            <span className="inline-block text-xs font-semibold mt-1.5 px-2.5 py-0.5 rounded-full"
              style={{ background: roleBadge.bg, color: roleBadge.color }}>
              {user?.role}
            </span>
          </div>

          {/* Close */}
          <button onClick={onClose} className="p-2 rounded-xl shrink-0 transition-colors"
            style={{ color: 'var(--theme-text-muted)' }}
            onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--theme-card)')}
            onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            aria-label="Close">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* ── Tabs ────────────────────────────────────────────── */}
        <div className="flex gap-1 px-6 pt-4 shrink-0">
          {[
            { key: 'profile',  label: '👤 Profile Info'  },
            { key: 'security', label: '🔐 Security'      },
          ].map(({ key, label }) => (
            <button key={key} onClick={() => setActiveTab(key)}
              className="px-4 py-2 text-sm font-semibold rounded-xl transition-all"
              style={{
                background: activeTab === key ? 'rgba(58,110,232,0.18)' : 'transparent',
                color:      activeTab === key ? 'var(--color-brand-400)' : 'var(--theme-text-muted)',
                border:     activeTab === key ? '1px solid rgba(58,110,232,0.3)' : '1px solid transparent',
              }}>
              {label}
            </button>
          ))}
        </div>

        {/* ── Scrollable body ─────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">

          {/* ── PROFILE TAB ─────────────────────────────────── */}
          {activeTab === 'profile' && (
            <>
              {profileLoad ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-14 rounded-xl animate-pulse"
                      style={{ background: 'var(--theme-card)' }} />
                  ))}
                </div>
              ) : (
                <>
                  {/* Read-only identity fields */}
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider mb-2"
                      style={{ color: 'var(--theme-text-muted)' }}>
                      Identity (read-only)
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <ReadField label="Full Name"   value={user?.fullName}   />
                      <ReadField label="Employee ID" value={user?.employeeId} />
                      <ReadField label="Department"  value={user?.department} />
                      <ReadField label="BPS Grade"   value={user?.bpsGrade ? `BPS-${user.bpsGrade}` : null} />
                    </div>
                  </div>

                  {/* Official email */}
                  <ReadField label="Official Email" value={user?.email} />

                  {/* Editable: contact number */}
                  <form onSubmit={handleSaveProfile} className="space-y-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider mb-2"
                        style={{ color: 'var(--theme-text-muted)' }}>
                        Editable Fields
                      </p>
                      <label className="block text-xs font-semibold mb-1.5"
                        style={{ color: 'var(--theme-text-muted)' }}>
                        Contact Number (SRS-15)
                      </label>
                      <input
                        id="profile-contact"
                        type="tel"
                        value={contact}
                        onChange={(e) => setContact(e.target.value)}
                        placeholder="+92 300 1234567"
                        className="cda-input text-sm"
                      />
                      <p className="text-xs mt-1" style={{ color: 'var(--theme-text-muted)' }}>
                        Name, email, and employee ID can only be changed by a Super Admin.
                      </p>
                    </div>

                    <button type="submit" disabled={savingProfile}
                      id="profile-save-btn"
                      className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all"
                      style={{
                        background: 'linear-gradient(135deg,var(--color-brand-600),var(--color-brand-500))',
                        color: '#fff',
                        boxShadow: '0 4px 14px rgba(58,110,232,0.3)',
                      }}>
                      {savingProfile
                        ? <><span className="spinner" style={{ width: 14, height: 14 }} />Saving…</>
                        : '💾 Save Profile'}
                    </button>
                  </form>
                </>
              )}
            </>
          )}

          {/* ── SECURITY TAB ────────────────────────────────── */}
          {activeTab === 'security' && (
            <form onSubmit={handleSavePassword} noValidate className="space-y-4">
              <p className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--theme-text-muted)' }}>
                Change Password — SRS-21 to SRS-23
              </p>

              {/* Current Password (SRS-21) */}
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--theme-text-muted)' }}>
                  Current Password <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <div className="relative">
                  <input
                    type={showPw.current ? 'text' : 'password'}
                    value={pwForm.current}
                    onChange={(e) => { setPwForm(p => ({ ...p, current: e.target.value })); setCurPwErr(''); }}
                    placeholder="Your current password"
                    className="cda-input text-sm pr-10"
                    style={{ outline: curPwErr ? '1.5px solid #ef4444' : undefined }}
                  />
                  <button type="button" onClick={() => setShowPw(s => ({ ...s, current: !s.current }))}
                    className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--theme-text-muted)' }}>
                    <EyeIcon open={showPw.current} />
                  </button>
                </div>
                {curPwErr && (
                  <p className="mt-1 text-xs flex items-center gap-1" style={{ color: '#ef4444' }}>
                    <span>✕</span> {curPwErr}
                  </p>
                )}
              </div>

              {/* New Password (SRS-22) */}
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--theme-text-muted)' }}>
                  New Password <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <div className="relative">
                  <input
                    type={showPw.newPw ? 'text' : 'password'}
                    value={pwForm.newPw}
                    onChange={(e) => setPwForm(p => ({ ...p, newPw: e.target.value }))}
                    placeholder="Min. 8 chars with uppercase, number & symbol"
                    className="cda-input text-sm pr-10"
                  />
                  <button type="button" onClick={() => setShowPw(s => ({ ...s, newPw: !s.newPw }))}
                    className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--theme-text-muted)' }}>
                    <EyeIcon open={showPw.newPw} />
                  </button>
                </div>

                {/* Strength bar */}
                {pwForm.newPw && (
                  <div className="mt-2">
                    <div className="flex justify-between text-xs mb-1">
                      <span style={{ color: 'var(--theme-text-muted)' }}>Strength</span>
                      <span className="font-semibold" style={{ color: pwStrMeta.color }}>{pwStrMeta.label}</span>
                    </div>
                    <div className="flex gap-1">
                      {[1,2,3,4].map(i => (
                        <div key={i} className="flex-1 h-1.5 rounded-full transition-all duration-300"
                          style={{ background: i <= pwStrength ? pwStrMeta.color : 'rgba(255,255,255,0.1)' }} />
                      ))}
                    </div>
                  </div>
                )}

                {/* SRS-22: Always-visible requirements checklist */}
                <ul className="mt-2.5 space-y-1.5 rounded-xl px-3 py-2.5"
                  style={{ background: 'var(--theme-card)', border: '1px solid var(--theme-border)' }}>
                  {RULES.map(rule => {
                    const ok = pwForm.newPw ? rule.test(pwForm.newPw) : false;
                    return (
                      <li key={rule.id} className="flex items-center gap-2 text-xs transition-colors"
                        style={{ color: ok ? '#22c55e' : 'var(--theme-text-muted)' }}>
                        <span className="w-4 h-4 rounded-full flex items-center justify-center shrink-0 text-xs font-bold"
                          style={{
                            background: ok ? 'rgba(34,197,94,0.15)' : 'rgba(255,255,255,0.05)',
                            border: `1px solid ${ok ? 'rgba(34,197,94,0.4)' : 'rgba(255,255,255,0.1)'}`,
                            color: ok ? '#22c55e' : '#475569',
                          }}>
                          {ok ? '✓' : '○'}
                        </span>
                        {rule.label}
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Confirm Password */}
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--theme-text-muted)' }}>
                  Confirm New Password <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <div className="relative">
                  <input
                    type={showPw.confirm ? 'text' : 'password'}
                    value={pwForm.confirm}
                    onChange={(e) => setPwForm(p => ({ ...p, confirm: e.target.value }))}
                    placeholder="Repeat your new password"
                    className="cda-input text-sm pr-10"
                    style={{ outline: pwMismatch ? '1.5px solid #ef4444' : (!pwMismatch && pwForm.confirm && pwForm.newPw ? '1.5px solid #22c55e' : undefined) }}
                  />
                  <button type="button" onClick={() => setShowPw(s => ({ ...s, confirm: !s.confirm }))}
                    className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--theme-text-muted)' }}>
                    <EyeIcon open={showPw.confirm} />
                  </button>
                </div>
                {pwMismatch && <p className="mt-1 text-xs" style={{ color: '#ef4444' }}>✕ Passwords do not match</p>}
                {!pwMismatch && pwForm.confirm && pwForm.newPw && (
                  <p className="mt-1 text-xs" style={{ color: '#22c55e' }}>✓ Passwords match</p>
                )}
              </div>

              <button type="submit" disabled={!pwValid || savingPw}
                id="change-pw-btn"
                className="w-full flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all"
                style={{
                  background: pwValid ? 'linear-gradient(135deg,var(--color-brand-600),var(--color-brand-500))' : 'var(--theme-card)',
                  color:      pwValid ? '#fff' : 'var(--theme-text-muted)',
                  border:     '1px solid var(--theme-border)',
                  boxShadow:  pwValid ? '0 4px 14px rgba(58,110,232,0.3)' : 'none',
                  cursor:     pwValid ? 'pointer' : 'not-allowed',
                  opacity:    savingPw ? 0.7 : 1,
                }}>
                {savingPw
                  ? <><span className="spinner" style={{ width: 14, height: 14 }} />Updating…</>
                  : '🔒 Update Password'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
