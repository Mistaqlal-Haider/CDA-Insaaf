import { useState, useEffect, useCallback, useRef } from 'react';
import { toast } from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { getDepartmentHeads, updateUserStatus, changeDepartment } from '../../api/adminApi';
import useBodyLock from '../../hooks/useBodyLock';

const DEPARTMENTS = ['HR','Finance','IT','Engineering','Administration','Legal','Procurement'];

/* ── Status badge ──────────────────────────────────────────────── */
function Badge({ status }) {
  const map = {
    Active:   { bg:'rgba(34,197,94,0.13)',   color:'#22c55e',  dot:'#22c55e'  },
    Blocked:  { bg:'rgba(239,68,68,0.13)',   color:'#ef4444',  dot:'#ef4444'  },
    Inactive: { bg:'rgba(100,116,139,0.18)', color:'#94a3b8',  dot:'#94a3b8'  },
  };
  const s = map[status] || map.Inactive;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full"
      style={{ background: s.bg, color: s.color }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: s.dot }} />
      {status}
    </span>
  );
}

/* ── Change Department Modal ─────────────────────────────────────── */
function ChangeDeptModal({ user, onClose, onSaved }) {
  const [dept, setDept] = useState(user.department);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (dept === user.department) { onClose(); return; }
    setSaving(true);
    try {
      await changeDepartment(user._id, dept);
      toast.success(`${user.fullName} moved to ${dept}`);
      onSaved(user._id, dept);
      onClose();
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Failed to change department');
    } finally { setSaving(false); }
  };

  useBodyLock();

  return (
    <div className="fixed inset-0 flex items-center justify-center p-4" style={{ zIndex: 200 }}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/90 backdrop-blur-xl" onClick={onClose} />

      <div className="relative glass-card rounded-2xl p-6 w-full max-w-sm shadow-2xl fade-in-up"
        style={{ border:'1px solid rgba(255,255,255,0.12)', background:'var(--color-surface-800)' }}>
        <h3 className="text-lg font-bold text-white mb-1">Change Department</h3>
        <p className="text-xs mb-5" style={{ color:'#64748b' }}>
          Reassigning <span className="text-white font-semibold">{user.fullName}</span> from{' '}
          <span style={{ color:'var(--color-brand-400)' }}>{user.department}</span>
        </p>

        <label className="block text-xs font-medium mb-2" style={{ color:'#94a3b8' }}>New Department</label>
        <select value={dept} onChange={e => setDept(e.target.value)}
          className="cda-input mb-6" style={{ appearance:'none' }}>
          {DEPARTMENTS.map(d => (
            <option key={d} value={d} style={{ background:'#1a2540' }}>{d}</option>
          ))}
        </select>

        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 py-2.5 rounded-xl text-sm font-semibold transition-colors"
            style={{ background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.1)', color:'#94a3b8' }}
            onMouseEnter={e => e.currentTarget.style.background='rgba(255,255,255,0.1)'}
            onMouseLeave={e => e.currentTarget.style.background='rgba(255,255,255,0.06)'}>
            Cancel
          </button>
          <button onClick={save} disabled={saving}
            className="flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all flex items-center justify-center gap-2"
            style={{ background:'linear-gradient(135deg,var(--color-brand-600),var(--color-brand-500))', color:'#fff', boxShadow:'0 4px 16px rgba(58,110,232,0.3)' }}>
            {saving ? <><span className="spinner" style={{ width:14,height:14 }} />Saving…</> : 'Save Change'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Skeleton row ─────────────────────────────────────────────── */
function SkeletonRow() {
  return (
    <tr>
      {[140,180,120,100,100,160].map((w,i) => (
        <td key={i} className="px-5 py-4">
          <div className="h-4 rounded-lg animate-pulse" style={{ width:w, background:'rgba(255,255,255,0.06)' }}/>
        </td>
      ))}
    </tr>
  );
}

/* ══════════════════════════════════════════════════════════════
   ManageDeptHeads Page
══════════════════════════════════════════════════════════════ */
export default function ManageDeptHeads() {
  const [heads, setHeads]         = useState([]);
  const [loading, setLoading]     = useState(true);
  const [search, setSearch]       = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [actionId, setActionId]   = useState(null);
  const [changingDept, setChangingDept] = useState(null); // user object for modal
  const searchRef                 = useRef(null);

  /* ── Fetch ─────────────────────────────────────────────────── */
  const fetchHeads = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search)      params.search     = search;
      if (deptFilter)  params.department = deptFilter;
      if (statusFilter)params.status     = statusFilter;
      const res = await getDepartmentHeads(params);
      setHeads(res.data.data.users);
    } catch (e) {
      toast.error('Failed to load department heads');
    } finally { setLoading(false); }
  }, [search, deptFilter, statusFilter]);

  useEffect(() => {
    const t = setTimeout(fetchHeads, 300);   // debounce search
    return () => clearTimeout(t);
  }, [fetchHeads]);

  /* ── Revoke access ─────────────────────────────────────────── */
  const revokeAccess = async (user) => {
    if (!window.confirm(`Revoke access for ${user.fullName}? They will be signed out immediately.`)) return;
    setActionId(user._id);
    try {
      await updateUserStatus(user._id, 'Blocked');
      toast.success(`Access revoked for ${user.fullName}`);
      setHeads(h => h.map(u => u._id === user._id ? { ...u, accountStatus:'Blocked' } : u));
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Action failed');
    } finally { setActionId(null); }
  };

  /* ── Restore access ─────────────────────────────────────────── */
  const restoreAccess = async (user) => {
    setActionId(user._id);
    try {
      await updateUserStatus(user._id, 'Active');
      toast.success(`Access restored for ${user.fullName}`);
      setHeads(h => h.map(u => u._id === user._id ? { ...u, accountStatus:'Active' } : u));
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Action failed');
    } finally { setActionId(null); }
  };

  /* ── On dept changed in modal ─────────────────────────────── */
  const handleDeptSaved = (userId, newDept) => {
    setHeads(h => h.map(u => u._id === userId ? { ...u, department: newDept } : u));
  };

  const activeCount  = heads.filter(h => h.accountStatus === 'Active').length;
  const blockedCount = heads.filter(h => h.accountStatus === 'Blocked').length;

  return (
    <DashboardLayout>
      <div className="space-y-6 fade-in-up">

        {/* ── Header ──────────────────────────────────────────── */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Department Heads</h1>
            <p className="text-sm mt-1" style={{ color:'#475569' }}>
              Manage all approved Department Admins — revoke access, reassign departments.
            </p>
          </div>
          {/* Mini stats */}
          <div className="flex items-center gap-3 text-xs">
            <span className="px-3 py-1.5 rounded-full font-semibold" style={{ background:'rgba(34,197,94,0.12)', color:'#22c55e', border:'1px solid rgba(34,197,94,0.25)' }}>
              {activeCount} Active
            </span>
            {blockedCount > 0 && (
              <span className="px-3 py-1.5 rounded-full font-semibold" style={{ background:'rgba(239,68,68,0.12)', color:'#ef4444', border:'1px solid rgba(239,68,68,0.25)' }}>
                {blockedCount} Blocked
              </span>
            )}
          </div>
        </div>

        {/* ── Search & Filter bar ──────────────────────────────── */}
        <div className="flex flex-wrap gap-3">
          {/* Search */}
          <div className="relative flex-1 min-w-[220px]">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color:'#475569' }}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
              </svg>
            </span>
            <input ref={searchRef} type="text" placeholder="Search by name, email or ID…"
              value={search} onChange={e => setSearch(e.target.value)}
              className="cda-input has-icon text-sm" />
          </div>

          {/* Department filter */}
          <select value={deptFilter} onChange={e => setDeptFilter(e.target.value)}
            className="cda-input text-sm" style={{ width:180, appearance:'none' }}>
            <option value="" style={{ background:'#1a2540' }}>All Departments</option>
            {DEPARTMENTS.map(d => <option key={d} value={d} style={{ background:'#1a2540' }}>{d}</option>)}
          </select>

          {/* Status filter */}
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
            className="cda-input text-sm" style={{ width:150, appearance:'none' }}>
            <option value=""       style={{ background:'#1a2540' }}>All Statuses</option>
            <option value="Active" style={{ background:'#1a2540' }}>Active</option>
            <option value="Blocked"style={{ background:'#1a2540' }}>Blocked</option>
            <option value="Inactive"style={{ background:'#1a2540' }}>Inactive</option>
          </select>

          {/* Clear filters */}
          {(search || deptFilter || statusFilter) && (
            <button onClick={() => { setSearch(''); setDeptFilter(''); setStatusFilter(''); }}
              className="px-4 py-2 rounded-xl text-xs font-semibold transition-colors"
              style={{ background:'rgba(239,68,68,0.1)', color:'#ef4444', border:'1px solid rgba(239,68,68,0.2)' }}
              onMouseEnter={e => e.currentTarget.style.background='rgba(239,68,68,0.2)'}
              onMouseLeave={e => e.currentTarget.style.background='rgba(239,68,68,0.1)'}>
              Clear Filters
            </button>
          )}
        </div>

        {/* ── Table ───────────────────────────────────────────── */}
        <div className="rounded-2xl overflow-hidden backdrop-blur-md bg-white/10" style={{ border:'1px solid rgba(255,255,255,0.08)' }}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
                  {['Name', 'Employee ID', 'Email', 'Department', 'Status', 'Actions'].map(h => (
                    <th key={h} className="text-left px-5 py-4 text-xs font-semibold uppercase tracking-wider"
                      style={{ color:'#475569' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading
                  ? [1,2,3,4].map(i => <SkeletonRow key={i} />)
                  : heads.length === 0
                  ? (
                    <tr>
                      <td colSpan={6} className="text-center py-16">
                        <div className="flex flex-col items-center gap-3">
                          <svg className="w-12 h-12" style={{ color:'#1e3170' }} fill="none" stroke="currentColor" strokeWidth={1.2} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/>
                          </svg>
                          <p className="font-semibold text-white">No department heads found</p>
                          <p className="text-xs" style={{ color:'#475569' }}>
                            {search || deptFilter || statusFilter ? 'Try adjusting your search or filters.' : 'Approve registrations to add department heads.'}
                          </p>
                        </div>
                      </td>
                    </tr>
                  )
                  : heads.map((user, idx) => (
                    <tr key={user._id}
                      style={{
                        borderBottom: idx < heads.length-1 ? '1px solid rgba(255,255,255,0.04)' : 'none',
                        background: idx % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)',
                        opacity: user.accountStatus === 'Blocked' ? 0.65 : 1,
                      }}>
                      {/* Name */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                            style={{ background:'var(--color-brand-700)', color:'var(--color-brand-300)' }}>
                            {user.fullName?.charAt(0) || '?'}
                          </div>
                          <div>
                            <p className="font-semibold text-white leading-tight">{user.fullName}</p>
                            <p className="text-xs" style={{ color:'#475569' }}>BPS-{user.bpsGrade}</p>
                          </div>
                        </div>
                      </td>

                      {/* Employee ID */}
                      <td className="px-5 py-4 font-mono text-xs" style={{ color:'#94a3b8' }}>
                        {user.employeeId}
                      </td>

                      {/* Email */}
                      <td className="px-5 py-4 text-xs" style={{ color:'#94a3b8' }}>
                        {user.email}
                      </td>

                      {/* Department chip */}
                      <td className="px-5 py-4">
                        <span className="text-xs font-semibold px-2.5 py-1 rounded-lg"
                          style={{ background:'rgba(58,110,232,0.12)', color:'var(--color-brand-300)', border:'1px solid rgba(58,110,232,0.2)' }}>
                          {user.department}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="px-5 py-4"><Badge status={user.accountStatus} /></td>

                      {/* Actions */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          {/* Change department */}
                          <button onClick={() => setChangingDept(user)}
                            disabled={actionId === user._id}
                            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
                            style={{ background:'rgba(58,110,232,0.12)', color:'var(--color-brand-400)', border:'1px solid rgba(58,110,232,0.25)' }}
                            onMouseEnter={e => e.currentTarget.style.background='rgba(58,110,232,0.22)'}
                            onMouseLeave={e => e.currentTarget.style.background='rgba(58,110,232,0.12)'}
                            title="Change department">
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"/>
                            </svg>
                            Transfer
                          </button>

                          {/* Revoke / Restore */}
                          {user.accountStatus === 'Blocked' ? (
                            <button onClick={() => restoreAccess(user)}
                              disabled={actionId === user._id}
                              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
                              style={{ background:'rgba(34,197,94,0.12)', color:'#22c55e', border:'1px solid rgba(34,197,94,0.25)' }}
                              onMouseEnter={e => e.currentTarget.style.background='rgba(34,197,94,0.22)'}
                              onMouseLeave={e => e.currentTarget.style.background='rgba(34,197,94,0.12)'}>
                              {actionId === user._id ? <span className="spinner" style={{ width:12,height:12 }}/> : '↩'}
                              Restore
                            </button>
                          ) : (
                            <button onClick={() => revokeAccess(user)}
                              disabled={actionId === user._id}
                              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
                              style={{ background:'rgba(239,68,68,0.1)', color:'#ef4444', border:'1px solid rgba(239,68,68,0.22)' }}
                              onMouseEnter={e => e.currentTarget.style.background='rgba(239,68,68,0.2)'}
                              onMouseLeave={e => e.currentTarget.style.background='rgba(239,68,68,0.1)'}>
                              {actionId === user._id ? <span className="spinner" style={{ width:12,height:12 }}/> : '⊘'}
                              Revoke
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                }
              </tbody>
            </table>
          </div>

          {/* Table footer */}
          {!loading && heads.length > 0 && (
            <div className="px-5 py-3 text-xs" style={{ borderTop:'1px solid rgba(255,255,255,0.05)', color:'#475569' }}>
              Showing {heads.length} department head{heads.length !== 1 ? 's' : ''}
              {(search || deptFilter || statusFilter) && ' matching filters'}
            </div>
          )}
        </div>
      </div>

      {/* ── Change Department Modal ────────────────────────────── */}
      {changingDept && (
        <ChangeDeptModal
          user={changingDept}
          onClose={() => setChangingDept(null)}
          onSaved={handleDeptSaved}
        />
      )}
    </DashboardLayout>
  );
}
