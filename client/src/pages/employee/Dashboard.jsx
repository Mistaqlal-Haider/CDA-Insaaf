import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import useAuthStore from '../../store/authStore';
import { getComplaints } from '../../api/complaintApi';
import { useTheme } from '../../context/ThemeContext';

/* ── Helpers ──────────────────────────────────────────────────── */
const STATUS_MAP = {
  'Pending':      { bg:'rgba(245,158,11,0.13)',  color:'#f59e0b' },
  'Under Review': { bg:'rgba(58,110,232,0.13)',  color:'#5992ff' },
  'In-Progress':  { bg:'rgba(168,85,247,0.13)',  color:'#c084fc' },
  'Resolved':     { bg:'rgba(34,197,94,0.13)',   color:'#22c55e' },
  'Closed':       { bg:'rgba(100,116,139,0.18)', color:'#94a3b8' },
};

function StatusBadge({ status }) {
  const s = STATUS_MAP[status] || { bg:'rgba(255,255,255,0.08)', color:'#94a3b8' };
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full"
      style={{ background:s.bg, color:s.color }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background:s.color }}/>
      {status}
    </span>
  );
}

/* ── Stat Card ──────────────────────────────────────────────────── */
function StatCard({ label, value, icon, color, loading, onClick, isDarkMode }) {
  const C = {
    blue:   { bg:'rgba(58,110,232,0.12)',  border:'rgba(58,110,232,0.25)',  ic:'#5992ff', lightBg:'rgba(58,110,232,0.06)',  lightBorder:'rgba(58,110,232,0.18)'  },
    orange: { bg:'rgba(245,158,11,0.1)',   border:'rgba(245,158,11,0.25)', ic:'#f59e0b', lightBg:'rgba(245,158,11,0.07)', lightBorder:'rgba(245,158,11,0.18)'  },
    green:  { bg:'rgba(34,197,94,0.1)',    border:'rgba(34,197,94,0.25)',  ic:'#22c55e', lightBg:'rgba(34,197,94,0.07)',  lightBorder:'rgba(34,197,94,0.18)'   },
  }[color] || {};

  return (
    <div
      className={`rounded-2xl flex items-center gap-5 p-6 ${
        isDarkMode
          ? 'glass-card'
          : 'bg-white border border-slate-200/60 shadow-sm'
      } ${onClick ? 'cursor-pointer transition-all hover:brightness-[1.02] hover:shadow-md' : ''}`}
      style={isDarkMode
        ? { border: `1px solid ${C.border}`, background: C.bg }
        : { borderColor: C.lightBorder }
      }
      onClick={onClick}>
      <div className="p-3 rounded-xl" style={{ background: isDarkMode ? 'rgba(255,255,255,0.06)' : C.lightBg }}>
        <span style={{ color: C.ic }}>{icon}</span>
      </div>
      <div>
        <p className="text-xs font-medium uppercase tracking-wider mb-0.5" style={{ color: isDarkMode ? '#64748b' : '#64748b' }}>{label}</p>
        {loading
          ? <div className="h-7 w-12 rounded-lg animate-pulse" style={{ background: isDarkMode ? 'rgba(255,255,255,0.08)' : '#f1f5f9' }}/>
          : <p className={`text-3xl font-extrabold ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{value}</p>}
      </div>
    </div>
  );
}

const Svg = ({ d }) => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d={d}/>
  </svg>
);

/* ══════════════════════════════════════════════════════════════
   Employee Dashboard
══════════════════════════════════════════════════════════════ */
export default function EmployeeDashboard() {
  const { user }      = useAuthStore();
  const navigate      = useNavigate();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading]       = useState(true);

  const fetchComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getComplaints();
      setComplaints(res.data.data.complaints);
    } catch {
      toast.error('Failed to load your grievances');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchComplaints(); }, [fetchComplaints]);

  // Compute stats
  const total      = complaints.length;
  const inProgress = complaints.filter(c => ['Under Review','In-Progress','Pending'].includes(c.status)).length;
  const resolved   = complaints.filter(c => ['Resolved','Closed'].includes(c.status)).length;
  const recent     = complaints.slice(0, 3); // backend returns newest-first

  const { isDark } = useTheme();
  const firstName = user?.fullName?.split(' ')[0] || 'there';

  return (
    <DashboardLayout>
      <div className="space-y-8 fade-in-up">

        {/* Greeting */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">
              Welcome back, <span style={{ color:'var(--color-brand-400)' }}>{firstName}</span>
            </h1>
            <p className="text-sm mt-1" style={{ color:'#475569' }}>
              {user?.department} Department · BPS-{user?.bpsGrade}
            </p>
          </div>
          <button
            onClick={() => navigate('/employee/submit')}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all"
            style={{ background:'linear-gradient(135deg,var(--color-brand-600),var(--color-brand-500))', color:'#fff', boxShadow:'0 4px 16px rgba(58,110,232,0.3)' }}
            onMouseEnter={e => e.currentTarget.style.opacity='0.9'}
            onMouseLeave={e => e.currentTarget.style.opacity='1'}>
            <Svg d="M12 4v16m8-8H4"/>
            File New Grievance
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard label="Total Filed"  value={total}      color="blue"   loading={loading} isDarkMode={isDark}
            icon={<Svg d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>}
            onClick={() => navigate('/employee/complaints')} />
          <StatCard label="In Progress"  value={inProgress} color="orange" loading={loading} isDarkMode={isDark}
            icon={<Svg d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>} />
          <StatCard label="Resolved"     value={resolved}   color="green"  loading={loading} isDarkMode={isDark}
            icon={<Svg d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>}
            onClick={() => navigate('/employee/complaints')} />
        </div>

        {/* Recent Grievances */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-white">Recent Grievances</h2>
            <button onClick={() => navigate('/employee/complaints')}
              className="text-xs font-semibold transition-colors"
              style={{ color:'var(--color-brand-400)' }}
              onMouseEnter={e => e.currentTarget.style.color='#fff'}
              onMouseLeave={e => e.currentTarget.style.color='var(--color-brand-400)'}>
              View all →
            </button>
          </div>

          <div className="rounded-2xl overflow-hidden backdrop-blur-md"
            style={{ border:'1px solid rgba(255,255,255,0.08)', background:'rgba(255,255,255,0.04)' }}>

            {loading ? (
              <div className="p-6 space-y-3">
                {[1,2,3].map(i => (
                  <div key={i} className="h-14 rounded-xl animate-pulse" style={{ background:'rgba(255,255,255,0.05)' }}/>
                ))}
              </div>
            ) : recent.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-14 gap-3">
                <Svg d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                <p className="font-semibold text-white">No grievances yet</p>
                <p className="text-xs" style={{ color:'#475569' }}>Click "File New Grievance" to submit your first one.</p>
                <button onClick={() => navigate('/employee/submit')}
                  className="mt-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all"
                  style={{ background:'rgba(58,110,232,0.2)', color:'var(--color-brand-400)', border:'1px solid rgba(58,110,232,0.3)' }}>
                  Submit a Grievance
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr style={{ borderBottom:'1px solid rgba(255,255,255,0.06)' }}>
                      {['Ticket #','Subject','Status','Filed On'].map(h => (
                        <th key={h} className="text-left px-5 py-3.5 text-xs font-semibold uppercase tracking-wider"
                          style={{ color:'#475569' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {recent.map((c) => (
                      <tr key={c._id}
                        className="cursor-pointer transition-colors border-b border-slate-100/90 dark:border-transparent last:border-0"
                        onClick={() => navigate(`/complaints/${c._id}`)}
                        onMouseEnter={e => e.currentTarget.style.background='rgba(255,255,255,0.04)'}
                        onMouseLeave={e => e.currentTarget.style.background='transparent'}>

                        <td className="px-5 py-3.5 font-mono text-xs font-semibold" style={{ color:'var(--color-brand-400)' }}>
                          #{c.ticketNumber || c._id.slice(-6).toUpperCase()}
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="font-medium text-white truncate max-w-[220px]">{c.title}</p>
                          <p className="text-xs mt-0.5" style={{ color:'#475569' }}>{c.category}</p>
                        </td>
                        <td className="px-5 py-3.5"><StatusBadge status={c.status}/></td>
                        <td className="px-5 py-3.5 text-xs" style={{ color:'#64748b' }}>
                          {new Date(c.createdAt).toLocaleDateString('en-PK', { day:'numeric', month:'short', year:'numeric' })}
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
