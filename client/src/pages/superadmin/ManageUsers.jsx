import { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { getAllUsers, updateUserStatus, updateUserIdentity } from '../../api/adminApi';

/* ── Status Badge ─────────────────────────────────────────────── */
function Badge({ status }) {
  const map = {
    Active:   { bg:'rgba(34,197,94,0.13)',   color:'#22c55e' },
    Blocked:  { bg:'rgba(239,68,68,0.13)',   color:'#ef4444' },
    Inactive: { bg:'rgba(100,116,139,0.18)', color:'#94a3b8' },
  };
  const s = map[status] || map.Inactive;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full"
      style={{ background:s.bg, color:s.color }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background:s.color }}/>
      {status}
    </span>
  );
}

/* ── Skeleton row ─────────────────────────────────────────────── */
const SkeletonRow = () => (
  <tr>
    {[160,120,120,80,90,90,130].map((w,i) => (
      <td key={i} className="px-5 py-4">
        <div className="h-4 rounded-lg animate-pulse" style={{ width:w, background:'rgba(255,255,255,0.06)'}}/>
      </td>
    ))}
  </tr>
);

/* ── Edit Identity Modal ──────────────────────────────────────── */
function EditModal({ user, onClose, onSaved }) {
  const [form, setForm] = useState({
    fullName:   user.fullName   || '',
    email:      user.email      || '',
    employeeId: user.employeeId || '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = 'unset'; };
  }, []);

  const set = (field) => (e) => setForm(f => ({ ...f, [field]: e.target.value }));

  const handleSave = async (e) => {
    e.preventDefault();
    const updates = {};
    if (form.fullName.trim()   !== user.fullName)   updates.fullName   = form.fullName.trim();
    if (form.email.trim()      !== user.email)       updates.email      = form.email.trim();
    if (form.employeeId.trim() !== user.employeeId)  updates.employeeId = form.employeeId.trim();
    if (Object.keys(updates).length === 0) { toast('No changes detected.'); return; }
    setSaving(true);
    try {
      const res = await updateUserIdentity(user._id, updates);
      toast.success('User identity updated successfully.');
      onSaved(res.data.data.user);
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Update failed.');
    } finally { setSaving(false); }
  };

  const FIELDS = [
    {
      field: 'fullName', label: 'Full Name', type: 'text',
      placeholder: 'Muhammad Ali Khan',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/>
        </svg>
      ),
    },
    {
      field: 'email', label: 'Email Address', type: 'email',
      placeholder: 'employee@cda.gov.pk',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
        </svg>
      ),
    },
    {
      field: 'employeeId', label: 'Employee ID', type: 'text',
      placeholder: 'CDA-2026-001',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0"/>
        </svg>
      ),
    },
  ];

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)' }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="w-full max-w-[440px] rounded-2xl overflow-hidden shadow-2xl theme-surface"
        style={{
          background: 'var(--theme-surface)',
          border: '1px solid var(--theme-border)',
          boxShadow: '0 24px 64px rgba(0,0,0,0.2)',
        }}
      >
        {/* Gradient accent bar */}
        <div style={{ height: 3, background: 'linear-gradient(90deg,#3a6ee8,#6ea8fe,#3a6ee8)', backgroundSize: '200% 100%' }}/>

        {/* Header */}
        <div className="px-6 pt-5 pb-4 flex items-center justify-between"
          style={{ borderBottom: '1px solid var(--theme-border)' }}>
          <div className="flex items-center gap-3">
            {/* Avatar */}
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold shrink-0"
              style={{ background: 'rgba(58,110,232,0.15)', color: 'var(--color-brand-500)', border: '1px solid rgba(58,110,232,0.3)' }}
            >
              {user.fullName?.charAt(0)?.toUpperCase() || '?'}
            </div>
            <div>
              <h2 className="text-sm font-bold leading-tight" style={{ color: 'var(--theme-text)' }}>Edit Employee Identity</h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--theme-text-muted)' }}>
                {user.employeeId} &middot; {user.department}
              </p>
            </div>
          </div>
          {/* Close */}
          <button
            type="button" onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-sm transition-all"
            style={{ background: 'var(--theme-card)', color: 'var(--theme-text-muted)', border: '1px solid var(--theme-border)' }}
            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.12)'; e.currentTarget.style.color = '#ef4444'; e.currentTarget.style.borderColor = 'rgba(239,68,68,0.2)' }}
            onMouseLeave={e => { e.currentTarget.style.background = 'var(--theme-card)'; e.currentTarget.style.color = 'var(--theme-text-muted)'; e.currentTarget.style.borderColor = 'var(--theme-border)' }}
          >✕</button>
        </div>

        {/* Form */}
        <form onSubmit={handleSave} className="px-6 py-5 space-y-4 overflow-visible">
          {FIELDS.map(({ field, label, type, placeholder, icon }) => (
            <div key={field}>
              <label className="flex items-center gap-1.5 text-xs font-semibold mb-2" style={{ color: 'var(--theme-text-muted)' }}>
                <span style={{ color: 'var(--color-brand-500)' }}>{icon}</span>
                {label}
              </label>
              <input
                type={type}
                value={form[field]}
                onChange={set(field)}
                placeholder={placeholder}
                required
                className="cda-input"
              />
            </div>
          ))}

          {/* Warning note */}
          <div className="flex items-start gap-2.5 rounded-xl px-4 py-3 mt-1"
            style={{ background: 'rgba(234,179,8,0.07)', border: '1px solid rgba(234,179,8,0.18)' }}>
            <svg className="w-4 h-4 shrink-0 mt-0.5" style={{ color: '#ca8a04' }} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/>
            </svg>
            <p className="text-xs leading-relaxed" style={{ color: '#a16207' }}>
              These are identity-critical fields. Changes take effect immediately and may affect the employee's login credentials.
            </p>
          </div>

          {/* Action bar */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button" onClick={onClose}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold transition-all"
              style={{ background: 'var(--theme-card)', color: 'var(--theme-text-muted)', border: '1px solid var(--theme-border)' }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--theme-card-hover)'}
              onMouseLeave={e => e.currentTarget.style.background = 'var(--theme-card)'}
            >Cancel</button>
            <button
              type="submit" disabled={saving}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold transition-all"
              style={{
                background: saving ? 'rgba(58,110,232,0.4)' : 'linear-gradient(135deg,#2d5fd4,#3a6ee8)',
                color: '#fff',
                boxShadow: saving ? 'none' : '0 4px 20px rgba(58,110,232,0.4)',
                border: '1px solid rgba(110,168,254,0.2)',
                cursor: saving ? 'not-allowed' : 'pointer',
              }}
              onMouseEnter={e => { if (!saving) e.currentTarget.style.boxShadow = '0 6px 28px rgba(58,110,232,0.55)'; }}
              onMouseLeave={e => { if (!saving) e.currentTarget.style.boxShadow = '0 4px 20px rgba(58,110,232,0.4)'; }}
            >
              {saving
                ? <><span className="spinner" style={{ width: 13, height: 13 }}/>Saving…</>
                : <><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7"/></svg>Save Changes</>
              }
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}


/* ══════════════════════════════════════════════════════════════
   ManageUsers — Employee Management Page
══════════════════════════════════════════════════════════════ */
export default function ManageUsers() {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [search, setSearch]       = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [actionId, setActionId]   = useState(null);
  const [editTarget, setEditTarget] = useState(null);

  /* ── Fetch ────────────────────────────────────────────────── */
  const fetchEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const params = { role: 'Employee' };
      if (statusFilter) params.status = statusFilter;
      const res = await getAllUsers(params);
      let list = res.data.data.users;
      // Client-side search filter (name or employeeId)
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        list = list.filter(u =>
          u.fullName?.toLowerCase().includes(q) ||
          u.employeeId?.toLowerCase().includes(q)
        );
      }
      setEmployees(list);
    } catch {
      toast.error('Failed to load employees');
    } finally { setLoading(false); }
  }, [search, statusFilter]);

  useEffect(() => {
    const t = setTimeout(fetchEmployees, 300);
    return () => clearTimeout(t);
  }, [fetchEmployees]);

  /* ── Block / Unblock ─────────────────────────────────────── */
  const toggleStatus = async (user) => {
    const newStatus = user.accountStatus === 'Blocked' ? 'Active' : 'Blocked';
    if (newStatus === 'Blocked' &&
      !window.confirm(`Block ${user.fullName}? They will be signed out immediately.`)) return;
    setActionId(user._id);
    try {
      await updateUserStatus(user._id, newStatus);
      toast.success(`${user.fullName} is now ${newStatus}`);
      setEmployees(e => e.map(u => u._id === user._id ? { ...u, accountStatus: newStatus } : u));
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Action failed');
    } finally { setActionId(null); }
  };

  const handleSaved = (updatedUser) => {
    setEmployees(e => e.map(u => u._id === updatedUser._id ? { ...u, ...updatedUser } : u));
  };

  const activeCount  = employees.filter(e => e.accountStatus === 'Active').length;
  const blockedCount = employees.filter(e => e.accountStatus === 'Blocked').length;

  return (
    <DashboardLayout>
      {editTarget && (
        <EditModal user={editTarget} onClose={() => setEditTarget(null)} onSaved={handleSaved} />
      )}

      <div className="space-y-6 fade-in-up">

        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Manage Employees</h1>
            <p className="text-sm mt-1" style={{ color:'#475569' }}>
              View and manage all registered CDA staff accounts.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="px-3 py-1.5 rounded-full font-semibold"
              style={{ background:'rgba(34,197,94,0.12)', color:'#22c55e', border:'1px solid rgba(34,197,94,0.25)' }}>
              {activeCount} Active
            </span>
            {blockedCount > 0 && (
              <span className="px-3 py-1.5 rounded-full font-semibold"
                style={{ background:'rgba(239,68,68,0.12)', color:'#ef4444', border:'1px solid rgba(239,68,68,0.25)' }}>
                {blockedCount} Blocked
              </span>
            )}
          </div>
        </div>

        {/* Search & Filter */}
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color:'#475569' }}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
              </svg>
            </span>
            <input type="text" placeholder="Search by name or Employee ID…"
              value={search} onChange={e => setSearch(e.target.value)}
              className="cda-input has-icon text-sm" />
          </div>

          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
            className="cda-input text-sm" style={{ width:150, appearance:'none' }}>
            <option value=""        style={{ background:'#1a2540' }}>All Statuses</option>
            <option value="Active"  style={{ background:'#1a2540' }}>Active</option>
            <option value="Blocked" style={{ background:'#1a2540' }}>Blocked</option>
            <option value="Inactive"style={{ background:'#1a2540' }}>Inactive</option>
          </select>

          {(search || statusFilter) && (
            <button onClick={() => { setSearch(''); setStatusFilter(''); }}
              className="px-4 py-2 rounded-xl text-xs font-semibold transition-colors"
              style={{ background:'rgba(239,68,68,0.1)', color:'#ef4444', border:'1px solid rgba(239,68,68,0.2)' }}
              onMouseEnter={e => e.currentTarget.style.background='rgba(239,68,68,0.2)'}
              onMouseLeave={e => e.currentTarget.style.background='rgba(239,68,68,0.1)'}>
              Clear
            </button>
          )}
        </div>

        {/* Table */}
        <div className="rounded-2xl overflow-hidden backdrop-blur-md"
          style={{ border:'1px solid rgba(255,255,255,0.08)', background:'rgba(255,255,255,0.04)' }}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
                  {['Name','Employee ID','Department','BPS Grade','Status','Edit','Block'].map(h => (
                    <th key={h} className="text-left px-5 py-4 text-xs font-semibold uppercase tracking-wider"
                      style={{ color:'#475569' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading
                  ? [1,2,3,4,5].map(i => <SkeletonRow key={i}/>)
                  : employees.length === 0
                  ? (
                    <tr>
                      <td colSpan={7} className="text-center py-16">
                        <div className="flex flex-col items-center gap-3">
                          <svg className="w-12 h-12" style={{ color:'#1e3170' }} fill="none" stroke="currentColor" strokeWidth={1.2} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"/>
                          </svg>
                          <p className="font-semibold text-white">No employees found</p>
                          <p className="text-xs" style={{ color:'#475569' }}>
                            {search || statusFilter ? 'Try adjusting your search or filters.' : 'No registered employees yet.'}
                          </p>
                        </div>
                      </td>
                    </tr>
                  )
                  : employees.map((user, idx) => (
                    <tr key={user._id}
                      style={{
                        borderBottom: idx < employees.length-1 ? '1px solid rgba(255,255,255,0.04)' : 'none',
                        background: idx%2===0 ? 'transparent' : 'rgba(255,255,255,0.01)',
                        opacity: user.accountStatus === 'Blocked' ? 0.65 : 1,
                      }}>

                      {/* Name */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                            style={{ background:'var(--color-brand-700)', color:'var(--color-brand-300)' }}>
                            {user.fullName?.charAt(0)||'?'}
                          </div>
                          <div>
                            <p className="font-semibold text-white leading-tight">{user.fullName}</p>
                            <p className="text-xs" style={{ color:'#475569' }}>{user.email}</p>
                          </div>
                        </div>
                      </td>

                      {/* Employee ID */}
                      <td className="px-5 py-4 font-mono text-xs" style={{ color:'#94a3b8' }}>
                        {user.employeeId}
                      </td>

                      <td className="px-5 py-4">
                        <span className="text-xs font-semibold px-2.5 py-1 rounded-lg"
                          style={{ background:'rgba(58,110,232,0.12)', color:'var(--color-brand-300)', border:'1px solid rgba(58,110,232,0.2)' }}>
                          {user.department}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <span className="text-xs font-semibold px-2 py-1 rounded-lg"
                          style={{ background:'rgba(255,255,255,0.07)', color:'#94a3b8' }}>
                          BPS-{user.bpsGrade}
                        </span>
                      </td>

                      <td className="px-5 py-4"><Badge status={user.accountStatus}/></td>

                      <td className="px-5 py-4">
                        <button onClick={() => setEditTarget(user)}
                           className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
                           style={{ background:'rgba(58,110,232,0.1)', color:'var(--color-brand-300)', border:'1px solid rgba(58,110,232,0.22)' }}
                           onMouseEnter={e => e.currentTarget.style.background='rgba(58,110,232,0.22)'}
                           onMouseLeave={e => e.currentTarget.style.background='rgba(58,110,232,0.1)'}>
                           ✏ Edit
                        </button>
                      </td>

                      <td className="px-5 py-4">
                        {user.accountStatus === 'Blocked' ? (
                          <button onClick={() => toggleStatus(user)} disabled={actionId===user._id}
                            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
                            style={{ background:'rgba(34,197,94,0.12)', color:'#22c55e', border:'1px solid rgba(34,197,94,0.25)' }}
                            onMouseEnter={e => e.currentTarget.style.background='rgba(34,197,94,0.22)'}
                            onMouseLeave={e => e.currentTarget.style.background='rgba(34,197,94,0.12)'}>
                            {actionId===user._id ? <span className="spinner" style={{ width:12,height:12 }}/> : '↩'} Unblock
                          </button>
                        ) : (
                          <button onClick={() => toggleStatus(user)} disabled={actionId===user._id}
                            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
                            style={{ background:'rgba(239,68,68,0.1)', color:'#ef4444', border:'1px solid rgba(239,68,68,0.22)' }}
                            onMouseEnter={e => e.currentTarget.style.background='rgba(239,68,68,0.2)'}
                            onMouseLeave={e => e.currentTarget.style.background='rgba(239,68,68,0.1)'}>
                            {actionId===user._id ? <span className="spinner" style={{ width:12,height:12 }}/> : '⊘'} Block
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                }
              </tbody>
            </table>
          </div>

          {/* Footer count */}
          {!loading && employees.length > 0 && (
            <div className="px-5 py-3 text-xs" style={{ borderTop:'1px solid rgba(255,255,255,0.05)', color:'#475569' }}>
              Showing {employees.length} employee{employees.length !== 1 ? 's' : ''}
              {(search || statusFilter) && ' matching filters'}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
