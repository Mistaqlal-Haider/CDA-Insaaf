import { useState, useRef, useEffect } from 'react';
import useAuthStore from '../../store/authStore';
import { useTheme } from '../../context/ThemeContext';
import ProfileModal from './ProfileModal';
import NotificationBell from './NotificationBell';

/* ─── Brand token ───────────────────────────────────────────────── */
const BRAND = '#1e56b8';


/* ── Sun icon ─────────────────────────────────────────────────── */
function SunIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707M17.657 17.657l-.707-.707M6.343 6.343l-.707-.707M12 8a4 4 0 100 8 4 4 0 000-8z"/>
    </svg>
  );
}

/* ── Moon icon ────────────────────────────────────────────────── */
function MoonIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"/>
    </svg>
  );
}

/* ── TopNav ───────────────────────────────────────────────────── */
export default function TopNav({ onMenuClick }) {
  const { user, logout }    = useAuthStore();
  const { isDark, toggle }  = useTheme();
  const [menuOpen, setMenuOpen]       = useState(false);
  const [showProfile, setShowProfile]  = useState(false);
  const [profileTab,  setProfileTab]   = useState('profile'); // 'profile' | 'security'
  const menuRef = useRef(null);

  const initials = user?.fullName
    ? user.fullName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()
    : '??';

  const roleDisplay = user?.role || 'Super Admin';

  /* ── Close dropdown on outside click ───────────────────────── */
  useEffect(() => {
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <>
      <header
        className="flex items-center justify-between px-6 py-3 shrink-0 theme-surface"
        style={{
          background:   isDark ? 'rgba(18,27,48,0.92)' : 'rgba(255,255,255,0.95)',
          backdropFilter: 'blur(12px)',
          borderBottom: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : '#e2e8f0'}`,
          minHeight: 64,
          position: 'relative',
          zIndex: 100,
        }}>

        {/* ── Left: hamburger (mobile) + brand ─────────────── */}
        <div className="flex items-center gap-4">
          <button
            onClick={onMenuClick}
            className="lg:hidden p-2 rounded-lg transition-colors"
            style={{ color: isDark ? '#64748b' : '#475569' }}
            onMouseEnter={(e) => (e.currentTarget.style.background = isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9')}
            onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            aria-label="Open menu">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          <div>
            <p className="font-bold text-sm leading-tight"
               style={{ color: isDark ? '#f1f5f9' : '#0f172a' }}>
              Capital Development Authority
            </p>
            <p className="text-xs"
               style={{ color: isDark ? '#64748b' : '#64748b' }}>
              Internal Grievance Management System
            </p>
          </div>
        </div>

        {/* ── Right: date + theme toggle + notifications + profile ── */}
        <div className="flex items-center gap-3">

          {/* Current date chip */}
          <div
            className="hidden sm:flex items-center gap-2 text-xs px-3 py-1.5 rounded-lg"
            style={{
              background: isDark ? 'rgba(255,255,255,0.05)' : '#f8fafc',
              color:      isDark ? '#64748b' : '#64748b',
              border:     `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : '#e2e8f0'}`,
            }}>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            {new Date().toLocaleDateString('en-PK', { day: '2-digit', month: 'short', year: 'numeric' })}
          </div>

          {/* ── Theme Toggle ───────────────────────────────── */}
          <button
            id="theme-toggle-btn"
            onClick={toggle}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Light mode' : 'Dark mode'}
            className="relative flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-300"
            style={{
              background: isDark ? 'rgba(255,255,255,0.07)' : `rgba(30,86,184,0.08)`,
              border:     isDark ? '1px solid rgba(255,255,255,0.1)' : `1px solid rgba(30,86,184,0.2)`,
              color:      isDark ? '#94a3b8' : BRAND,
            }}
            onMouseEnter={(e) => { e.currentTarget.style.transform = 'scale(1.05)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.transform = 'scale(1)'; }}>
            <span style={{ display: 'inline-flex', transition: 'transform 0.4s ease', transform: isDark ? 'rotate(0deg)' : 'rotate(180deg)' }}>
              {isDark ? <MoonIcon /> : <SunIcon />}
            </span>
            <span className="hidden sm:inline">{isDark ? 'Dark' : 'Light'}</span>
          </button>

          {/* ── Notification Bell ────────────────────────────── */}
          <NotificationBell isDark={isDark} />

          {/* ── Profile chip ──────────────────────────────────── */}
          <div className="relative" ref={menuRef}>
            <button
              id="profile-chip-btn"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              aria-haspopup="true"
              className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl transition-all"
              style={{
                background: isDark ? 'rgba(255,255,255,0.07)' : `rgba(30,86,184,0.07)`,
                border:     isDark ? '1px solid rgba(255,255,255,0.1)' : `1px solid rgba(30,86,184,0.18)`,
              }}
              onMouseEnter={(e) => (e.currentTarget.style.background = isDark ? 'rgba(255,255,255,0.11)' : `rgba(30,86,184,0.13)`)}
              onMouseLeave={(e) => (e.currentTarget.style.background = isDark ? 'rgba(255,255,255,0.07)' : `rgba(30,86,184,0.07)`)}
            >
              {/* Avatar */}
              <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                style={{ background: `linear-gradient(135deg, ${BRAND}, #3b82f6)` }}>
                {initials}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-semibold leading-tight"
                   style={{ color: isDark ? '#e2e8f0' : '#0f172a' }}>
                  {user?.fullName || 'Admin'}
                </p>
                <p className="leading-tight text-[0.65rem]"
                   style={{ color: BRAND }}>
                  {roleDisplay}
                </p>
              </div>
              {/* Chevron */}
              <svg
                className="w-3.5 h-3.5 hidden sm:block transition-transform duration-200"
                style={{ color: isDark ? '#64748b' : '#94a3b8', transform: menuOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}
                fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {/* ── Dropdown menu ── */}
            {menuOpen && (
              <div
                className="absolute right-0 top-full rounded-2xl overflow-hidden fade-in-up"
                style={{
                  marginTop:  '10px',
                  width:      '232px',
                  zIndex:     9999,
                  background: isDark ? '#0f1829' : '#ffffff',
                  border:     `1px solid ${isDark ? 'rgba(255,255,255,0.1)' : '#e2e8f0'}`,
                  boxShadow:  isDark
                    ? '0 20px 60px rgba(0,0,0,0.7), 0 4px 16px rgba(0,0,0,0.4)'
                    : '0 12px 40px rgba(0,0,0,0.12), 0 2px 8px rgba(0,0,0,0.06)',
                }}>

                {/* User info header */}
                <div className="px-4 py-3.5"
                  style={{
                    borderBottom: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : '#f1f5f9'}`,
                    background:   isDark ? 'rgba(255,255,255,0.03)' : '#f8fafc',
                  }}>
                  <p className="text-xs font-bold truncate"
                     style={{ color: isDark ? '#f1f5f9' : '#0f172a' }}>
                    {user?.fullName}
                  </p>
                  <p className="text-xs truncate mt-0.5"
                     style={{ color: isDark ? '#64748b' : '#64748b' }}>
                    {user?.email}
                  </p>
                </div>

                {/* Menu items */}
                <div className="p-1.5">
                  {/* My Profile */}
                  <button
                    id="profile-menu-item"
                    onClick={() => { setMenuOpen(false); setProfileTab('profile'); setShowProfile(true); }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all text-left"
                    onMouseEnter={(e) => (e.currentTarget.style.background = isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}>
                    <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                      style={{ background: `rgba(30,86,184,0.1)`, color: BRAND }}>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                    </span>
                    <div>
                      <p className="text-sm font-semibold"
                         style={{ color: isDark ? '#e2e8f0' : '#0f172a' }}>My Profile</p>
                      <p className="text-xs"
                         style={{ color: isDark ? '#475569' : '#64748b' }}>Update info & password</p>
                    </div>
                  </button>

                  {/* Security */}
                  <button
                    id="security-menu-item"
                    onClick={() => { setMenuOpen(false); setProfileTab('security'); setShowProfile(true); }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all text-left"
                    onMouseEnter={(e) => (e.currentTarget.style.background = isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f9')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}>
                    <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                      style={{ background: 'rgba(168,85,247,0.12)', color: '#a855f7' }}>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      </svg>
                    </span>
                    <div>
                      <p className="text-sm font-semibold"
                         style={{ color: isDark ? '#e2e8f0' : '#0f172a' }}>Security</p>
                      <p className="text-xs"
                         style={{ color: isDark ? '#475569' : '#64748b' }}>Change password</p>
                    </div>
                  </button>

                  <div className="my-1 mx-1"
                       style={{ height: 1, background: isDark ? 'rgba(255,255,255,0.07)' : '#f1f5f9' }} />

                  {/* Sign out */}
                  <button
                    id="signout-menu-item"
                    onClick={() => { setMenuOpen(false); logout(); }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all text-left"
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(239,68,68,0.08)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}>
                    <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                      style={{ background: 'rgba(239,68,68,0.1)', color: '#ef4444' }}>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                      </svg>
                    </span>
                    <div>
                      <p className="text-sm font-semibold" style={{ color: '#ef4444' }}>Sign Out</p>
                      <p className="text-xs"
                         style={{ color: isDark ? '#475569' : '#64748b' }}>End your session</p>
                    </div>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ── Profile Modal ── */}
      {showProfile && (
        <ProfileModal
          initialTab={profileTab}
          onClose={() => setShowProfile(false)}
        />
      )}
    </>
  );
}
