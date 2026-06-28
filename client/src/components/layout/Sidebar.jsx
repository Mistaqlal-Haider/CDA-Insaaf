import { useNavigate, useLocation } from 'react-router-dom';
import { LayoutDashboard, FilePlus2, ClipboardList } from 'lucide-react';
import useAuthStore from '../../store/authStore';
import { useTheme } from '../../context/ThemeContext';
import cdaLogo from '../../assets/cda-logo.png';

/* ─── Navigation definitions ─────────────────────────────────────── */
const SUPER_ADMIN_NAV = [
  { id: 'dashboard',  label: 'Overview',            path: '/superadmin/dashboard',  badge: true },
  { id: 'dept-heads', label: 'Department Heads',     path: '/superadmin/dept-heads'             },
  { id: 'employees',  label: 'Manage Employees',     path: '/superadmin/employees'              },
  { id: 'complaints', label: 'Complaints History',   path: '/superadmin/complaints'             },
  { id: 'reports',    label: 'Reports & Analytics',  path: '/superadmin/reports'                },
];
const SUPER_ADMIN_BOTTOM = [
  { id: 'settings',   label: 'System Settings',      path: '/superadmin/settings'               },
];

const DEPT_ADMIN_NAV = [
  { id: 'dashboard',  label: 'Overview',              path: '/admin/dashboard'                   },
  { id: 'queue',      label: 'Department Queue',      path: '/admin/queue',         badge: true  },
  { id: 'reports',    label: 'Performance Reports',   path: '/admin/reports'                     },
];
const DEPT_ADMIN_BOTTOM = [];

const EMPLOYEE_NAV = [
  { id: 'dashboard', label: 'My Dashboard',    path: '/employee/dashboard',  LucideIcon: LayoutDashboard },
  { id: 'submit',    label: 'Submit Complaint', path: '/employee/submit',     LucideIcon: FilePlus2       },
  { id: 'history',   label: 'My Grievances',   path: '/employee/complaints', LucideIcon: ClipboardList   },
];
const EMPLOYEE_BOTTOM = [];

/* ─── SVG path data ──────────────────────────────────────────────── */
const ICONS = {
  dashboard:  'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
  'dept-heads':'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z',
  employees:  'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z',
  complaints: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
  reports:    'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z',
  settings:   'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065zM15 12a3 3 0 11-6 0 3 3 0 016 0z',
  queue:      'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01',
  submit:     'M12 4v16m8-8H4',
  history:    'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
};

/* ─── Brand token — single source of truth ───────────────────────── */
const BRAND = '#1e56b8';
const BRAND_LIGHT_BG = 'rgba(30,86,184,0.08)';
const BRAND_HOVER_BG = 'rgba(30,86,184,0.05)';

const NavIcon = ({ id }) => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d={ICONS[id] || ICONS.dashboard} />
  </svg>
);

export default function Sidebar({ isOpen, pendingCount = 0 }) {
  const { user, logout } = useAuthStore();
  const { isDark } = useTheme();
  const navigate      = useNavigate();
  const { pathname }  = useLocation();

  const isSuperAdmin = user?.role === 'Super Admin';
  const isDeptAdmin  = user?.role === 'Department Admin';

  const navItems    = isSuperAdmin ? SUPER_ADMIN_NAV    : isDeptAdmin ? DEPT_ADMIN_NAV    : EMPLOYEE_NAV;
  const bottomItems = isSuperAdmin ? SUPER_ADMIN_BOTTOM : isDeptAdmin ? DEPT_ADMIN_BOTTOM : EMPLOYEE_BOTTOM;

  const isActive = (path) => pathname === path || pathname.startsWith(path + '/');

  const roleLabel = isSuperAdmin ? 'Super Admin'
    : isDeptAdmin ? `${user?.department || ''} Admin`
    : 'Employee Portal';

  /* ── Nav item ──────────────────────────────────────────────────── */
  const NavItem = ({ item }) => {
    const active = isActive(item.path);

    const activeStyle = {
      background:  BRAND_LIGHT_BG,
      borderLeft:  `3px solid ${BRAND}`,
      color:       BRAND,
      fontWeight:  600,
    };
    const inactiveStyle = {
      background:  'transparent',
      borderLeft:  '3px solid transparent',
      color:       isDark ? '#94a3b8' : '#475569',
    };

    return (
      <button
        onClick={() => navigate(item.path)}
        className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-r-xl text-sm transition-all duration-150 group"
        style={active ? activeStyle : inactiveStyle}
        onMouseEnter={e => {
          if (!active) {
            e.currentTarget.style.background = isDark ? 'rgba(255,255,255,0.05)' : BRAND_HOVER_BG;
            e.currentTarget.style.color = isDark ? '#cbd5e1' : '#1e3a5f';
          }
        }}
        onMouseLeave={e => {
          if (!active) {
            e.currentTarget.style.background = 'transparent';
            e.currentTarget.style.color = isDark ? '#94a3b8' : '#475569';
          }
        }}
      >
        <span style={{ color: active ? BRAND : isDark ? '#64748b' : '#94a3b8' }}
              className="transition-colors shrink-0">
          {item.LucideIcon
            ? <item.LucideIcon className="w-5 h-5 text-slate-500" style={{ color: active ? BRAND : isDark ? '#64748b' : '#94a3b8' }} />
            : <NavIcon id={item.id} />}
        </span>

        <span className="flex-1 text-left truncate">{item.label}</span>

        {item.badge && pendingCount > 0 && (
          <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-full min-w-[20px] text-center"
            style={{ background: '#ef4444', color: '#fff' }}>
            {pendingCount > 99 ? '99+' : pendingCount}
          </span>
        )}
      </button>
    );
  };

  const content = (
    <div className="flex flex-col h-full py-5">

      <div className="flex items-center gap-3 px-5 pb-6 pt-1">
        <div className="w-9 h-9 shrink-0 rounded-xl overflow-hidden flex items-center justify-center"
             style={{ background: 'rgba(30,86,184,0.08)', border: '1px solid rgba(30,86,184,0.18)' }}>
          <img
            src={cdaLogo}
            alt="CDA Official Logo"
            className="w-7 h-7 object-contain"
            style={{ filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.15))' }}
          />
        </div>
        <div>
          <p className="font-extrabold text-sm tracking-tight leading-tight"
             style={{ color: isDark ? '#f1f5f9' : '#0f172a' }}>
            CDA‑Insaaf
          </p>
          <p className="text-[10px] font-semibold uppercase tracking-widest mt-0.5"
             style={{ color: BRAND }}>
            {roleLabel}
          </p>
        </div>
      </div>

      <div className="mx-5 mb-3" style={{ height: 1, background: isDark ? 'rgba(255,255,255,0.07)' : '#e2e8f0' }} />

      <nav className="flex-1 space-y-0.5 px-2 overflow-y-auto">
        {navItems.map(item => <NavItem key={item.id} item={item} />)}
      </nav>

      <div className="mt-auto px-2 space-y-0.5 pt-3">
        {bottomItems.length > 0 && (
          <>
            <div className="mx-2 mb-3" style={{ height: 1, background: isDark ? 'rgba(255,255,255,0.07)' : '#e2e8f0' }} />
            {bottomItems.map(item => <NavItem key={item.id} item={item} />)}
          </>
        )}

        <div
          className="pt-3 mx-1"
          style={{ borderTop: `1px solid ${isDark ? 'rgba(255,255,255,0.07)' : '#f1f5f9'}` }}
        >
          <button
            onClick={() => logout()}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-r-xl text-sm font-medium transition-all duration-150"
            style={{ color: '#ef4444', borderLeft: '3px solid transparent' }}
            onMouseEnter={e => {
              e.currentTarget.style.background = 'rgba(239,68,68,0.08)';
              e.currentTarget.style.borderLeftColor = '#ef4444';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background = 'transparent';
              e.currentTarget.style.borderLeftColor = 'transparent';
            }}
          >
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
            </svg>
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );

  const sidebarStyle = {
    background:  isDark ? '#121b30' : '#ffffff',
    borderRight: `1px solid ${isDark ? 'rgba(255,255,255,0.08)' : '#e2e8f0'}`,
    width: 240,
  };

  return (
    <>
      <aside className="hidden lg:flex flex-col shrink-0 h-full theme-surface" style={sidebarStyle}>
        {content}
      </aside>

      {isOpen && (
        <div
          className="fixed inset-0 z-20 lg:hidden"
          style={{ background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(2px)' }}
        />
      )}

      <aside
        className="fixed inset-y-0 left-0 z-30 flex flex-col lg:hidden theme-surface transition-transform duration-300 ease-in-out"
        style={{ ...sidebarStyle, transform: isOpen ? 'translateX(0)' : 'translateX(-100%)' }}
      >
        {content}
      </aside>
    </>
  );
}
