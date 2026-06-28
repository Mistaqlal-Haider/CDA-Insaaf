import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { getPendingRegistrations, getAllUsers, approveRegistration, disapproveRegistration, getAllComplaints } from '../../api/adminApi';

/* ── Stat Card ──────────────────────────────────────────────── */
function StatCard({ label, value, icon, color, loading, note, onClick }) {
  const C = {
    blue:   { bg:'rgba(58,110,232,0.12)',  border:'rgba(58,110,232,0.25)',  ic:'#5992ff' },
    green:  { bg:'rgba(34,197,94,0.1)',    border:'rgba(34,197,94,0.25)',   ic:'#22c55e' },
    orange: { bg:'rgba(245,158,11,0.1)',   border:'rgba(245,158,11,0.25)', ic:'#f59e0b' },
    red:    { bg:'rgba(239,68,68,0.1)',    border:'rgba(239,68,68,0.25)',   ic:'#ef4444' },
  }[color] || {};
  return (
    <div className={`glass-card rounded-2xl p-5 flex items-start gap-4 ${onClick ? 'cursor-pointer hover:brightness-110 transition-all' : ''}`}
      style={{ border:`1px solid ${C.border}`, background:C.bg }}
      onClick={onClick}>
      <div className="p-2.5 rounded-xl shrink-0" style={{ background:'rgba(255,255,255,0.06)' }}>
        <span style={{ color:C.ic }}>{icon}</span>
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wider mb-1" style={{ color:'#64748b' }}>{label}</p>
        {loading
          ? <div className="h-7 w-16 rounded-lg animate-pulse" style={{ background:'rgba(255,255,255,0.08)' }}/>
          : <p className="text-3xl font-extrabold text-white leading-none">{value ?? '—'}</p>}
        {note && <p className="text-xs mt-1.5" style={{ color:'#475569' }}>{note}</p>}
      </div>
    </div>
  );
}

/* ── Badge ──────────────────────────────────────────────────── */
function Badge({ status }) {
  const m = {
    'Active':          { bg:'rgba(34,197,94,0.15)',   color:'#22c55e' },
    'Pending Approval':{ bg:'rgba(245,158,11,0.15)',  color:'#f59e0b' },
    'Blocked':         { bg:'rgba(239,68,68,0.15)',   color:'#ef4444' },
    'Inactive':        { bg:'rgba(100,116,139,0.2)',  color:'#94a3b8' },
    'Disapproved':     { bg:'rgba(239,68,68,0.12)',   color:'#fca5a5' },
  }[status] || { bg:'rgba(255,255,255,0.08)', color:'#94a3b8' };
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full"
      style={{ background:m.bg, color:m.color }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background:m.color }}/>
      {status}
    </span>
  );
}

const Svg = ({ d }) => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d={d}/>
  </svg>
);
const icons = {
  users:    <Svg d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/>,
  deptHead: <Svg d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z"/>,
  clock:    <Svg d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>,
  doc:      <Svg d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>,
};
const ROLES = ['Employee', 'Department Admin', 'Super Admin'];

export default function SuperAdminDashboard() {
  const navigate = useNavigate();
  const [statsLoading, setStatsLoading] = useState(true);
  const [stats, setStats]   = useState({ employees:0, deptAdmins:0, pending:0, openComplaints:0 });
  const [pending, setPending]           = useState([]);
  const [pendingLoading, setPendingLoading] = useState(true);
  const [selectedRoles, setSelectedRoles]   = useState({});
  const [actionId, setActionId]             = useState(null);

  const fetchStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const [pRes, uRes, cRes] = await Promise.allSettled([
        getPendingRegistrations(),
        getAllUsers(),
        getAllComplaints({ status: 'Pending' }),
      ]);
      const p = pRes.status === 'fulfilled' ? pRes.value.data.data.users : [];
      const u = uRes.status === 'fulfilled' ? uRes.value.data.data.users  : [];
      const c = cRes.status === 'fulfilled' ? cRes.value.data.count        : 0;
      setStats({
        employees:     u.filter(x => x.role === 'Employee').length,
        deptAdmins:    u.filter(x => x.role === 'Department Admin' && x.accountStatus === 'Active').length,
        pending:       p.length,
        openComplaints: c,
      });
      setPending(p);
    } finally { setStatsLoading(false); setPendingLoading(false); }
  }, []);

  useEffect(() => { fetchStats(); }, [fetchStats]);

  const handleApprove = async (userId) => {
    const role = selectedRoles[userId] || 'Department Admin';
    setActionId(userId);
    try {
      await approveRegistration(userId, role);
      toast.success(`Approved as ${role}`);
      setPending(p => p.filter(u => u._id !== userId));
      setStats(s => ({ ...s, pending: s.pending - 1, deptAdmins: role === 'Department Admin' ? s.deptAdmins + 1 : s.deptAdmins }));
    } catch (e) { toast.error(e?.response?.data?.message || 'Approval failed'); }
    finally { setActionId(null); }
  };

  const handleDisapprove = async (userId) => {
    setActionId(userId);
    try {
      await disapproveRegistration(userId);
      toast.success('Registration rejected');
      setPending(p => p.filter(u => u._id !== userId));
      setStats(s => ({ ...s, pending: s.pending - 1 }));
    } catch (e) { toast.error(e?.response?.data?.message || 'Action failed'); }
    finally { setActionId(null); }
  };

  return (
    <DashboardLayout pendingCount={stats.pending}>
      <div className="space-y-8 fade-in-up">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard Overview</h1>
          <p className="text-sm mt-1" style={{ color:'#475569' }}>Real-time snapshot of CDA-Insaaf portal activity.</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard label="Total Employees"       value={stats.employees}      color="blue"   icon={icons.users}    loading={statsLoading} note="Active accounts" onClick={() => navigate('/superadmin/employees')} />
          <StatCard label="Active Dept. Heads"    value={stats.deptAdmins}     color="green"  icon={icons.deptHead} loading={statsLoading} note="Approved admins" onClick={() => navigate('/superadmin/dept-heads')} />
          <StatCard label="Pending Registrations" value={stats.pending}        color="orange" icon={icons.clock}    loading={statsLoading} note="Awaiting review" />
          <StatCard label="Open Grievances"       value={stats.openComplaints} color="red"    icon={icons.doc}      loading={statsLoading} note="Status: Pending" onClick={() => navigate('/superadmin/complaints')} />
        </div>

        {/* Pending Registrations Table */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                Pending Registrations
                {stats.pending > 0 && (
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ background:'#ef4444', color:'#fff' }}>
                    {stats.pending}
                  </span>
                )}
              </h2>
              <p className="text-xs mt-0.5" style={{ color:'#475569' }}>Approve or reject new registration requests</p>
            </div>
            <button onClick={fetchStats} className="p-2 rounded-lg transition-colors" style={{ color:'#64748b' }}
              onMouseEnter={e => e.currentTarget.style.background='rgba(255,255,255,0.06)'}
              onMouseLeave={e => e.currentTarget.style.background='transparent'} title="Refresh">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
              </svg>
            </button>
          </div>

          <div className="glass-card rounded-2xl overflow-hidden" style={{ border:'1px solid rgba(255,255,255,0.08)' }}>
            {pendingLoading ? (
              <div className="p-8 space-y-3">
                {[1,2,3].map(i => <div key={i} className="h-14 rounded-xl animate-pulse" style={{ background:'rgba(255,255,255,0.05)' }}/>)}
              </div>
            ) : pending.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 gap-3">
                <svg className="w-12 h-12" style={{ color:'#1e3170' }} fill="none" stroke="currentColor" strokeWidth={1.2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
                <p className="font-semibold text-white">All clear!</p>
                <p className="text-sm" style={{ color:'#475569' }}>No pending registrations at this time.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr style={{ borderBottom:'1px solid rgba(255,255,255,0.06)' }}>
                      {['Employee','ID','Department','BPS','Status','Assign Role','Actions'].map(h => (
                        <th key={h} className="text-left px-5 py-3.5 text-xs font-semibold uppercase tracking-wider" style={{ color:'#475569' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {pending.map((user, idx) => (
                      <tr key={user._id} style={{
                        borderBottom: idx < pending.length-1 ? '1px solid rgba(255,255,255,0.04)' : 'none',
                        background: idx%2===0 ? 'transparent' : 'rgba(255,255,255,0.01)',
                      }}>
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
                        <td className="px-5 py-4 font-mono text-xs" style={{ color:'#94a3b8' }}>{user.employeeId}</td>
                        <td className="px-5 py-4" style={{ color:'#94a3b8' }}>{user.department}</td>
                        <td className="px-5 py-4">
                          <span className="text-xs font-semibold px-2 py-1 rounded-lg" style={{ background:'rgba(255,255,255,0.07)', color:'#94a3b8' }}>
                            BPS-{user.bpsGrade}
                          </span>
                        </td>
                        <td className="px-5 py-4"><Badge status={user.accountStatus}/></td>
                        <td className="px-5 py-4">
                          <select value={selectedRoles[user._id]||'Department Admin'}
                            onChange={e => setSelectedRoles(r => ({ ...r, [user._id]:e.target.value }))}
                            disabled={actionId===user._id}
                            className="text-xs rounded-lg px-2.5 py-1.5 outline-none"
                            style={{ background:'rgba(255,255,255,0.06)', border:'1px solid rgba(255,255,255,0.12)', color:'#e2e8f0' }}>
                            {ROLES.map(r => <option key={r} value={r} style={{ background:'#1a2540' }}>{r}</option>)}
                          </select>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <button onClick={() => handleApprove(user._id)} disabled={actionId===user._id}
                              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
                              style={{ background:'rgba(34,197,94,0.15)', color:'#22c55e', border:'1px solid rgba(34,197,94,0.3)' }}
                              onMouseEnter={e => e.currentTarget.style.background='rgba(34,197,94,0.25)'}
                              onMouseLeave={e => e.currentTarget.style.background='rgba(34,197,94,0.15)'}>
                              {actionId===user._id ? <span className="spinner" style={{ width:12,height:12 }}/> : '✓'} Approve
                            </button>
                            <button onClick={() => handleDisapprove(user._id)} disabled={actionId===user._id}
                              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
                              style={{ background:'rgba(239,68,68,0.12)', color:'#ef4444', border:'1px solid rgba(239,68,68,0.25)' }}
                              onMouseEnter={e => e.currentTarget.style.background='rgba(239,68,68,0.22)'}
                              onMouseLeave={e => e.currentTarget.style.background='rgba(239,68,68,0.12)'}>
                              ✕ Reject
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
