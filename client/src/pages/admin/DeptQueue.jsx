import { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import useAuthStore from '../../store/authStore';
import { getAllComplaints } from '../../api/adminApi';
import { updateStatus, addComment, transferComplaint } from '../../api/complaintApi';
import useDepartments from '../../hooks/useDepartments';
import useBodyLock from '../../hooks/useBodyLock';
import EvidenceViewer from '../../components/ui/EvidenceViewer';

const STATUSES = ['Pending','Under Review','In-Progress','Resolved','Closed'];

/**
 * Client-side mirror of the backend State Transition Matrix.
 * Drives which status buttons are rendered as disabled/locked.
 * Keep in sync with ALLOWED_TRANSITIONS in complaint.controller.js.
 */
const ALLOWED_TRANSITIONS = {
  'Pending':      ['Under Review', 'In-Progress'],
  'Under Review': ['Pending', 'In-Progress', 'Resolved'],
  'In-Progress':  ['Under Review', 'Resolved'],
  'Resolved':     ['Under Review', 'In-Progress', 'Closed'],
  'Closed':       [],
};

const STATUS_S = {
  'Pending':      { bg:'rgba(245,158,11,0.13)',  color:'#f59e0b' },
  'Under Review': { bg:'rgba(58,110,232,0.13)',  color:'#5992ff' },
  'In-Progress':  { bg:'rgba(168,85,247,0.13)',  color:'#c084fc' },
  'Resolved':     { bg:'rgba(34,197,94,0.13)',   color:'#22c55e' },
  'Closed':       { bg:'rgba(100,116,139,0.18)', color:'#94a3b8' },
};

const getPriority = (c) => {
  if (['Resolved','Closed'].includes(c.status)) return { label:'Done',   color:'#22c55e', bg:'rgba(34,197,94,0.1)'  };
  const hrs = (Date.now() - new Date(c.lastActionAt || c.createdAt)) / 3600000;
  if (hrs > 72) return { label:'High',   color:'#ef4444', bg:'rgba(239,68,68,0.12)'  };
  if (hrs > 24) return { label:'Medium', color:'#f59e0b', bg:'rgba(245,158,11,0.12)' };
  return          { label:'Low',    color:'#5992ff', bg:'rgba(58,110,232,0.1)'   };
};

const fmtDate = (d) => new Date(d).toLocaleDateString('en-PK',{day:'numeric',month:'short',year:'numeric'});
const fmtTime = (d) => new Date(d).toLocaleTimeString('en-PK',{hour:'2-digit',minute:'2-digit'});

function Badge({ status }) {
  const s = STATUS_S[status]||{};
  return <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full" style={{background:s.bg,color:s.color}}><span className="w-1.5 h-1.5 rounded-full" style={{background:s.color}}/>{status}</span>;
}
function PriorityChip({ c }) {
  const p = getPriority(c);
  return <span className="text-xs font-bold px-2 py-0.5 rounded-md" style={{background:p.bg,color:p.color}}>{p.label}</span>;
}

/* ── Star rating display ───────────────────────────────────────── */
function Stars({ rating, max = 5 }) {
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: max }, (_, i) => (
        <svg
          key={i}
          className="w-4 h-4"
          fill={i < rating ? '#f59e0b' : 'none'}
          stroke={i < rating ? '#f59e0b' : '#334155'}
          strokeWidth={1.5}
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
        </svg>
      ))}
      <span className="ml-1.5 text-xs font-bold" style={{ color: '#f59e0b' }}>{rating}/{max}</span>
    </div>
  );
}

/* ── Employee Satisfaction Feedback card ───────────────────────── */
function FeedbackCard({ feedback }) {
  return (
    <div
      className="rounded-xl p-4"
      style={{
        background: 'rgba(59,130,246,0.07)',
        border: '1px solid rgba(59,130,246,0.22)',
      }}
    >
      <p className="text-xs font-bold uppercase tracking-wider mb-3" style={{ color: '#5992ff' }}>
        Employee Satisfaction Feedback
      </p>
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold" style={{ color: '#94a3b8' }}>Satisfaction Rating</span>
          <Stars rating={feedback.rating} />
        </div>
        {feedback.comments && (
          <div>
            <p className="text-xs font-semibold mb-1" style={{ color: '#94a3b8' }}>Written Comments</p>
            <p
              className="text-sm leading-relaxed rounded-lg px-3 py-2.5 whitespace-pre-wrap"
              style={{ background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.82)', border: '1px solid rgba(255,255,255,0.06)' }}
            >
              {feedback.comments}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

function FeedbackPending() {
  return (
    <div
      className="rounded-xl p-4"
      style={{
        background: 'rgba(59,130,246,0.04)',
        border: '1.5px dashed rgba(59,130,246,0.18)',
      }}
    >
      <p className="text-xs font-bold uppercase tracking-wider mb-1" style={{ color: '#5992ff' }}>
        Employee Satisfaction Feedback
      </p>
      <p className="text-xs" style={{ color: '#475569' }}>Awaiting employee feedback response…</p>
    </div>
  );
}

export function ProcessModal({ complaint, onClose, onUpdated, departments, deptsLoading }) {
  const [tab, setTab]         = useState('update'); // 'update' | 'transfer'
  const [status, setStatus]   = useState(complaint.status);
  const [note, setNote]       = useState('');
  const [comment, setComment] = useState('');
  const [toDept, setToDept]   = useState('');
  const [reason, setReason]   = useState('');
  const [saving, setSaving]   = useState(false);

  const submitter = complaint.isPrivate
    ? `🔒 Anonymous (${complaint.hashId})`
    : complaint.submittedBy?.fullName || '—';

  const prevComments = (complaint.auditTrail||[]).filter(a=>a.action==='COMMENT_ADDED');

  const handleSave = async () => {
    setSaving(true);
    try {
      if (tab === 'update') {
        if (status !== complaint.status && !comment.trim()) {
          toast.error('An official response is required to change the status.');
          setSaving(false); return;
        }
        if (status !== complaint.status) {
          await updateStatus(complaint._id, { status, note: note||`Status changed to ${status}` });
        }
        if (comment.trim()) await addComment(complaint._id, comment.trim());
        if (status === complaint.status && !comment.trim()) { toast('No changes made.', {icon:'ℹ️'}); setSaving(false); return; }
        toast.success('Complaint updated');
      } else {
        if (!toDept)          { toast.error('Select a department'); setSaving(false); return; }
        if (!reason.trim())   { toast.error('Transfer reason is required'); setSaving(false); return; }
        if (toDept === complaint.assignedDepartment) { toast.error('Cannot transfer to the same department'); setSaving(false); return; }
        await transferComplaint(complaint._id, { toDepartment: toDept, reason: reason.trim() });
        toast.success(`Ticket transferred to ${toDept}`);
      }
      onUpdated(); onClose();
    } catch (err) { toast.error(err?.response?.data?.message || 'Action failed'); }
    finally { setSaving(false); }
  };

  useBodyLock();

  return (
    <div className="fixed inset-0 flex items-center justify-center p-4" style={{ zIndex: 200 }}>
      <div className="absolute inset-0 backdrop-blur-xl" style={{ background: 'var(--theme-overlay)' }} onClick={onClose}/>
      <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl overflow-hidden fade-in-up theme-surface"
        style={{background:'var(--theme-surface)',border:'1px solid var(--theme-border)'}}>

        {/* Header */}
        <div className="flex items-start justify-between p-6 shrink-0" style={{borderBottom:'1px solid var(--theme-border)'}}>
          <div className="min-w-0 pr-4">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-mono font-bold" style={{color:'var(--color-brand-500)'}}>#{complaint.ticketNumber}</span>
              <Badge status={complaint.status}/>
              <PriorityChip c={complaint}/>
            </div>
            <h3 className="text-lg font-bold mt-1" style={{color:'var(--theme-text)'}}>{complaint.title}</h3>
            <p className="text-xs mt-0.5" style={{color:'var(--theme-text-muted)'}}>
              {complaint.category} · <span style={{color:'var(--theme-text)'}}>{submitter}</span> · {fmtDate(complaint.createdAt)}
            </p>
          </div>
          <button onClick={onClose} className="shrink-0 p-1.5 rounded-lg" style={{color:'var(--theme-text-muted)'}}
            onMouseEnter={e=>e.currentTarget.style.background='var(--theme-card)'}
            onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>

        {/* Tab switcher — hidden entirely for Closed (archived) tickets */}
        {complaint.status !== 'Closed' && (
          <div className="flex px-6 pt-4 gap-2 shrink-0">
            {[['update','✏️ Update & Respond'],['transfer','🔀 Transfer Ticket']].map(([k,l])=>(
              <button key={k} onClick={()=>setTab(k)}
                className="text-xs font-semibold px-4 py-2 rounded-lg transition-all"
                style={{
                  background: tab===k ? 'rgba(58,110,232,0.1)' : 'var(--theme-card)',
                  color:      tab===k ? 'var(--color-brand-600)' : 'var(--theme-text-muted)',
                  border:     tab===k ? '1px solid rgba(58,110,232,0.3)' : '1px solid var(--theme-border)',
                }}>{l}</button>
            ))}
          </div>
        )}

        {/* Scrollable body */}
        <div className="overflow-y-auto flex-1 p-6 space-y-5">
          {/* Description */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{color:'var(--theme-text-muted)'}}>Description</p>
            <div className="rounded-xl p-4 text-sm leading-relaxed whitespace-pre-wrap theme-surface" style={{background:'var(--theme-card)',border:'1px solid var(--theme-border)',color:'var(--theme-text)'}}>
              {complaint.description}
            </div>
          </div>

          <EvidenceViewer attachments={complaint.attachments || []} isDark={true} />

          {/* Employee Satisfaction Feedback — only relevant once a resolution has been issued */}
          {['Resolved', 'Closed'].includes(complaint.status) && (
            complaint.feedback?.rating
              ? <FeedbackCard feedback={complaint.feedback} />
              : <FeedbackPending />
          )}

          {/* ── UPDATE TAB ── */}
          {tab === 'update' && (
            <>
              <div className="rounded-xl p-4 space-y-3" style={{background:'rgba(58,110,232,0.06)',border:'1px solid rgba(58,110,232,0.18)'}}>
                <p className="text-xs font-semibold uppercase tracking-wider" style={{color:'var(--theme-text-muted)'}}>Change Status</p>

                {/* Feedback gate banner — shown only on Resolved tickets awaiting feedback */}
                {complaint.status === 'Resolved' && !complaint.feedback?.rating && (
                  <div
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs"
                    style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.22)', color: '#d97706' }}
                  >
                    <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/>
                    </svg>
                    <span><strong>Closing locked</strong> — awaiting employee feedback before this ticket can be archived.</span>
                  </div>
                )}

                {/* Transition matrix buttons */}
                <div className="flex flex-wrap gap-2">
                  {STATUSES.map(s => {
                    const allowedNext = ALLOWED_TRANSITIONS[complaint.status] || [];
                    const isNotAllowed   = s !== complaint.status && !allowedNext.includes(s);
                    const isFeedbackLock = s === 'Closed' && complaint.status === 'Resolved' && !complaint.feedback?.rating;
                    const isLocked       = isNotAllowed || isFeedbackLock;

                    const lockTitle = isFeedbackLock
                      ? 'Employee feedback required before closing'
                      : isNotAllowed
                        ? `Cannot jump from "${complaint.status}" to "${s}"`
                        : undefined;

                    return (
                      <button
                        key={s}
                        onClick={() => !isLocked && setStatus(s)}
                        disabled={isLocked}
                        title={lockTitle}
                        className="text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
                        style={{
                          background: isLocked
                            ? 'var(--theme-card)'
                            : status === s ? STATUS_S[s]?.bg : 'transparent',
                          color: isLocked
                            ? 'var(--theme-text-faint)'
                            : status === s ? STATUS_S[s]?.color : 'var(--theme-text-muted)',
                          border: isLocked
                            ? '1px dashed var(--theme-border-soft)'
                            : status === s ? `1px solid ${STATUS_S[s]?.color}40` : '1px solid var(--theme-border)',
                          cursor:  isLocked ? 'not-allowed' : 'pointer',
                          opacity: isLocked ? 0.45 : 1,
                        }}
                      >
                        {s}{isLocked ? ' 🔒' : ''}
                      </button>
                    );
                  })}
                </div>

                {/* Reason note input */}
                {status !== complaint.status &&
                  !(status === 'Closed' && complaint.status === 'Resolved' && !complaint.feedback?.rating) &&
                  (ALLOWED_TRANSITIONS[complaint.status] || []).includes(status) && (
                  <input type="text" placeholder="Reason for status change (optional)…"
                    value={note} onChange={e=>setNote(e.target.value)} className="cda-input text-sm"/>
                )}
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{color:'var(--theme-text-muted)'}}>
                  Official Response / Comment {status !== complaint.status && <span style={{color:'#ef4444'}}>*</span>}
                </p>
                <textarea rows={4} placeholder="Write your official response to the employee…"
                  value={comment} onChange={e=>setComment(e.target.value)} className="cda-input text-sm resize-none"/>
              </div>

              {prevComments.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{color:'var(--theme-text-muted)'}}>Previous Responses ({prevComments.length})</p>
                  <div className="space-y-3">
                    {prevComments.map((c,i)=>(
                      <div key={i} className="rounded-xl p-4 theme-surface" style={{background:'var(--theme-card)',border:'1px solid var(--theme-border)'}}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-semibold" style={{color:'var(--color-brand-600)'}}>{c.performedByDisplay}</span>
                          <span className="text-xs" style={{color:'var(--theme-text-muted)'}}>{fmtDate(c.timestamp)} · {fmtTime(c.timestamp)}</span>
                        </div>
                        <p className="text-sm leading-relaxed" style={{color:'var(--theme-text)'}}>{c.note}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {/* ── TRANSFER TAB ── */}
          {tab === 'transfer' && (
            <div className="space-y-4">
              <div className="rounded-xl p-4" style={{background:'rgba(245,158,11,0.07)',border:'1px solid rgba(245,158,11,0.2)'}}>
                <p className="text-xs font-semibold mb-1" style={{color:'var(--theme-text)'}}>⚠️ Inter-Departmental Transfer</p>
                <p className="text-xs" style={{color:'var(--theme-text-muted)'}}>
                  Use this if the complaint was routed to the wrong department. The reason is mandatory and logged permanently in the audit trail.
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{color:'var(--theme-text-muted)'}}>
                  Current Department: <span style={{color:'var(--theme-text)'}}>{complaint.assignedDepartment}</span>
                </p>
                <label className="block text-sm font-semibold mb-1.5" style={{color:'var(--theme-text)'}}>Transfer To <span style={{color:'#ef4444'}}>*</span></label>
                <select value={toDept} onChange={e=>setToDept(e.target.value)} className="cda-input text-sm" style={{appearance:'none'}}>
                  <option value="">
                    {deptsLoading ? 'Loading departments…' : '— Select department —'}
                  </option>
                  {departments.filter(d=>d!==complaint.assignedDepartment).map(d=>(
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1.5" style={{color:'var(--theme-text)'}}>Transfer Reason <span style={{color:'#ef4444'}}>*</span></label>
                <textarea rows={3} placeholder="Explain why this ticket needs to be transferred…"
                  value={reason} onChange={e=>setReason(e.target.value)} className="cda-input text-sm resize-none"/>
                <p className="text-xs mt-1.5" style={{color:'var(--theme-text-muted)'}}>This reason is permanent and visible in the audit trail.</p>
              </div>

              {/* Transfer history */}
              {complaint.transferHistory?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{color:'var(--theme-text-muted)'}}>Transfer History</p>
                  <div className="space-y-2">
                    {complaint.transferHistory.map((t,i)=>(
                      <div key={i} className="flex items-center gap-2 text-xs rounded-lg px-3 py-2 theme-surface" style={{background:'var(--theme-card)'}}>
                        <span style={{color:'var(--theme-text)'}}>{t.fromDepartment}</span>
                        <span style={{color:'var(--theme-text-muted)'}}>→</span>
                        <span style={{color:'var(--color-brand-600)'}}>{t.toDepartment}</span>
                        <span className="ml-auto" style={{color:'var(--theme-text-muted)'}}>{fmtDate(t.transferredAt)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-5 shrink-0" style={{borderTop:'1px solid var(--theme-border)'}}>
          <button onClick={onClose} className="px-5 py-2 rounded-xl text-sm font-semibold"
            style={{background:'var(--theme-card)',color:'var(--theme-text-muted)',border:'1px solid var(--theme-border)'}}
            onMouseEnter={e=>e.currentTarget.style.background='var(--theme-card-hover)'}
            onMouseLeave={e=>e.currentTarget.style.background='var(--theme-card)'}>
            {complaint.status === 'Closed' ? 'Close' : 'Cancel'}
          </button>

          {/* Save button — replaced by a static archived badge when ticket is Closed */}
          {complaint.status === 'Closed' ? (
            <div
              className="flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-bold"
              style={{
                background: 'var(--theme-card)',
                border: '1px solid var(--theme-border)',
                color: 'var(--theme-text-muted)',
              }}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/>
              </svg>
              Archived &amp; Closed
            </div>
          ) : (
            <button onClick={handleSave} disabled={saving}
              className="flex items-center gap-2 px-6 py-2 rounded-xl text-sm font-bold"
              style={{background: tab==='transfer' ? 'linear-gradient(135deg,#f59e0b,#d97706)' : 'linear-gradient(135deg,var(--color-brand-600),var(--color-brand-500))',color:'#fff',boxShadow:'0 4px 16px rgba(58,110,232,0.3)'}}>
              {saving ? <><span className="spinner" style={{width:14,height:14}}/>Saving…</> : tab==='transfer' ? '🔀 Transfer' : '✓ Save Changes'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   DeptQueue Page
══════════════════════════════════════════════════════════════ */
export default function DeptQueue() {
  const { user }        = useAuthStore();
  const [all, setAll]   = useState([]);
  const [loading, setLoading]   = useState(true);
  const [search, setSearch]     = useState('');
  const [statusF, setStatusF]   = useState('');
  const [selected, setSelected] = useState(null);
  const { departments, loading: deptsLoading } = useDepartments();

  const fetch = useCallback(async () => {
    setLoading(true);
    try { const r = await getAllComplaints(); setAll(r.data.data.complaints); }
    catch { toast.error('Failed to load queue'); }
    finally { setLoading(false); }
  }, []);

  useEffect(()=>{ fetch(); },[fetch]);

  const filtered = all.filter(c => {
    const q = search.trim().toLowerCase();
    return (!q || c.ticketNumber?.toLowerCase().includes(q) || c.title?.toLowerCase().includes(q))
      && (!statusF || c.status === statusF);
  });

  const pending = all.filter(c=>c.status==='Pending').length;

  return (
    <DashboardLayout pendingCount={pending}>
      <div className="space-y-6 fade-in-up">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Department Queue</h1>
            <p className="text-sm mt-1" style={{color:'#475569'}}>
              {user?.department} Department · {all.length} ticket{all.length!==1?'s':''}
            </p>
          </div>
          {pending > 0 && (
            <span className="text-xs font-bold px-3 py-1.5 rounded-full" style={{background:'rgba(245,158,11,0.15)',color:'#f59e0b',border:'1px solid rgba(245,158,11,0.3)'}}>
              {pending} awaiting action
            </span>
          )}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{color:'#475569'}}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
            </span>
            <input type="text" placeholder="Search ticket ID or subject…" value={search} onChange={e=>setSearch(e.target.value)} className="cda-input has-icon text-sm"/>
          </div>
          <select value={statusF} onChange={e=>setStatusF(e.target.value)} className="cda-input text-sm" style={{width:155,appearance:'none'}}>
            <option value="" style={{background:'#1a2540'}}>All Statuses</option>
            {STATUSES.map(s=><option key={s} value={s} style={{background:'#1a2540'}}>{s}</option>)}
          </select>
          {(search||statusF) && (
            <button onClick={()=>{setSearch('');setStatusF('');}} className="px-4 py-2 rounded-xl text-xs font-semibold"
              style={{background:'rgba(239,68,68,0.1)',color:'#ef4444',border:'1px solid rgba(239,68,68,0.2)'}}>Clear</button>
          )}
          <button onClick={fetch} className="p-2 rounded-lg" style={{color:'#64748b'}}
            onMouseEnter={e=>e.currentTarget.style.background='rgba(255,255,255,0.06)'}
            onMouseLeave={e=>e.currentTarget.style.background='transparent'} title="Refresh">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
          </button>
        </div>

        {/* Table */}
        <div className="rounded-2xl overflow-hidden backdrop-blur-md" style={{border:'1px solid rgba(255,255,255,0.08)',background:'rgba(255,255,255,0.04)'}}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{borderBottom:'1px solid rgba(255,255,255,0.07)'}}>
                  {['Ticket ID','Employee','Subject','Priority','Status','Action'].map(h=>(
                    <th key={h} className="text-left px-5 py-4 text-xs font-semibold uppercase tracking-wider" style={{color:'#475569'}}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading
                  ? [1,2,3,4].map(i=>(
                    <tr key={i}>{[90,130,200,80,90,90].map((w,j)=>(
                      <td key={j} className="px-5 py-4"><div className="h-4 rounded-lg animate-pulse" style={{width:w,background:'rgba(255,255,255,0.06)'}}/></td>
                    ))}</tr>
                  ))
                  : filtered.length === 0
                  ? (
                    <tr><td colSpan={6} className="text-center py-14">
                      <div className="flex flex-col items-center gap-3">
                        <svg className="w-12 h-12" style={{color:'#1e3170'}} fill="none" stroke="currentColor" strokeWidth={1.2} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                        </svg>
                        <p className="font-semibold text-white">Queue is empty</p>
                        <p className="text-xs" style={{color:'#475569'}}>{search||statusF?'No tickets match filters.':'No grievances in your queue yet.'}</p>
                      </div>
                    </td></tr>
                  )
                  : filtered.map((c,idx)=>{
                    const employee = c.isPrivate ? '🔒 Anonymous' : (c.submittedBy?.fullName || '—');
                    return (
                      <tr key={c._id}
                        style={{borderBottom:idx<filtered.length-1?'1px solid rgba(255,255,255,0.04)':'none',background:idx%2===0?'transparent':'rgba(255,255,255,0.01)'}}>
                        <td className="px-5 py-4">
                          <p className="font-mono text-xs font-bold" style={{color:'var(--color-brand-400)'}}>#{c.ticketNumber}</p>
                          <p className="text-xs mt-0.5" style={{color:'#475569'}}>{fmtDate(c.createdAt)}</p>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                              style={{background:'var(--color-brand-700)',color:'var(--color-brand-300)'}}>
                              {c.isPrivate ? '?' : (c.submittedBy?.fullName?.charAt(0)||'?')}
                            </div>
                            <span className="text-sm font-medium text-white">{employee}</span>
                          </div>
                        </td>
                        <td className="px-5 py-4 max-w-[200px]">
                          <p className="font-medium text-white truncate">{c.title}</p>
                          <p className="text-xs mt-0.5" style={{color:'#475569'}}>{c.category}</p>
                        </td>
                        <td className="px-5 py-4"><PriorityChip c={c}/></td>
                        <td className="px-5 py-4"><Badge status={c.status}/></td>
                        <td className="px-5 py-4">
                          <button onClick={()=>setSelected(c)}
                            className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition-all"
                            style={{background:'rgba(58,110,232,0.12)',color:'var(--color-brand-400)',border:'1px solid rgba(58,110,232,0.25)'}}
                            onMouseEnter={e=>e.currentTarget.style.background='rgba(58,110,232,0.22)'}
                            onMouseLeave={e=>e.currentTarget.style.background='rgba(58,110,232,0.12)'}>
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"/></svg>
                            Process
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
            <div className="px-5 py-3 text-xs flex items-center justify-between" style={{borderTop:'1px solid rgba(255,255,255,0.05)',color:'#475569'}}>
              <span>Showing {filtered.length} of {all.length} tickets</span>
              <span className="italic">Click "Process" to manage a ticket</span>
            </div>
          )}
        </div>
      </div>

      {selected && <ProcessModal complaint={selected} onClose={()=>setSelected(null)} onUpdated={()=>{fetch();setSelected(null);}} departments={departments} deptsLoading={deptsLoading}/>}
    </DashboardLayout>
  );
}
