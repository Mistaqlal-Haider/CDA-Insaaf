import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { getComplaints, getComplaint } from '../../api/complaintApi';
import useBodyLock from '../../hooks/useBodyLock';

/* ── Constants ────────────────────────────────────────────────── */
const STATUS_STYLES = {
  'Pending':      { bg:'rgba(245,158,11,0.13)',  color:'#f59e0b' },
  'Under Review': { bg:'rgba(58,110,232,0.13)',  color:'#5992ff' },
  'In-Progress':  { bg:'rgba(168,85,247,0.13)',  color:'#c084fc' },
  'Resolved':     { bg:'rgba(34,197,94,0.13)',   color:'#22c55e' },
  'Closed':       { bg:'rgba(100,116,139,0.18)', color:'#94a3b8' },
};

const STATUSES = ['Pending','Under Review','In-Progress','Resolved','Closed'];

/* ── Helpers ──────────────────────────────────────────────────── */
const fmtDate = (d) => new Date(d).toLocaleDateString('en-PK',{ day:'numeric', month:'short', year:'numeric' });
const fmtTime = (d) => new Date(d).toLocaleTimeString('en-PK',{ hour:'2-digit', minute:'2-digit' });

function StatusBadge({ status }) {
  const s = STATUS_STYLES[status] || { bg:'rgba(255,255,255,0.08)', color:'#94a3b8' };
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
    {[100,200,100,90,100].map((w,i)=>(
      <td key={i} className="px-5 py-4">
        <div className="h-4 rounded-lg animate-pulse" style={{ width:w, background:'rgba(255,255,255,0.06)' }}/>
      </td>
    ))}
  </tr>
);

/* ══════════════════════════════════════════════════════════════
   Detail Modal
══════════════════════════════════════════════════════════════ */
function DetailModal({ complaintId, onClose }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await getComplaint(complaintId);
        setDetail(res.data.data.complaint);
      } catch { toast.error('Failed to load complaint details'); onClose(); }
      finally { setLoading(false); }
    })();
  }, [complaintId]);

  const comments = detail?.auditTrail?.filter(a => a.action === 'COMMENT_ADDED') || [];
  const statusChanges = detail?.auditTrail?.filter(a => a.action === 'STATUS_CHANGED') || [];

  useBodyLock();

  return (
    <div className="fixed inset-0 flex items-center justify-center p-4" style={{ zIndex: 200 }}>
      {/* Backdrop */}
      <div className="absolute inset-0 backdrop-blur-xl" style={{ background: 'var(--theme-overlay)' }} onClick={onClose}/>

      <div className="relative w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl fade-in-up overflow-hidden theme-surface"
        style={{ background:'var(--theme-surface)', border:'1px solid var(--theme-border)' }}>

        {/* Modal header */}
        <div className="flex items-start justify-between p-6 shrink-0"
          style={{ borderBottom:'1px solid var(--theme-border)' }}>
          {loading ? (
            <div className="space-y-2">
              <div className="h-5 w-64 rounded-lg animate-pulse" style={{ background:'var(--theme-border)' }}/>
              <div className="h-3 w-32 rounded-lg animate-pulse" style={{ background:'var(--theme-border-soft)' }}/>
            </div>
          ) : (
            <div className="min-w-0 pr-4">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-mono font-bold" style={{ color:'var(--color-brand-400)' }}>
                  #{detail?.ticketNumber}
                </span>
                <StatusBadge status={detail?.status}/>
                {detail?.isPrivate && (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                    style={{ background:'rgba(168,85,247,0.15)', color:'#c084fc' }}>🔒 Anonymous</span>
                )}
              </div>
              <h3 className="text-lg font-bold mt-1 leading-snug" style={{ color:'var(--theme-text)' }}>{detail?.title}</h3>
              <p className="text-xs mt-1" style={{ color:'var(--theme-text-muted)' }}>
                {detail?.category} · Routed to <strong style={{ color:'var(--theme-text)' }}>{detail?.assignedDepartment}</strong> · {fmtDate(detail?.createdAt)}
              </p>
            </div>
          )}
          <button onClick={onClose} className="shrink-0 p-1.5 rounded-lg transition-colors"
            style={{ color:'var(--theme-text-muted)' }}
            onMouseEnter={e=>e.currentTarget.style.background='var(--theme-card)'}
            onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>

        {/* Modal body (scrollable) */}
        <div className="overflow-y-auto flex-1 p-6 space-y-6">
          {loading ? (
            <div className="space-y-3">
              {[1,2,3].map(i=><div key={i} className="h-16 rounded-xl animate-pulse" style={{ background:'var(--theme-card)' }}/>)}
            </div>
          ) : (
            <>
              {/* Description */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color:'var(--theme-text-muted)' }}>Description</p>
                <div className="rounded-xl p-4 text-sm leading-relaxed whitespace-pre-wrap theme-surface"
                  style={{ background:'var(--theme-card)', border:'1px solid var(--theme-border)', color:'var(--theme-text)' }}>
                  {detail?.description}
                </div>
              </div>

              {/* Attachments */}
              {detail?.attachments?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color:'var(--theme-text-muted)' }}>
                    Evidence ({detail.attachments.length} file{detail.attachments.length>1?'s':''})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {detail.attachments.map((att, i) => (
                      <a key={i} href={`/uploads/${att.filename}`} target="_blank" rel="noreferrer"
                        className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors"
                        style={{ background:'rgba(58,110,232,0.12)', color:'var(--color-brand-600)', border:'1px solid rgba(58,110,232,0.2)' }}>
                        <span>{att.mimetype==='application/pdf'?'📄':'🖼️'}</span>
                        {att.originalName}
                        <span style={{ color:'var(--theme-text-muted)' }}>({(att.size/1024).toFixed(0)} KB)</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Admin Comments */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color:'var(--theme-text-muted)' }}>
                  Admin Comments {comments.length > 0 && `(${comments.length})`}
                </p>
                {comments.length === 0 ? (
                  <p className="text-sm text-center py-6" style={{ color:'var(--theme-text-faint)' }}>No comments from the department yet.</p>
                ) : (
                  <div className="space-y-3">
                    {comments.map((c,i) => (
                      <div key={i} className="rounded-xl p-4 theme-surface"
                        style={{ background:'var(--theme-card)', border:'1px solid var(--theme-border)' }}>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-semibold" style={{ color:'var(--color-brand-500)' }}>
                            {c.performedByDisplay}
                          </span>
                          <span className="text-xs" style={{ color:'var(--theme-text-muted)' }}>
                            {fmtDate(c.timestamp)} · {fmtTime(c.timestamp)}
                          </span>
                        </div>
                        <p className="text-sm leading-relaxed" style={{ color:'var(--theme-text)' }}>{c.note}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Status timeline */}
              {statusChanges.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color:'var(--theme-text-muted)' }}>Status History</p>
                  <div className="space-y-2">
                    {statusChanges.map((s,i) => (
                      <div key={i} className="flex items-center gap-3 text-xs">
                        <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background:'var(--color-brand-500)' }}/>
                        <span style={{ color:'var(--theme-text-faint)' }}>{s.note}</span>
                        <span className="ml-auto" style={{ color:'var(--theme-text-muted)' }}>{fmtDate(s.timestamp)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   MyComplaints Page
══════════════════════════════════════════════════════════════ */
export default function MyComplaints() {
  const navigate        = useNavigate();
  const [all, setAll]   = useState([]);
  const [loading, setLoading]   = useState(true);
  const [search, setSearch]     = useState('');
  const [statusFilter, setStatus] = useState('');
  const [selectedId, setSelectedId] = useState(null);

  /* ── Fetch ──────────────────────────────────────────────── */
  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getComplaints();
      setAll(res.data.data.complaints);
    } catch { toast.error('Failed to load your grievances'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  /* ── Filter (client-side) ────────────────────────────────── */
  const filtered = all.filter(c => {
    const q = search.trim().toLowerCase();
    const matchSearch = !q
      || c.ticketNumber?.toLowerCase().includes(q)
      || c.title?.toLowerCase().includes(q);
    const matchStatus = !statusFilter || c.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <DashboardLayout>
      <div className="space-y-6 fade-in-up">

        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">My Grievances</h1>
            <p className="text-sm mt-1" style={{ color:'#475569' }}>
              Track the status of all your submitted complaints.
            </p>
          </div>
          <button onClick={() => navigate('/employee/submit')}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all"
            style={{ background:'linear-gradient(135deg,var(--color-brand-600),var(--color-brand-500))', color:'#fff', boxShadow:'0 4px 16px rgba(58,110,232,0.3)' }}>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4"/>
            </svg>
            New Complaint
          </button>
        </div>

        {/* Search & filter */}
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color:'#475569' }}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
              </svg>
            </span>
            <input type="text" placeholder="Search by ticket ID or subject…"
              value={search} onChange={e => setSearch(e.target.value)}
              className="cda-input has-icon text-sm"/>
          </div>

          <select value={statusFilter} onChange={e => setStatus(e.target.value)}
            className="cda-input text-sm" style={{ width:160, appearance:'none' }}>
            <option value="" style={{ background:'#1a2540' }}>All Statuses</option>
            {STATUSES.map(s => <option key={s} value={s} style={{ background:'#1a2540' }}>{s}</option>)}
          </select>

          {(search||statusFilter) && (
            <button onClick={()=>{ setSearch(''); setStatus(''); }}
              className="px-4 py-2 rounded-xl text-xs font-semibold transition-colors"
              style={{ background:'rgba(239,68,68,0.1)', color:'#ef4444', border:'1px solid rgba(239,68,68,0.2)' }}
              onMouseEnter={e=>e.currentTarget.style.background='rgba(239,68,68,0.2)'}
              onMouseLeave={e=>e.currentTarget.style.background='rgba(239,68,68,0.1)'}>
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
                  {['Ticket ID','Subject','Category','Status','Submitted On'].map(h=>(
                    <th key={h} className="text-left px-5 py-4 text-xs font-semibold uppercase tracking-wider"
                      style={{ color:'#475569' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading
                  ? [1,2,3,4].map(i=><SkeletonRow key={i}/>)
                  : filtered.length === 0
                  ? (
                    /* ── Empty state ── */
                    <tr>
                      <td colSpan={5} className="text-center py-16">
                        <div className="flex flex-col items-center gap-4">
                          <div className="w-16 h-16 rounded-full flex items-center justify-center"
                            style={{ background:'rgba(58,110,232,0.08)', border:'1px solid rgba(58,110,232,0.15)' }}>
                            <svg className="w-8 h-8" style={{ color:'#1e3170' }} fill="none" stroke="currentColor" strokeWidth={1.2} viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                            </svg>
                          </div>
                          <div>
                            <p className="font-semibold text-white">No Grievances Found</p>
                            <p className="text-xs mt-1" style={{ color:'#475569' }}>
                              {search||statusFilter
                                ? 'Try adjusting your search or filter.'
                                : "You haven't submitted any grievances yet."}
                            </p>
                          </div>
                          {!search && !statusFilter && (
                            <button onClick={()=>navigate('/employee/submit')}
                              className="px-5 py-2.5 rounded-xl text-sm font-semibold transition-all"
                              style={{ background:'linear-gradient(135deg,var(--color-brand-600),var(--color-brand-500))', color:'#fff', boxShadow:'0 4px 16px rgba(58,110,232,0.3)' }}>
                              Submit New Complaint
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                  : filtered.map((c, idx) => (
                    <tr key={c._id}
                      className="cursor-pointer transition-colors"
                      onClick={() => navigate(`/complaints/${c._id}`)}
                      style={{ borderBottom: idx<filtered.length-1 ? '1px solid rgba(255,255,255,0.04)' : 'none' }}
                      onMouseEnter={e=>e.currentTarget.style.background='rgba(255,255,255,0.04)'}
                      onMouseLeave={e=>e.currentTarget.style.background='transparent'}>

                      {/* Ticket ID */}
                      <td className="px-5 py-4">
                        <span className="font-mono text-xs font-bold" style={{ color:'var(--color-brand-400)' }}>
                          #{c.ticketNumber || c._id.slice(-8).toUpperCase()}
                        </span>
                      </td>

                      {/* Subject */}
                      <td className="px-5 py-4 max-w-[240px]">
                        <p className="font-medium text-white truncate">{c.title}</p>
                        {c.isPrivate && (
                          <span className="text-xs" style={{ color:'#a855f7' }}>🔒 Anonymous</span>
                        )}
                      </td>

                      {/* Category */}
                      <td className="px-5 py-4">
                        <span className="text-xs font-semibold px-2.5 py-1 rounded-lg"
                          style={{ background:'rgba(58,110,232,0.1)', color:'var(--color-brand-300)', border:'1px solid rgba(58,110,232,0.18)' }}>
                          {c.category}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="px-5 py-4"><StatusBadge status={c.status}/></td>

                      {/* Date */}
                      <td className="px-5 py-4 text-xs" style={{ color:'#64748b' }}>
                        {fmtDate(c.createdAt)}
                      </td>
                    </tr>
                  ))
                }
              </tbody>
            </table>
          </div>

          {/* Footer count */}
          {!loading && filtered.length > 0 && (
            <div className="px-5 py-3 text-xs flex items-center justify-between"
              style={{ borderTop:'1px solid rgba(255,255,255,0.05)', color:'#475569' }}>
              <span>Showing {filtered.length} of {all.length} grievance{all.length!==1?'s':''}</span>
              <span className="italic">Click a row to view full details</span>
            </div>
          )}
        </div>
      </div>


    </DashboardLayout>
  );
}
