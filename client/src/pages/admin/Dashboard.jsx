import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import useAuthStore from '../../store/authStore';
import { getAllComplaints } from '../../api/adminApi';
import { updateStatus, addComment } from '../../api/complaintApi';
import useBodyLock from '../../hooks/useBodyLock';
import { ProcessModal } from './DeptQueue';
import useDepartments from '../../hooks/useDepartments';

/* ── Constants ────────────────────────────────────────────────── */
const STATUS_STYLES = {
  'Pending':      { bg:'rgba(245,158,11,0.13)',  color:'#f59e0b' },
  'Under Review': { bg:'rgba(58,110,232,0.13)',  color:'#5992ff' },
  'In-Progress':  { bg:'rgba(168,85,247,0.13)',  color:'#c084fc' },
  'Resolved':     { bg:'rgba(34,197,94,0.13)',   color:'#22c55e' },
  'Closed':       { bg:'rgba(100,116,139,0.18)', color:'#94a3b8' },
};

const VALID_STATUSES = ['Pending','Under Review','In-Progress','Resolved','Closed'];

// Priority derived from idle time (hours since lastActionAt)
const getPriority = (c) => {
  const hrs = (Date.now() - new Date(c.lastActionAt || c.createdAt)) / 3600000;
  if (c.status === 'Resolved' || c.status === 'Closed') return { label:'Done',   color:'#22c55e', bg:'rgba(34,197,94,0.1)'   };
  if (hrs > 72) return { label:'High',   color:'#ef4444', bg:'rgba(239,68,68,0.12)'   };
  if (hrs > 24) return { label:'Medium', color:'#f59e0b', bg:'rgba(245,158,11,0.12)'  };
  return          { label:'Normal', color:'#5992ff', bg:'rgba(58,110,232,0.1)'   };
};

const fmtDate = (d) => new Date(d).toLocaleDateString('en-PK',{ day:'numeric', month:'short', year:'numeric' });
const fmtTime = (d) => new Date(d).toLocaleTimeString('en-PK',{ hour:'2-digit', minute:'2-digit' });

/* ── Sub-components ────────────────────────────────────────────── */
function StatusBadge({ status }) {
  const s = STATUS_STYLES[status] || {};
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full"
      style={{ background:s.bg, color:s.color }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background:s.color }}/>
      {status}
    </span>
  );
}

function PriorityChip({ complaint }) {
  const p = getPriority(complaint);
  return (
    <span className="text-xs font-bold px-2 py-0.5 rounded-md"
      style={{ background:p.bg, color:p.color }}>{p.label}</span>
  );
}

function StatCard({ label, value, loading, color, icon }) {
  const C = {
    orange:{ bg:'rgba(245,158,11,0.1)',  border:'rgba(245,158,11,0.25)',  ic:'#f59e0b' },
    purple:{ bg:'rgba(168,85,247,0.1)',  border:'rgba(168,85,247,0.25)',  ic:'#c084fc' },
    green: { bg:'rgba(34,197,94,0.1)',   border:'rgba(34,197,94,0.25)',   ic:'#22c55e' },
  }[color] || {};
  return (
    <div className="glass-card rounded-2xl p-5 flex items-center gap-4"
      style={{ border:`1px solid ${C.border}`, background:C.bg }}>
      <div className="p-3 rounded-xl shrink-0" style={{ background:'rgba(255,255,255,0.06)' }}>
        <span style={{ color:C.ic }}>{icon}</span>
      </div>
      <div>
        <p className="text-xs font-medium uppercase tracking-wider mb-0.5" style={{ color:'#64748b' }}>{label}</p>
        {loading
          ? <div className="h-7 w-12 rounded-lg animate-pulse" style={{ background:'rgba(255,255,255,0.08)' }}/>
          : <p className="text-3xl font-extrabold text-white">{value}</p>}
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
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   Department Admin Dashboard
══════════════════════════════════════════════════════════════ */
export default function AdminDashboard() {
  const { user }        = useAuthStore();
  const navigate        = useNavigate();
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading]       = useState(true);
  const [search, setSearch]         = useState('');
  const [statusFilter, setStatusF]  = useState('');
  const [selected, setSelected]     = useState(null);
  
  const { departments, loading: deptsLoading } = useDepartments();

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAllComplaints();
      setComplaints(res.data.data.complaints);
    } catch { toast.error('Failed to load queue'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  /* ── Stats ────────────────────────────────────────────────── */
  const pending    = complaints.filter(c => c.status === 'Pending').length;
  const active     = complaints.filter(c => ['Under Review','In-Progress'].includes(c.status)).length;
  const resolved   = complaints.filter(c => ['Resolved','Closed'].includes(c.status)).length;

  /* ── Filtered list ─────────────────────────────────────────── */
  const filtered = complaints.filter(c => {
    const q = search.trim().toLowerCase();
    const matchSearch = !q
      || c.ticketNumber?.toLowerCase().includes(q)
      || c.title?.toLowerCase().includes(q);
    const matchStatus = !statusFilter || c.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const SkeletonRow = () => (
    <tr>{[100,200,80,90,80].map((w,i)=>(
      <td key={i} className="px-5 py-4">
        <div className="h-4 rounded-lg animate-pulse" style={{ width:w, background:'rgba(255,255,255,0.06)'}}/>
      </td>
    ))}</tr>
  );

  return (
    <DashboardLayout pendingCount={pending}>
      <div className="space-y-6 fade-in-up">

        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-white">
            {user?.department} Department
          </h1>
          <p className="text-sm mt-1" style={{ color:'#475569' }}>
            Manage and resolve grievances assigned to your department.
          </p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard label="New Assignments" value={pending}  color="orange" loading={loading}
            icon={<Svg d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>}/>
          <StatCard label="Active Work"     value={active}   color="purple" loading={loading}
            icon={<Svg d="M11 4a2 2 0 114 0v1a1 1 0 001 1h3a1 1 0 011 1v3a1 1 0 01-1 1h-1a2 2 0 100 4h1a1 1 0 011 1v3a1 1 0 01-1 1h-3a1 1 0 01-1-1v-1a2 2 0 10-4 0v1a1 1 0 01-1 1H7a1 1 0 01-1-1v-3a1 1 0 00-1-1H4a2 2 0 110-4h1a1 1 0 001-1V7a1 1 0 011-1h3a1 1 0 001-1V4z"/>}/>
          <StatCard label="Completed"       value={resolved} color="green"  loading={loading}
            icon={<Svg d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>}/>
        </div>

        {/* Queue */}
        <div>
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <h2 className="text-lg font-bold text-white flex-1">Grievance Queue</h2>

            {/* Search */}
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color:'#475569' }}>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
                </svg>
              </span>
              <input type="text" placeholder="Search ticket or subject…" value={search}
                onChange={e=>setSearch(e.target.value)} className="cda-input has-icon text-sm" style={{ width:220 }}/>
            </div>

            {/* Status filter */}
            <select value={statusFilter} onChange={e=>setStatusF(e.target.value)}
              className="cda-input text-sm" style={{ width:150, appearance:'none' }}>
              <option value="" style={{ background:'#1a2540' }}>All Statuses</option>
              {VALID_STATUSES.map(s => <option key={s} value={s} style={{ background:'#1a2540' }}>{s}</option>)}
            </select>

            {(search||statusFilter) && (
              <button onClick={()=>{setSearch('');setStatusF('');}}
                className="px-3 py-2 rounded-xl text-xs font-semibold"
                style={{ background:'rgba(239,68,68,0.1)', color:'#ef4444', border:'1px solid rgba(239,68,68,0.2)' }}>
                Clear
              </button>
            )}

            <button onClick={fetch} className="p-2 rounded-lg transition-colors" style={{ color:'#64748b' }}
              onMouseEnter={e=>e.currentTarget.style.background='rgba(255,255,255,0.06)'}
              onMouseLeave={e=>e.currentTarget.style.background='transparent'} title="Refresh">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
              </svg>
            </button>
          </div>

          <div className="rounded-2xl overflow-hidden backdrop-blur-md"
            style={{ border:'1px solid rgba(255,255,255,0.08)', background:'rgba(255,255,255,0.04)' }}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
                    {['Ticket ID','Subject','Priority','Status','Action'].map(h=>(
                      <th key={h} className="text-left px-5 py-4 text-xs font-semibold uppercase tracking-wider"
                        style={{ color:'#475569' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading
                    ? [1,2,3,4,5].map(i=><SkeletonRow key={i}/>)
                    : filtered.length === 0
                    ? (
                      <tr><td colSpan={5} className="text-center py-14">
                        <div className="flex flex-col items-center gap-3">
                          <svg className="w-12 h-12" style={{ color:'#1e3170' }} fill="none" stroke="currentColor" strokeWidth={1.2} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                          </svg>
                          <p className="font-semibold text-white">Queue is empty</p>
                          <p className="text-xs" style={{ color:'#475569' }}>
                            {search||statusFilter ? 'No tickets match your filters.' : 'No grievances assigned to your department yet.'}
                          </p>
                        </div>
                      </td></tr>
                    )
                    : filtered.map((c, idx) => {
                      const submitter = c.isPrivate
                        ? '🔒 Anonymous'
                        : c.submittedBy?.fullName || '—';

                      return (
                        <tr key={c._id}
                          style={{
                            borderBottom: idx<filtered.length-1 ? '1px solid rgba(255,255,255,0.04)' : 'none',
                            background: idx%2===0 ? 'transparent' : 'rgba(255,255,255,0.01)',
                          }}>

                          {/* Ticket ID */}
                          <td className="px-5 py-4">
                            <p className="font-mono text-xs font-bold" style={{ color:'var(--color-brand-400)' }}>
                              #{c.ticketNumber}
                            </p>
                            <p className="text-xs mt-0.5" style={{ color:'#475569' }}>
                              {submitter}
                            </p>
                          </td>

                          {/* Subject */}
                          <td className="px-5 py-4 max-w-[240px]">
                            <p className="font-medium text-white truncate">{c.title}</p>
                            <p className="text-xs mt-0.5" style={{ color:'#475569' }}>{c.category} · {fmtDate(c.createdAt)}</p>
                          </td>

                          {/* Priority */}
                          <td className="px-5 py-4">
                            <PriorityChip complaint={c}/>
                          </td>

                          {/* Status */}
                          <td className="px-5 py-4">
                            <StatusBadge status={c.status}/>
                          </td>

                          {/* Action */}
                          <td className="px-5 py-4">
                            <button onClick={() => setSelected(c)}
                              className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
                              style={{ background:'rgba(58,110,232,0.12)', color:'var(--color-brand-400)', border:'1px solid rgba(58,110,232,0.25)' }}
                              onMouseEnter={e=>e.currentTarget.style.background='rgba(58,110,232,0.22)'}
                              onMouseLeave={e=>e.currentTarget.style.background='rgba(58,110,232,0.12)'}>
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"/>
                              </svg>
                              Manage
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  }
                </tbody>
              </table>
            </div>

            {!loading && filtered.length > 0 && (
              <div className="px-5 py-3 text-xs" style={{ borderTop:'1px solid rgba(255,255,255,0.05)', color:'#475569' }}>
                Showing {filtered.length} of {complaints.length} ticket{complaints.length!==1?'s':''}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Process Modal */}
      {selected && (
        <ProcessModal
          complaint={selected}
          onClose={() => setSelected(null)}
          onUpdated={fetch}
          departments={departments}
          deptsLoading={deptsLoading}
        />
      )}
    </DashboardLayout>
  );
}
