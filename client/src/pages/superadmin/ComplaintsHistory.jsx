import { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { getAllComplaints } from '../../api/adminApi';
import { getComplaint, revealIdentity, escalateComplaint } from '../../api/complaintApi';
import useDepartments from '../../hooks/useDepartments';
import useAuthStore from '../../store/authStore';
import useBodyLock from '../../hooks/useBodyLock';

/* ── Constants ─────────────────────────────────────────────────── */
const STATUSES    = ['Pending','Under Review','In-Progress','Resolved','Closed'];


const STATUS_S = {
  'Pending':      { bg:'rgba(245,158,11,0.13)',  color:'#f59e0b' },
  'Under Review': { bg:'rgba(58,110,232,0.13)',  color:'#5992ff' },
  'In-Progress':  { bg:'rgba(168,85,247,0.13)',  color:'#c084fc' },
  'Resolved':     { bg:'rgba(34,197,94,0.13)',   color:'#22c55e' },
  'Closed':       { bg:'rgba(100,116,139,0.18)', color:'#94a3b8' },
};

const ACTION_LABELS = {
  SUBMITTED:         { label:'Filed',                    color:'#5992ff'  },
  STATUS_CHANGED:    { label:'Status Updated',           color:'#c084fc'  },
  TRANSFERRED:       { label:'Transferred',              color:'#f59e0b'  },
  COMMENT_ADDED:     { label:'Response Added',           color:'#38bdf8'  },
  IDENTITY_REVEALED: { label:'Identity Revealed',        color:'#ef4444'  },
  FEEDBACK_GIVEN:    { label:'Feedback Given',           color:'#22c55e'  },
  ESCALATED:         { label:'Super Admin Escalation',   color:'#f97316'  },
};

const fmtDate = (d) => new Date(d).toLocaleDateString('en-PK',{day:'numeric',month:'short',year:'numeric'});
const fmtTime = (d) => new Date(d).toLocaleTimeString('en-PK',{hour:'2-digit',minute:'2-digit'});

/* ── Reusable sub-components ────────────────────────────────────── */
function StatusBadge({ status }) {
  const s = STATUS_S[status]||{};
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full"
      style={{ background:s.bg, color:s.color }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background:s.color }}/>
      {status}
    </span>
  );
}

/* ══════════════════════════════════════════════════════════════
   SRS-49: Justification Modal
   'Confirm Reveal' stays disabled until ≥ 20 chars are entered.
══════════════════════════════════════════════════════════════ */
function JustificationModal({ onConfirm, onClose, loading }) {
  const [text, setText] = useState('');
  const ready = text.trim().length >= 20;

  useBodyLock(); // locks body scroll while modal is open

  return (
    <div className="fixed inset-0 flex items-center justify-center p-4" style={{ zIndex: 300 }}>
      <div className="absolute inset-0 bg-black/90 backdrop-blur-xl" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-2xl overflow-hidden fade-in-up"
        style={{ background:'#0f172a', border:'1px solid rgba(245,158,11,0.3)', zIndex:1 }}>

        {/* Header */}
        <div className="flex items-center gap-3 p-5 pb-0">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ background:'rgba(245,158,11,0.12)', border:'1px solid rgba(245,158,11,0.3)' }}>
            {/* ShieldAlert icon */}
            <svg className="w-5 h-5" fill="none" stroke="#f59e0b" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round"
                d="M12 2l7 4v6c0 4.418-3.134 8.573-7 10C5.134 20.573 2 16.418 2 12V6l10-4z"/>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01"/>
            </svg>
          </div>
          <div>
            <h3 className="font-bold text-sm" style={{ color:'#f1f5f9' }}>Reveal Whistleblower Identity</h3>
            <p className="text-xs" style={{ color:'#f59e0b' }}>Permanent & immutable — cannot be undone</p>
          </div>
        </div>

        {/* Warning */}
        <div className="mx-5 mt-4 rounded-xl px-4 py-3"
          style={{ background:'rgba(245,158,11,0.07)', border:'1px solid rgba(245,158,11,0.2)' }}>
          <p className="text-xs leading-relaxed" style={{ color:'#fde68a' }}>
            This reveal — including your Super Admin ID, justification, and an immutable server
            timestamp — will be permanently appended to the audit trail.
          </p>
        </div>

        {/* Textarea */}
        <div className="p-5">
          <label className="block text-xs font-semibold mb-2" style={{ color:'#e2e8f0' }}
            htmlFor="justify-input">
            Formal Justification <span style={{ color:'#f59e0b' }}>*</span>
          </label>
          <textarea
            id="justify-input"
            rows={4}
            autoFocus
            className="cda-input text-sm resize-none leading-relaxed"
            placeholder="State the legal, regulatory, or administrative grounds for this identity reveal…"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="flex justify-between items-center mt-1.5">
            {!ready && text.length > 0 && (
              <p className="text-xs" style={{ color:'#f59e0b' }}>Minimum 20 characters required</p>
            )}
            <p className="text-xs ml-auto" style={{ color:'#475569' }}>{text.length} chars</p>
          </div>

          <div className="flex gap-3 mt-4">
            <button onClick={onClose} disabled={loading}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold"
              style={{ background:'rgba(255,255,255,0.06)', color:'#94a3b8', border:'1px solid rgba(255,255,255,0.1)' }}>
              Cancel
            </button>
            <button
              id="justify-confirm-btn"
              onClick={() => onConfirm(text.trim())}
              disabled={!ready || loading}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all"
              style={{
                background: ready && !loading ? 'linear-gradient(135deg,#d97706,#f59e0b)' : 'rgba(245,158,11,0.15)',
                color:      ready && !loading ? '#fff' : 'rgba(245,158,11,0.4)',
                border:     '1px solid rgba(245,158,11,0.3)',
                cursor:     ready && !loading ? 'pointer' : 'not-allowed',
              }}>
              {loading ? 'Processing…' : '🔓 Confirm Reveal'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Audit Trail Modal ──────────────────────────────────────────── */
function AuditModal({ complaintId, onClose }) {
  const { user } = useAuthStore();
  const [data,     setData]           = useState(null);
  const [loading,  setLoading]        = useState(true);
  // SRS-48/49/50 reveal state
  const [showJustify,     setShowJustify]     = useState(false);
  const [revealing,       setRevealing]       = useState(false);
  const [revealedEmployee,setRevealedEmployee]= useState(null);
  // Super Admin Escalation state
  const [escalationNote,  setEscalationNote]  = useState('');
  const [escalating,      setEscalating]      = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await getComplaint(complaintId);
        setData(res.data.data.complaint);
      } catch { toast.error('Failed to load complaint detail'); onClose(); }
      finally { setLoading(false); }
    })();
  }, [complaintId]);

  // SRS-49: confirm handler
  const handleReveal = async (justification) => {
    setRevealing(true);
    try {
      const res = await revealIdentity(complaintId, { justification });
      setRevealedEmployee(res.data.data.employee);
      setShowJustify(false);
      toast.success('Identity revealed and permanently logged.');
      // Re-fetch so the audit trail shows the new IDENTITY_REVEALED entry
      const fresh = await getComplaint(complaintId);
      setData(fresh.data.data.complaint);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reveal identity');
    } finally { setRevealing(false); }
  };

  // Super Admin Escalation handler
  // Calls POST /api/complaints/:id/escalate, then locally prepends the
  // returned auditEntry to the trail — no full re-fetch needed.
  const handleEscalate = async () => {
    if (!escalationNote.trim()) return;
    setEscalating(true);
    try {
      const res = await escalateComplaint(complaintId, { reason: escalationNote.trim() });
      const { auditEntry, notifiedAdmins } = res.data.data;
      // Append the new entry locally so the timeline updates instantly
      setData((prev) => ({
        ...prev,
        auditTrail: [...(prev.auditTrail || []), auditEntry],
      }));
      setEscalationNote('');
      toast.success(
        notifiedAdmins?.length > 0
          ? `⚠️ Escalated — ${notifiedAdmins.join(', ')} alerted in real-time.`
          : '⚠️ Escalated and logged. No active dept admin online to notify.',
        { duration: 5000 }
      );
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Escalation failed. Please try again.');
    } finally { setEscalating(false); }
  };

  // Derive displayed submitter — live-update when revealed
  const submitterLabel = revealedEmployee
    ? revealedEmployee.fullName
    : data?.isPrivate
      ? `🔒 Anonymous · Hash: ${data?.hashId}`
      : data?.submittedBy?.fullName || '—';

  const isSuperAdmin = user?.role === 'Super Admin';
  const canReveal    = isSuperAdmin && data?.isPrivate && !revealedEmployee;

  /* ── SLA Breach Escalation Gate ───────────────────────────────────────
   canEscalate = Super Admin + strictly > 2 days elapsed + still 'Pending'
  ───────────────────────────────────────────────────────────────── */
  const diffTime    = data ? Math.abs(new Date() - new Date(data.createdAt)) : 0;
  const daysElapsed = data ? Math.ceil(diffTime / (1000 * 60 * 60 * 24)) : 0;
  const canEscalate = isSuperAdmin && daysElapsed > 2 && data?.status === 'Pending';

  const trail = data?.auditTrail || [];

  useBodyLock(); // locks body scroll while modal is open

  return (
    <div className="fixed inset-0 flex items-center justify-center p-4" style={{ zIndex: 200 }}>
      <div className="absolute inset-0 bg-black/90 backdrop-blur-xl" onClick={onClose}/>
      <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl overflow-hidden fade-in-up"
        style={{ background:'var(--color-surface-800)', border:'1px solid rgba(255,255,255,0.1)' }}>

        {/* Modal header */}
        <div className="flex items-start justify-between p-6 shrink-0"
          style={{ borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
          {loading ? (
            <div className="space-y-2">
              <div className="h-5 w-48 rounded-lg animate-pulse" style={{ background:'rgba(255,255,255,0.08)' }}/>
              <div className="h-3 w-64 rounded-lg animate-pulse" style={{ background:'rgba(255,255,255,0.05)' }}/>
            </div>
          ) : (
            <div className="min-w-0 pr-4 flex-1">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="text-xs font-mono font-bold" style={{ color:'var(--color-brand-400)' }}>
                  #{data?.ticketNumber}
                </span>
                <StatusBadge status={data?.status}/>
                {/* SRS-48: Anonymous badge — replaced by real name after reveal */}
                {data?.isPrivate && !revealedEmployee && (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                    style={{ background:'rgba(168,85,247,0.15)', color:'#c084fc' }}>🔒 Anonymous</span>
                )}
                {revealedEmployee && (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                    style={{ background:'rgba(245,158,11,0.15)', color:'#f59e0b' }}>🔓 Identity Revealed</span>
                )}
              </div>
              <h3 className="text-lg font-bold text-white leading-snug">{data?.title}</h3>
              <p className="text-xs mt-1" style={{ color:'#475569' }}>
                {data?.category} · {data?.assignedDepartment} · Filed by{' '}
                <strong style={{ color: revealedEmployee ? '#fbbf24' : '#94a3b8' }}>{submitterLabel}</strong>
              </p>
            </div>
          )}
          {/* Right cluster: SRS-48 reveal button + close */}
          <div className="flex items-center gap-2 shrink-0">
            {/* SRS-48: Only render for Super Admin on anonymous, unrevalled tickets */}
            {canReveal && (
              <button
                id="reveal-identity-btn"
                onClick={() => setShowJustify(true)}
                title="Reveal Whistleblower Identity"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
                style={{ background:'rgba(245,158,11,0.1)', color:'#f59e0b', border:'1px solid rgba(245,158,11,0.25)' }}
                onMouseEnter={(e) => { e.currentTarget.style.background='rgba(245,158,11,0.2)'; e.currentTarget.style.transform='scale(1.03)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background='rgba(245,158,11,0.1)'; e.currentTarget.style.transform='scale(1)'; }}>
                {/* ShieldAlert icon */}
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round"
                    d="M12 2l7 4v6c0 4.418-3.134 8.573-7 10C5.134 20.573 2 16.418 2 12V6l10-4z"/>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01"/>
                </svg>
                Reveal Identity
              </button>
            )}
            <button onClick={onClose} className="p-1.5 rounded-lg" style={{ color:'#475569' }}
              onMouseEnter={e=>e.currentTarget.style.background='rgba(255,255,255,0.06)'}
              onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/>
              </svg>
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto flex-1 p-6 space-y-6">
          {loading ? (
            <div className="space-y-4">
              {[1,2,3].map(i=>(
                <div key={i} className="h-20 rounded-xl animate-pulse" style={{ background:'rgba(255,255,255,0.05)' }}/>
              ))}
            </div>
          ) : (
            <>
              {/* Description */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color:'#475569' }}>Description</p>
                <div className="rounded-xl p-4 text-sm leading-relaxed whitespace-pre-wrap"
                  style={{ background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.06)', color:'rgba(255,255,255,0.8)' }}>
                  {data?.description}
                </div>
              </div>

              {/* Attachments */}
              {data?.attachments?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color:'#475569' }}>
                    Attachments ({data.attachments.length})
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {data.attachments.map((a,i) => (
                      <a key={i} href={`/uploads/${a.filename}`} target="_blank" rel="noreferrer"
                        className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium"
                        style={{ background:'rgba(58,110,232,0.12)', color:'var(--color-brand-400)', border:'1px solid rgba(58,110,232,0.2)' }}>
                        {a.mimetype==='application/pdf'?'📄':'🖼️'} {a.originalName}
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Transfer history */}
              {data?.transferHistory?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color:'#475569' }}>
                    Transfer History
                  </p>
                  <div className="space-y-2">
                    {data.transferHistory.map((t,i) => (
                      <div key={i} className="flex items-center gap-3 px-4 py-3 rounded-xl text-xs"
                        style={{ background:'rgba(245,158,11,0.07)', border:'1px solid rgba(245,158,11,0.18)' }}>
                        <span style={{ color:'#94a3b8' }}>{t.fromDepartment}</span>
                        <span style={{ color:'#f59e0b' }}>→</span>
                        <span className="font-semibold" style={{ color:'var(--color-brand-400)' }}>{t.toDepartment}</span>
                        <span className="ml-auto" style={{ color:'#475569' }}>{fmtDate(t.transferredAt)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Full Audit Trail Timeline */}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color:'#475569' }}>
                  Full Audit Trail ({trail.length} events)
                </p>
                {trail.length === 0 ? (
                  <p className="text-sm text-center py-4" style={{ color:'#334155' }}>No audit events recorded.</p>
                ) : (
                  <div className="relative">
                    {/* vertical line */}
                    <div className="absolute left-[11px] top-0 bottom-0 w-px" style={{ background:'rgba(255,255,255,0.07)' }}/>
                    <div className="space-y-4">
                      {trail.map((entry, i) => {
                        const meta = ACTION_LABELS[entry.action] || { label: entry.action, color:'#64748b' };
                        return (
                          <div key={i} className="flex gap-4 relative">
                            {/* dot */}
                            <div className="w-6 h-6 rounded-full shrink-0 flex items-center justify-center z-10"
                              style={{ background:`${meta.color}20`, border:`1.5px solid ${meta.color}` }}>
                              <span className="w-2 h-2 rounded-full" style={{ background:meta.color }}/>
                            </div>
                            <div className="flex-1 pb-2">
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className="text-xs font-bold" style={{ color:meta.color }}>{meta.label}</span>
                                <span className="text-xs" style={{ color:'#475569' }}>
                                  {fmtDate(entry.timestamp)} · {fmtTime(entry.timestamp)}
                                </span>
                              </div>
                              <p className="text-xs mt-0.5 font-medium" style={{ color:'#64748b' }}>
                                by {entry.performedByDisplay}
                              </p>
                              {entry.note && (
                                <div className="mt-2 rounded-lg px-3 py-2 text-xs leading-relaxed"
                                  style={{ background:'rgba(255,255,255,0.04)', color:'rgba(255,255,255,0.75)' }}>
                                  {entry.note}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Feedback */}
              {data?.feedback && (
                <div className="rounded-xl p-4"
                  style={{ background:'rgba(34,197,94,0.07)', border:'1px solid rgba(34,197,94,0.2)' }}>
                  <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color:'#22c55e' }}>
                    Employee Feedback
                  </p>
                  <div className="flex items-center gap-2 mb-1">
                    {Array.from({length:5},(_,i)=>(
                      <span key={i} style={{ color: i<data.feedback.rating?'#f59e0b':'#334155' }}>★</span>
                    ))}
                    <span className="text-xs font-bold text-white ml-1">{data.feedback.rating}/5</span>
                  </div>
                  {data.feedback.comments && (
                    <p className="text-sm" style={{ color:'rgba(255,255,255,0.75)' }}>{data.feedback.comments}</p>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 shrink-0" style={{ borderTop:'1px solid rgba(255,255,255,0.07)' }}>
          {/* SRS-50: Show revealed identity card in footer if revealed */}
          {revealedEmployee && (
            <div className="mb-3 rounded-xl px-4 py-3 fade-in-up"
              style={{ background:'rgba(245,158,11,0.07)', border:'1px solid rgba(245,158,11,0.25)' }}>
              <p className="text-xs font-semibold mb-2" style={{ color:'#f59e0b' }}>🔓 De-anonymized Identity (Audit Logged)</p>
              <div className="grid grid-cols-2 gap-2">
                {[
                  ['Full Name',   revealedEmployee.fullName],
                  ['Employee ID', revealedEmployee.employeeId],
                  ['Department',  revealedEmployee.department],
                  ['BPS Grade',   `BPS-${revealedEmployee.bpsGrade}`],
                ].map(([label, val]) => (
                  <div key={label} className="rounded-lg px-3 py-2"
                    style={{ background:'rgba(245,158,11,0.06)', border:'1px solid rgba(245,158,11,0.15)' }}>
                    <p className="text-xs" style={{ color:'#64748b' }}>{label}</p>
                    <p className="text-xs font-semibold" style={{ color:'#fbbf24' }}>{val || '—'}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── SLA Breach Escalation Panel ─────────────────────────────────
               Zero DOM presence unless: Super Admin + daysElapsed > 2 + status === 'Pending'
          ───────────────────────────────────────────────────────────── */}
          {canEscalate && (
            <div className="mb-4 rounded-xl p-4 fade-in-up"
              style={{
                border:     '1px solid rgba(239,68,68,0.35)',
                background: 'rgba(239,68,68,0.06)',
              }}>

              {/* Panel heading with live day badge */}
              <div className="flex items-center gap-2 mb-3">
                <svg className="w-4 h-4 shrink-0" fill="none" stroke="#ef4444" strokeWidth={2.2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round"
                    d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01"/>
                </svg>
                <p className="text-xs font-bold flex-1" style={{ color:'#ef4444' }}>
                  SLA Breach — Escalation Required
                </p>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full"
                  style={{ background:'rgba(239,68,68,0.15)', color:'#fca5a5', border:'1px solid rgba(239,68,68,0.3)' }}>
                  {daysElapsed}d elapsed
                </span>
              </div>

              {/* Reason textarea */}
              <textarea
                id="escalation-note-input"
                rows={3}
                className="w-full rounded-lg p-2 text-sm resize-none leading-relaxed outline-none transition-all"
                placeholder="State escalation reason — e.g. ticket stagnant for 7+ days without administrative action…"
                value={escalationNote}
                onChange={(e) => setEscalationNote(e.target.value)}
                maxLength={300}
                style={{
                  background:  'rgba(15,23,42,0.9)',
                  border:      `1px solid ${ escalationNote.trim() ? 'rgba(239,68,68,0.5)' : 'rgba(100,116,139,0.35)' }`,
                  color:       '#f1f5f9',
                  marginTop:   '0.5rem',
                }}
                onFocus={(e)  => { e.currentTarget.style.borderColor='rgba(239,68,68,0.65)'; e.currentTarget.style.boxShadow='0 0 0 2px rgba(239,68,68,0.15)'; }}
                onBlur={(e)   => { e.currentTarget.style.borderColor= escalationNote.trim() ? 'rgba(239,68,68,0.5)' : 'rgba(100,116,139,0.35)'; e.currentTarget.style.boxShadow='none'; }}
              />
              <div className="flex items-center justify-between mt-1 mb-3">
                <span className="text-xs" style={{ color:'#ef4444' }}>
                  {escalationNote.trim() ? '' : 'Justification required'}
                </span>
                <span className="text-xs" style={{ color:'#475569' }}>{escalationNote.length}/300</span>
              </div>

              {/* Dispatch button */}
              <div className="flex justify-end">
                <button
                  id="dispatch-escalation-btn"
                  type="button"
                  onClick={handleEscalate}
                  disabled={escalating || !escalationNote.trim()}
                  className={[
                    'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold shadow-sm transition-all',
                    'bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100',
                    'dark:bg-red-950/30 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/50',
                    (escalating || !escalationNote.trim()) ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
                  ].join(' ')}
                >
                  {escalating ? (
                    <><span className="spinner" style={{ width:12, height:12 }}/>Dispatching…</>
                  ) : (
                    <>
                      {/* ShieldAlert icon */}
                      <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01"/>
                      </svg>
                      Trigger Escalation
                      <span className="ml-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-black
                        bg-amber-100 text-amber-900 border border-amber-200
                        dark:bg-red-900/40 dark:text-red-300 dark:border-red-800/60">
                        {daysElapsed}d
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          <button onClick={onClose} className="w-full py-2 rounded-xl text-sm font-semibold transition-colors"
            style={{ background:'rgba(255,255,255,0.06)', color:'#94a3b8', border:'1px solid rgba(255,255,255,0.1)' }}
            onMouseEnter={e=>e.currentTarget.style.background='rgba(255,255,255,0.1)'}
            onMouseLeave={e=>e.currentTarget.style.background='rgba(255,255,255,0.06)'}>
            Close
          </button>
        </div>
      </div>

      {/* SRS-49: Justification Modal — nested above AuditModal */}
      {showJustify && (
        <JustificationModal
          onConfirm={handleReveal}
          onClose={() => setShowJustify(false)}
          loading={revealing}
        />
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   Complaints History Page (Super Admin)
══════════════════════════════════════════════════════════════ */
export default function ComplaintsHistory() {
  const [all, setAll]         = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch]   = useState('');
  const [deptF, setDeptF]     = useState('');
  const [statusF, setStatusF] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const { departments, loading: deptsLoading } = useDepartments();

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAllComplaints();
      setAll(res.data.data.complaints || []);
    } catch { toast.error('Failed to load complaints'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  /* ── Client-side filter ─────────────────────────────────── */
  const filtered = all.filter(c => {
    const q = search.trim().toLowerCase();
    const matchSearch = !q
      || c.ticketNumber?.toLowerCase().includes(q)
      || c.title?.toLowerCase().includes(q)
      || (!c.isPrivate && c.submittedBy?.fullName?.toLowerCase().includes(q));
    const matchDept   = !deptF   || c.assignedDepartment === deptF;
    const matchStatus = !statusF || c.status === statusF;
    return matchSearch && matchDept && matchStatus;
  });

  const hasFilters = search || deptF || statusF;

  /* ── Summary counts ─────────────────────────────────────── */
  const counts = {
    total:    all.length,
    pending:  all.filter(c=>c.status==='Pending').length,
    resolved: all.filter(c=>['Resolved','Closed'].includes(c.status)).length,
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 fade-in-up">

        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Complaints History</h1>
            <p className="text-sm mt-1" style={{ color:'#475569' }}>
              Complete audit log of all grievances across all departments.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            {[
              { label:'Total',    val:counts.total,    color:'#5992ff'  },
              { label:'Pending',  val:counts.pending,  color:'#f59e0b'  },
              { label:'Resolved', val:counts.resolved, color:'#22c55e'  },
            ].map(s=>(
              <div key={s.label} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full"
                style={{ background:`${s.color}18`, border:`1px solid ${s.color}40` }}>
                <span className="w-1.5 h-1.5 rounded-full" style={{ background:s.color }}/>
                <span className="font-semibold" style={{ color:s.color }}>{loading?'—':s.val}</span>
                <span style={{ color:'#475569' }}>{s.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-3">
          {/* Search */}
          <div className="relative flex-1 min-w-[200px]">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color:'#475569' }}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
              </svg>
            </span>
            <input type="text" placeholder="Search by ticket ID, subject, or employee name…"
              value={search} onChange={e=>setSearch(e.target.value)} className="cda-input has-icon text-sm"/>
          </div>

          {/* Dept filter */}
          <select value={deptF} onChange={e=>setDeptF(e.target.value)}
            className="cda-input text-sm" style={{ width:175, appearance:'none' }}>
            <option value="" style={{ background:'#1a2540' }}>
              {deptsLoading ? 'Loading…' : 'All Departments'}
            </option>
            {departments.map(d=><option key={d} value={d} style={{ background:'#1a2540' }}>{d}</option>)}
          </select>

          {/* Status filter */}
          <select value={statusF} onChange={e=>setStatusF(e.target.value)}
            className="cda-input text-sm" style={{ width:155, appearance:'none' }}>
            <option value="" style={{ background:'#1a2540' }}>All Statuses</option>
            {STATUSES.map(s=><option key={s} value={s} style={{ background:'#1a2540' }}>{s}</option>)}
          </select>

          {hasFilters && (
            <button onClick={()=>{ setSearch(''); setDeptF(''); setStatusF(''); }}
              className="px-4 py-2 rounded-xl text-xs font-semibold transition-colors"
              style={{ background:'rgba(239,68,68,0.1)', color:'#ef4444', border:'1px solid rgba(239,68,68,0.2)' }}
              onMouseEnter={e=>e.currentTarget.style.background='rgba(239,68,68,0.2)'}
              onMouseLeave={e=>e.currentTarget.style.background='rgba(239,68,68,0.1)'}>
              ✕ Clear
            </button>
          )}

          <button onClick={fetch} className="p-2 rounded-lg" style={{ color:'#64748b' }}
            onMouseEnter={e=>e.currentTarget.style.background='rgba(255,255,255,0.06)'}
            onMouseLeave={e=>e.currentTarget.style.background='transparent'} title="Refresh">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
            </svg>
          </button>
        </div>

        {/* Results label */}
        {hasFilters && !loading && (
          <p className="text-xs" style={{ color:'#475569' }}>
            Showing <strong className="text-white">{filtered.length}</strong> of {all.length} complaints
          </p>
        )}

        {/* Table */}
        <div className="rounded-2xl overflow-hidden backdrop-blur-md"
          style={{ border:'1px solid rgba(255,255,255,0.08)', background:'rgba(255,255,255,0.04)' }}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom:'1px solid rgba(255,255,255,0.07)' }}>
                  {['Ticket ID','Employee','Subject','Department','Status','Date',''].map(h=>(
                    <th key={h} className="text-left px-5 py-4 text-xs font-semibold uppercase tracking-wider"
                      style={{ color:'#475569' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading
                  ? [1,2,3,4,5,6].map(i=>(
                    <tr key={i}>{[90,120,180,100,90,80,60].map((w,j)=>(
                      <td key={j} className="px-5 py-4">
                        <div className="h-4 rounded-lg animate-pulse" style={{ width:w, background:'rgba(255,255,255,0.06)' }}/>
                      </td>
                    ))}</tr>
                  ))
                  : filtered.length === 0
                  ? (
                    <tr><td colSpan={7} className="text-center py-16">
                      <div className="flex flex-col items-center gap-3">
                        <svg className="w-12 h-12" style={{ color:'#1e3170' }} fill="none" stroke="currentColor" strokeWidth={1.2} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                        </svg>
                        <p className="font-semibold text-white">
                          {hasFilters ? 'No complaints match your filters' : 'No complaints yet'}
                        </p>
                        {hasFilters && (
                          <button onClick={()=>{ setSearch(''); setDeptF(''); setStatusF(''); }}
                            className="text-xs font-semibold px-4 py-2 rounded-xl"
                            style={{ background:'rgba(58,110,232,0.1)', color:'var(--color-brand-400)', border:'1px solid rgba(58,110,232,0.2)' }}>
                            Clear filters
                          </button>
                        )}
                      </div>
                    </td></tr>
                  )
                  : filtered.map((c, idx) => {
                    const employee = c.isPrivate
                      ? null
                      : (c.submittedBy?.fullName || '—');

                    return (
                      <tr key={c._id}
                        className="cursor-pointer transition-colors"
                        onClick={() => setSelectedId(c._id)}
                        style={{ borderBottom: idx<filtered.length-1?'1px solid rgba(255,255,255,0.04)':'none' }}
                        onMouseEnter={e=>e.currentTarget.style.background='rgba(255,255,255,0.04)'}
                        onMouseLeave={e=>e.currentTarget.style.background='transparent'}>

                        {/* Ticket ID */}
                        <td className="px-5 py-4">
                          <span className="font-mono text-xs font-bold" style={{ color:'var(--color-brand-400)' }}>
                            #{c.ticketNumber}
                          </span>
                        </td>

                        {/* Employee */}
                        <td className="px-5 py-4">
                          {c.isPrivate ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full"
                              style={{ background:'rgba(168,85,247,0.13)', color:'#c084fc' }}>
                              🔒 Anonymous
                            </span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                                style={{ background:'var(--color-brand-700)', color:'var(--color-brand-300)' }}>
                                {employee?.charAt(0) || '?'}
                              </div>
                              <div>
                                <p className="text-xs font-semibold text-white">{employee}</p>
                                {c.submittedBy?.employeeId && (
                                  <p className="text-xs" style={{ color:'#475569' }}>{c.submittedBy.employeeId}</p>
                                )}
                              </div>
                            </div>
                          )}
                        </td>

                        {/* Subject */}
                        <td className="px-5 py-4 max-w-[200px]">
                          <p className="font-medium text-white truncate">{c.title}</p>
                          <p className="text-xs mt-0.5" style={{ color:'#475569' }}>{c.category}</p>
                        </td>

                        {/* Department */}
                        <td className="px-5 py-4">
                          <span className="text-xs font-semibold px-2.5 py-1 rounded-lg"
                            style={{ background:'rgba(58,110,232,0.1)', color:'var(--color-brand-300)', border:'1px solid rgba(58,110,232,0.18)' }}>
                            {c.assignedDepartment}
                          </span>
                        </td>

                        {/* Status + SLA breach pip */}
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2 flex-wrap">
                            <StatusBadge status={c.status}/>
                            {/* SLA breach indicator: > 2 days elapsed AND still Pending */}
                            {(() => {
                              const dt = Math.abs(new Date() - new Date(c.createdAt));
                              const days = Math.ceil(dt / (1000 * 60 * 60 * 24));
                              return days > 2 && c.status === 'Pending' ? (
                                <span
                                  title={`SLA Breach — ${days} days elapsed, still Pending`}
                                  className="inline-flex items-center gap-1 text-[10px] font-black px-1.5 py-0.5 rounded-full"
                                  style={{ background:'rgba(239,68,68,0.15)', color:'#fca5a5', border:'1px solid rgba(239,68,68,0.3)' }}
                                >
                                  <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01"/>
                                  </svg>
                                  {days}d
                                </span>
                              ) : null;
                            })()}
                          </div>
                        </td>

                        {/* Date */}
                        <td className="px-5 py-4 text-xs" style={{ color:'#64748b' }}>
                          {fmtDate(c.createdAt)}
                        </td>

                        {/* View */}
                        <td className="px-5 py-4">
                          <span className="text-xs font-semibold" style={{ color:'var(--color-brand-400)' }}>View →</span>
                        </td>
                      </tr>
                    );
                  })
                }
              </tbody>
            </table>
          </div>

          {/* Footer */}
          {!loading && filtered.length > 0 && (
            <div className="px-5 py-3 flex items-center justify-between text-xs"
              style={{ borderTop:'1px solid rgba(255,255,255,0.05)', color:'#475569' }}>
              <span>Showing {filtered.length} of {all.length} records</span>
              <span className="italic">Click any row to view the full audit trail</span>
            </div>
          )}
        </div>
      </div>

      {/* Audit Trail Modal */}
      {selectedId && (
        <AuditModal complaintId={selectedId} onClose={() => setSelectedId(null)}/>
      )}
    </DashboardLayout>
  );
}
