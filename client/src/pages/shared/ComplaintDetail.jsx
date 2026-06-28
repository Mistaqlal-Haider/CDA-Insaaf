import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import useAuthStore from '../../store/authStore';
import { getComplaint, revealIdentity, submitFeedback, escalateComplaint } from '../../api/complaintApi';
import PrintResolutionSummary from '../../components/ui/PrintResolutionSummary';

/* ── Helpers ───────────────────────────────────────────────────────── */
const fmtDate = (d) => d
  ? new Date(d).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })
  : '—';
const fmtDateTime = (d) => d
  ? new Date(d).toLocaleString('en-PK', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  : '—';

/* ── Status config ─────────────────────────────────────────────────── */
const STATUS_MAP = {
  'Pending':      { bg: 'rgba(245,158,11,0.13)',  color: '#f59e0b',  dot: '#f59e0b'  },
  'Under Review': { bg: 'rgba(58,110,232,0.13)',  color: '#5992ff',  dot: '#5992ff'  },
  'In-Progress':  { bg: 'rgba(168,85,247,0.13)',  color: '#c084fc',  dot: '#c084fc'  },
  'Resolved':     { bg: 'rgba(34,197,94,0.13)',   color: '#22c55e',  dot: '#22c55e'  },
  'Closed':       { bg: 'rgba(100,116,139,0.18)', color: '#94a3b8',  dot: '#94a3b8'  },
};

function StatusBadge({ status }) {
  const s = STATUS_MAP[status] || { bg: 'rgba(255,255,255,0.08)', color: '#94a3b8', dot: '#94a3b8' };
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full"
      style={{ background: s.bg, color: s.color }}>
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: s.dot }} />
      {status}
    </span>
  );
}

/* ── Audit action config ────────────────────────────────────────────── */
const ACTION_MAP = {
  SUBMITTED:         { icon: '📝', label: 'Submitted',        color: '#5992ff' },
  STATUS_CHANGED:    { icon: '🔄', label: 'Status Updated',   color: '#f59e0b' },
  TRANSFERRED:       { icon: '↗️',  label: 'Transferred',      color: '#c084fc' },
  COMMENT_ADDED:     { icon: '💬', label: 'Comment',          color: '#22c55e' },
  IDENTITY_REVEALED: { icon: '🔓', label: 'Identity Revealed',color: '#ef4444' },
  FEEDBACK_GIVEN:    { icon: '⭐', label: 'Feedback',         color: '#f59e0b' },
  ESCALATED:         { icon: '⚠️', label: 'Super Admin Escalation', color: '#ef4444' },
};

/* ══════════════════════════════════════════════════════════════════
   SRS-49: Justification Modal
   Confirm button stays disabled until textarea has text.
══════════════════════════════════════════════════════════════════ */
function JustificationModal({ onConfirm, onClose, loading }) {
  const [text, setText] = useState('');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 backdrop-blur-sm" style={{ background: 'rgba(0,0,0,0.75)' }}
        onClick={onClose} />

      <div className="relative w-full max-w-md rounded-2xl fade-in-up overflow-hidden"
        style={{ background: 'var(--theme-surface)', border: '1px solid rgba(239,68,68,0.25)' }}>

        {/* Modal header */}
        <div className="p-6 pb-0">
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.25)' }}>
              <span className="text-lg">🔓</span>
            </div>
            <div>
              <h3 className="font-bold text-base" style={{ color: 'var(--theme-text)' }}>
                Reveal Whistleblower Identity
              </h3>
              <p className="text-xs mt-0.5" style={{ color: '#ef4444' }}>
                This action is permanent and immutably logged
              </p>
            </div>
          </div>
        </div>

        {/* Warning banner */}
        <div className="mx-6 mt-4 rounded-xl p-3"
          style={{ background: 'rgba(239,68,68,0.07)', border: '1px solid rgba(239,68,68,0.18)' }}>
          <p className="text-xs leading-relaxed" style={{ color: '#fca5a5' }}>
            You are about to de-anonymize a protected whistleblower submission. This reveal — including
            your justification, timestamp, and Super Admin ID — will be permanently recorded in the
            immutable audit trail and cannot be undone.
          </p>
        </div>

        {/* Justification input */}
        <div className="p-6">
          <label className="block text-sm font-semibold mb-2" style={{ color: 'var(--theme-text)' }}
            htmlFor="justification-input">
            Formal Justification <span style={{ color: '#ef4444' }}>*</span>
          </label>
          <textarea
            id="justification-input"
            rows={4}
            className="cda-input text-sm resize-none leading-relaxed"
            placeholder="State the legal, regulatory, or administrative grounds for this identity reveal…"
            value={text}
            onChange={(e) => setText(e.target.value)}
            autoFocus
          />
          {text.trim().length > 0 && text.trim().length < 20 && (
            <p className="text-xs mt-1.5" style={{ color: '#f59e0b' }}>
              Please provide at least 20 characters for a meaningful justification.
            </p>
          )}
          <p className="text-xs mt-1 text-right" style={{ color: 'var(--theme-text-muted)' }}>
            {text.length} chars
          </p>

          {/* Action buttons */}
          <div className="flex gap-3 mt-4">
            <button
              onClick={onClose}
              disabled={loading}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all"
              style={{
                background: 'var(--theme-card)',
                color: 'var(--theme-text-muted)',
                border: '1px solid var(--theme-border)',
              }}>
              Cancel
            </button>
            <button
              id="reveal-confirm-btn"
              onClick={() => onConfirm(text.trim())}
              /* SRS-49: stays disabled until text is provided */
              disabled={text.trim().length < 20 || loading}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all"
              style={{
                background: text.trim().length >= 20 && !loading
                  ? 'linear-gradient(135deg,#dc2626,#ef4444)'
                  : 'rgba(239,68,68,0.25)',
                color: text.trim().length >= 20 && !loading ? '#fff' : 'rgba(239,68,68,0.5)',
                cursor: text.trim().length >= 20 && !loading ? 'pointer' : 'not-allowed',
                border: '1px solid rgba(239,68,68,0.3)',
              }}>
              {loading ? 'Processing…' : '🔓 Confirm Reveal'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   Revealed Identity Card (shown after successful reveal)
══════════════════════════════════════════════════════════════════ */
function RevealedIdentityCard({ employee }) {
  return (
    <div className="rounded-2xl p-5 mt-4 fade-in-up"
      style={{ background: 'rgba(239,68,68,0.07)', border: '1px solid rgba(239,68,68,0.25)' }}>
      <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: '#ef4444' }}>
        🔓 De-anonymized Identity (Audit Logged)
      </p>
      <div className="grid grid-cols-2 gap-3">
        {[
          { label: 'Full Name',    value: employee.fullName },
          { label: 'Employee ID',  value: employee.employeeId },
          { label: 'Department',   value: employee.department },
          { label: 'BPS Grade',    value: `BPS-${employee.bpsGrade}` },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-xl p-3"
            style={{ background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.12)' }}>
            <p className="text-xs mb-0.5" style={{ color: '#94a3b8' }}>{label}</p>
            <p className="text-sm font-semibold" style={{ color: '#fca5a5' }}>{value || '—'}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   EscalateModal
   Super Admin enters an optional reason, confirms the escalation.
   Parent handles the API call via onConfirm(reason).
══════════════════════════════════════════════════════════════════ */
function EscalateModal({ ticketNumber, onConfirm, onClose, loading }) {
  const [reason, setReason] = useState('');
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 backdrop-blur-sm"
        style={{ background: 'rgba(0,0,0,0.75)' }}
        onClick={onClose} />

      <div className="relative w-full max-w-md rounded-2xl fade-in-up overflow-hidden"
        style={{ background: 'var(--theme-surface)', border: '1px solid rgba(239,68,68,0.3)' }}>

        {/* Header */}
        <div className="p-6 pb-0">
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.25)' }}>
              <span className="text-lg">⚠️</span>
            </div>
            <div>
              <h3 className="font-bold text-base" style={{ color: 'var(--theme-text)' }}>
                Escalate Ticket
              </h3>
              <p className="text-xs mt-0.5" style={{ color: '#ef4444' }}>
                #{ticketNumber} · This action is permanently logged in the audit trail
              </p>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-6">
          <label className="text-xs font-semibold uppercase tracking-wider block mb-2"
            style={{ color: 'var(--theme-text-muted)' }}
            htmlFor="escalate-reason">
            Escalation Reason <span style={{ color: '#ef4444' }}>*</span>
          </label>
          <textarea
            id="escalate-reason"
            className="cda-input text-sm resize-none leading-relaxed"
            rows={3}
            placeholder="e.g. Ticket has been pending without action for 7 days…"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={300}
          />
          <p className="text-right text-xs mt-1" style={{ color: 'var(--theme-text-muted)' }}>
            {reason.length}/300
          </p>

          {/* Info strip */}
          <div className="mt-3 rounded-xl px-4 py-3 text-xs leading-relaxed"
            style={{
              background: 'rgba(239,68,68,0.06)',
              border: '1px solid rgba(239,68,68,0.18)',
              color: '#fca5a5',
            }}>
            The assigned Department Head will receive an <strong>instant high-priority
            notification</strong> on their dashboard. The action will be timestamped
            and permanently recorded in the audit trail.
          </div>

          {/* Actions */}
          <div className="flex gap-3 mt-5">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold transition-all"
              style={{ background: 'rgba(255,255,255,0.06)', color: 'var(--theme-text-muted)', border: '1px solid var(--theme-border)' }}>
              Cancel
            </button>
            <button
              id="confirm-escalate-btn"
              type="button"
              onClick={() => onConfirm(reason)}
              disabled={loading || !reason.trim()}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition-all"
              style={{
                background: (loading || !reason.trim()) ? 'rgba(239,68,68,0.3)' : 'linear-gradient(135deg,#ef4444,#dc2626)',
                color: (loading || !reason.trim()) ? 'rgba(255,255,255,0.4)' : '#fff',
                cursor: (loading || !reason.trim()) ? 'not-allowed' : 'pointer',
                boxShadow: (loading || !reason.trim()) ? 'none' : '0 4px 16px rgba(239,68,68,0.35)',
              }}>
              {loading
                ? <><span className="spinner" style={{ width: 14, height: 14 }} />Escalating…</>
                : <>⚠️ Confirm Escalation</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   SRS-77, SRS-78: Resolution Feedback Card
   Shows after a grievance reaches 'Resolved' status.
   - Employee (owner only): interactive star rating + textarea
   - Feedback already submitted: read-only history view
   - All other roles: hidden (restrictTo('Employee') on the API too)
══════════════════════════════════════════════════════════════════ */
function FeedbackCard({ complaint, onFeedbackSubmitted }) {
  const [hoveredStar, setHoveredStar] = useState(0);
  const [rating,      setRating]      = useState(0);
  const [comments,    setComments]    = useState('');
  const [submitting,  setSubmitting]  = useState(false);

  /* ── Already submitted — read-only view ─────────────────────── */
  if (complaint.feedback) {
    const { rating: r, comments: c, submittedAt } = complaint.feedback;
    return (
      <div className="rounded-2xl p-6 fade-in-up"
        style={{ background: 'var(--theme-card)', border: '1px solid rgba(34,197,94,0.2)' }}>
        <div className="flex items-center justify-between mb-4">
          <p className="text-xs font-semibold uppercase tracking-wider"
            style={{ color: 'var(--theme-text-muted)' }}>
            Your Feedback
          </p>
          <span className="text-xs font-medium px-2 py-0.5 rounded-full"
            style={{ background: 'rgba(34,197,94,0.12)', color: '#22c55e', border: '1px solid rgba(34,197,94,0.25)' }}>
            ✓ Submitted
          </span>
        </div>

        {/* Star display */}
        <div className="flex items-center gap-1 mb-3">
          {[1,2,3,4,5].map((s) => (
            <span key={s} className="text-2xl select-none"
              style={{ color: s <= r ? '#f59e0b' : 'var(--theme-border)' }}>
              ★
            </span>
          ))}
          <span className="ml-2 text-sm font-bold" style={{ color: '#f59e0b' }}>
            {r}/5
          </span>
          <span className="ml-auto text-xs" style={{ color: 'var(--theme-text-muted)' }}>
            {submittedAt
              ? new Date(submittedAt).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })
              : '—'}
          </span>
        </div>

        {c && (
          <p className="text-sm leading-relaxed rounded-xl px-4 py-3 mt-2"
            style={{
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid var(--theme-border)',
              color: 'var(--theme-text)',
            }}>
            "{c}"
          </p>
        )}
      </div>
    );
  }

  /* ── Interactive form ───────────────────────────────────────── */
  const STAR_LABELS = ['', 'Poor', 'Fair', 'Good', 'Very Good', 'Excellent'];

  const handleSubmit = async () => {
    if (rating === 0) { toast('Please select a star rating before submitting.', { icon: '⭐' }); return; }
    setSubmitting(true);
    try {
      await submitFeedback(complaint._id, { rating, comments: comments.trim() });
      toast.success('Feedback submitted — thank you!');
      onFeedbackSubmitted(); // re-fetch to show read-only view
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to submit feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl p-6 fade-in-up"
      style={{ background: 'var(--theme-card)', border: '1px solid var(--theme-border)' }}>

      {/* Header */}
      <div className="flex items-center gap-3 mb-5">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
          style={{ background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.25)' }}>
          <span className="text-base">⭐</span>
        </div>
        <div>
          <p className="text-sm font-bold" style={{ color: 'var(--theme-text)' }}>
            Rate Your Experience
          </p>
          <p className="text-xs" style={{ color: 'var(--theme-text-muted)' }}>
            Help us improve — your feedback is recorded permanently
          </p>
        </div>
      </div>

      {/* ── 5-Star interactive row ───────────────────────────── */}
      <div className="mb-5">
        <p className="text-xs font-semibold uppercase tracking-wider mb-3"
          style={{ color: 'var(--theme-text-muted)' }}>Satisfaction Rating *</p>
        <div className="flex items-center gap-2">
          {[1,2,3,4,5].map((star) => {
            const active = star <= (hoveredStar || rating);
            return (
              <button
                key={star}
                id={`feedback-star-${star}`}
                type="button"
                onClick={() => setRating(star)}
                onMouseEnter={() => setHoveredStar(star)}
                onMouseLeave={() => setHoveredStar(0)}
                className="text-3xl transition-transform duration-100 select-none focus:outline-none"
                style={{
                  color: active ? '#f59e0b' : 'rgba(148,163,184,0.3)',
                  transform: hoveredStar === star ? 'scale(1.25)' : 'scale(1)',
                  cursor: 'pointer',
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  lineHeight: 1,
                }}
                title={`Rate ${star} out of 5`}
              >
                ★
              </button>
            );
          })}

          {/* Label next to stars */}
          {(hoveredStar || rating) > 0 && (
            <span className="ml-2 text-sm font-semibold transition-all"
              style={{ color: '#f59e0b' }}>
              {STAR_LABELS[hoveredStar || rating]}
            </span>
          )}
        </div>
      </div>

      {/* ── Comments textarea ────────────────────────────────── */}
      <div className="mb-5">
        <label className="text-xs font-semibold uppercase tracking-wider block mb-2"
          style={{ color: 'var(--theme-text-muted)' }}
          htmlFor="feedback-comments">
          Additional Comments (Optional)
        </label>
        <textarea
          id="feedback-comments"
          rows={3}
          className="cda-input text-sm resize-none leading-relaxed"
          placeholder="Share any additional thoughts about the resolution process…"
          value={comments}
          onChange={(e) => setComments(e.target.value)}
          maxLength={500}
        />
        <p className="text-right text-xs mt-1" style={{ color: 'var(--theme-text-muted)' }}>
          {comments.length}/500
        </p>
      </div>

      {/* ── Submit button ─────────────────────────────────────── */}
      <button
        id="submit-feedback-btn"
        type="button"
        onClick={handleSubmit}
        disabled={submitting || rating === 0}
        className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all"
        style={{
          background: rating > 0 && !submitting
            ? 'linear-gradient(135deg,var(--color-brand-600),var(--color-brand-500))'
            : 'rgba(58,110,232,0.25)',
          color: rating > 0 && !submitting ? '#fff' : 'rgba(255,255,255,0.4)',
          cursor: rating > 0 && !submitting ? 'pointer' : 'not-allowed',
          boxShadow: rating > 0 && !submitting ? '0 4px 16px rgba(58,110,232,0.3)' : 'none',
        }}
      >
        {submitting ? (
          <><span className="spinner" style={{ width: 14, height: 14 }} />Submitting…</>
        ) : (
          <>⭐ Submit Feedback</>
        )}
      </button>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════════
   Main ComplaintDetail Page — SRS-48 to SRS-50, SRS-70
══════════════════════════════════════════════════════════════════ */
export default function ComplaintDetail() {
  const { id }      = useParams();
  const navigate    = useNavigate();
  const { user }    = useAuthStore();
  const printRef    = useRef(null);

  const [complaint,       setComplaint]       = useState(null);
  const [loading,         setLoading]         = useState(true);
  const [showRevealModal, setShowRevealModal] = useState(false);
  const [revealing,       setRevealing]       = useState(false);
  const [revealedEmployee,setRevealedEmployee]= useState(null); // SRS-49: result
  const [showEscalateModal,setShowEscalateModal] = useState(false);
  const [escalating,       setEscalating]        = useState(false);

  /* ── SRS-78: Trigger browser print dialog ────────────────────── */
  const handlePrint = () => window.print();

  /* ── Fetch complaint ─────────────────────────────────────────── */
  const fetchComplaint = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getComplaint(id);
      setComplaint(res.data.data.complaint);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load complaint');
      navigate(-1);
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => { fetchComplaint(); }, [fetchComplaint]);

  /* ── Handle escalation confirm ──────────────────────────────── */
  const handleEscalate = async (reason) => {
    setEscalating(true);
    try {
      const res = await escalateComplaint(id, { reason });
      const { notifiedAdmins } = res.data.data;
      setShowEscalateModal(false);
      toast.success(
        notifiedAdmins.length > 0
          ? `Escalated — ${notifiedAdmins.join(', ')} alerted in real-time.`
          : 'Escalated and logged. No active dept admin found to notify.',
        { duration: 5000 }
      );
      await fetchComplaint(); // refresh audit trail
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Escalation failed.');
    } finally {
      setEscalating(false);
    }
  };

  /* ── SRS-49: Handle confirm from modal ──────────────────────── */
  const handleReveal = async (justification) => {
    setRevealing(true);
    try {
      const res = await revealIdentity(id, { justification });
      setRevealedEmployee(res.data.data.employee);
      setShowRevealModal(false);
      toast.success('Identity revealed and permanently logged.');
      // Re-fetch to show updated audit trail entry
      await fetchComplaint();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reveal identity');
    } finally {
      setRevealing(false);
    }
  };

  /* ── Loading skeleton ────────────────────────────────────────── */
  if (loading) {
    return (
      <DashboardLayout>
        <div className="max-w-3xl mx-auto space-y-4 fade-in-up">
          {[200, 300, 400].map((h, i) => (
            <div key={i} className="rounded-2xl animate-pulse" style={{ height: h, background: 'rgba(255,255,255,0.04)' }} />
          ))}
        </div>
      </DashboardLayout>
    );
  }

  if (!complaint) return null;

  const isSuperAdmin = user?.role === 'Super Admin';
  const isAnonymous  = complaint.isPrivate;
  const submitter    = complaint.submittedBy;

  /* ── SLA Breach Escalation: days elapsed since submission ───── */
  const diffTime    = Math.abs(new Date() - new Date(complaint.createdAt));
  const daysElapsed = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  // canEscalate: Super Admin only, strictly > 2 days old, AND still exactly 'Pending'
  const canEscalate = isSuperAdmin && daysElapsed > 2 && complaint.status === 'Pending';

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto space-y-6 fade-in-up">

        {/* ── Back button ─────────────────────────────────────── */}
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-sm font-medium transition-colors"
          style={{ color: 'var(--theme-text-muted)' }}
          onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--theme-text)')}
          onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--theme-text-muted)')}>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          Back
        </button>

        {/* ── Ticket header card ───────────────────────────────── */}
        <div className="rounded-2xl p-6 theme-surface"
          style={{ background: 'var(--theme-card)', border: '1px solid var(--theme-border)' }}>

          {/* Top meta row */}
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg"
              style={{ background: 'rgba(58,110,232,0.12)', color: 'var(--color-brand-400)', border: '1px solid rgba(58,110,232,0.2)' }}>
              #{complaint.ticketNumber}
            </span>
            <StatusBadge status={complaint.status} />
            {isAnonymous && (
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full"
                style={{ background: 'rgba(168,85,247,0.12)', color: '#c084fc', border: '1px solid rgba(168,85,247,0.2)' }}>
                🔒 Anonymous
              </span>
            )}

            {/* ── SRS-78: Print Summary button — Resolved tickets only ── */}
            {complaint.status === 'Resolved' && (
              <button
                id="print-resolution-btn"
                onClick={handlePrint}
                className="ml-auto flex items-center gap-2 px-4 py-1.5 rounded-xl text-xs font-semibold transition-all"
                style={{
                  background: 'rgba(21,128,61,0.1)',
                  color: '#15803d',
                  border: '1px solid rgba(21,128,61,0.25)',
                }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(21,128,61,0.18)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(21,128,61,0.1)'; }}
                title="Generate Official Resolution Summary"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                </svg>
                Print Summary
              </button>
            )}

            {/* ── SLA Breach Escalation — visible only when daysElapsed > 2 AND status === 'Pending' ── */}
            {canEscalate && (
              <button
                id="escalate-ticket-btn"
                onClick={() => setShowEscalateModal(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold shadow-sm transition-all
                  bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100
                  dark:bg-red-950/30 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/50"
                title={`SLA Breach — ${daysElapsed} days elapsed · Ticket still Pending · Escalate to Department Head`}
              >
                {/* ShieldAlert icon (Lucide-style SVG) */}
                <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01" />
                </svg>
                Trigger Escalation
                <span className="ml-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-black
                  bg-amber-100 text-amber-900 border border-amber-200
                  dark:bg-red-900/40 dark:text-red-300 dark:border-red-800/60">
                  {daysElapsed}d
                </span>
              </button>
            )}
          </div>

          <h1 className="text-xl font-bold mb-1" style={{ color: 'var(--theme-text)' }}>
            {complaint.title}
          </h1>
          <p className="text-sm" style={{ color: 'var(--theme-text-muted)' }}>
            {complaint.category} · Routed to <strong style={{ color: 'var(--theme-text)' }}>{complaint.assignedDepartment}</strong>
            {' '}· Filed {fmtDate(complaint.createdAt)}
          </p>

          {/* ── SRS-48: Submitter block ─────────────────────── */}
          <div className="mt-4 pt-4" style={{ borderTop: '1px solid var(--theme-border)' }}>
            <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--theme-text-muted)' }}>
              Submitted By
            </p>

            {isAnonymous && !revealedEmployee ? (
              /* Anonymous — show hash + SRS-48 Reveal button for Super Admin only */
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full flex items-center justify-center text-sm"
                    style={{ background: 'rgba(168,85,247,0.15)', color: '#c084fc' }}>
                    🔒
                  </div>
                  <div>
                    <p className="text-sm font-semibold font-mono" style={{ color: '#c084fc' }}>
                      {submitter?.hashId || complaint.hashId}
                    </p>
                    <p className="text-xs" style={{ color: 'var(--theme-text-muted)' }}>
                      Whistleblower — identity protected
                    </p>
                  </div>
                </div>

                {/* SRS-48: Only render for Super Admin */}
                {isSuperAdmin && (
                  <button
                    id="reveal-identity-btn"
                    onClick={() => setShowRevealModal(true)}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all"
                    style={{
                      background: 'rgba(239,68,68,0.1)',
                      color: '#ef4444',
                      border: '1px solid rgba(239,68,68,0.25)',
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(239,68,68,0.2)'; }}
                    onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(239,68,68,0.1)'; }}>
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                    Reveal Identity
                  </button>
                )}
              </div>
            ) : revealedEmployee ? (
              /* Revealed — show de-anonymized employee card */
              <RevealedIdentityCard employee={revealedEmployee} />
            ) : (
              /* Not anonymous — show real identity */
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                  style={{ background: 'linear-gradient(135deg,var(--color-brand-600),var(--color-brand-400))' }}>
                  {submitter?.fullName?.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase() || '?'}
                </div>
                <div>
                  <p className="text-sm font-semibold" style={{ color: 'var(--theme-text)' }}>
                    {submitter?.fullName}
                  </p>
                  <p className="text-xs" style={{ color: 'var(--theme-text-muted)' }}>
                    {submitter?.employeeId} · {submitter?.department} · BPS-{submitter?.bpsGrade}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ── Description ─────────────────────────────────────── */}
        <div className="rounded-2xl p-6 theme-surface"
          style={{ background: 'var(--theme-card)', border: '1px solid var(--theme-border)' }}>
          <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: 'var(--theme-text-muted)' }}>
            Description
          </p>
          <p className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: 'var(--theme-text)' }}>
            {complaint.description}
          </p>
        </div>

        {/* ── Attachments ─────────────────────────────────────── */}
        {complaint.attachments?.length > 0 && (
          <div className="rounded-2xl p-6 theme-surface"
            style={{ background: 'var(--theme-card)', border: '1px solid var(--theme-border)' }}>
            <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: 'var(--theme-text-muted)' }}>
              Evidence ({complaint.attachments.length} file{complaint.attachments.length > 1 ? 's' : ''})
            </p>
            <div className="flex flex-wrap gap-2">
              {complaint.attachments.map((att, i) => (
                <a key={i} href={`/uploads/${att.filename}`} target="_blank" rel="noreferrer"
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-all"
                  style={{ background: 'rgba(58,110,232,0.1)', color: 'var(--color-brand-400)', border: '1px solid rgba(58,110,232,0.2)' }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(58,110,232,0.18)')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(58,110,232,0.1)')}>
                  <span>{att.mimetype === 'application/pdf' ? '📄' : '🖼️'}</span>
                  <span className="max-w-[160px] truncate">{att.originalName}</span>
                  <span style={{ color: 'var(--theme-text-muted)' }}>({(att.size / 1024).toFixed(0)} KB)</span>
                </a>
              ))}
            </div>
          </div>
        )}

        {/* ── SRS-77, SRS-78: Resolution Feedback ──────────────── */}
        {complaint.status === 'Resolved' && user?.role === 'Employee' && (
          <FeedbackCard
            complaint={complaint}
            onFeedbackSubmitted={fetchComplaint}
          />
        )}


        {/* ── SRS-50: Audit Trail ──────────────────────────────── */}
        <div className="rounded-2xl p-6 theme-surface"
          style={{ background: 'var(--theme-card)', border: '1px solid var(--theme-border)' }}>
          <p className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: 'var(--theme-text-muted)' }}>
            Immutable Audit Trail
          </p>

          {complaint.auditTrail?.length === 0 ? (
            <p className="text-sm text-center py-4" style={{ color: 'var(--theme-text-muted)' }}>
              No audit entries yet.
            </p>
          ) : (
            <div className="relative">
              {/* Vertical timeline line */}
              <div className="absolute left-[19px] top-2 bottom-2 w-px"
                style={{ background: 'var(--theme-border)' }} />

              <div className="space-y-4">
                {complaint.auditTrail.map((entry, idx) => {
                  const a = ACTION_MAP[entry.action] || { icon: '•', label: entry.action, color: '#94a3b8' };
                  const isReveal = entry.action === 'IDENTITY_REVEALED';
                  return (
                    <div key={idx} className="flex gap-4 relative">
                      {/* Icon bubble */}
                      <div className="w-10 h-10 rounded-full flex items-center justify-center text-base shrink-0 z-10"
                        style={{ background: isReveal ? 'rgba(239,68,68,0.12)' : 'var(--theme-card)', border: `1px solid ${a.color}33` }}>
                        {a.icon}
                      </div>

                      {/* Content */}
                      <div className="flex-1 pb-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="text-xs font-bold" style={{ color: a.color }}>{a.label}</span>
                          <span className="text-xs" style={{ color: 'var(--theme-text-muted)' }}>
                            by <strong>{entry.performedByDisplay}</strong>
                          </span>
                          <span className="text-xs ml-auto" style={{ color: 'var(--theme-text-muted)' }}>
                            {fmtDateTime(entry.timestamp)}
                          </span>
                        </div>
                        {entry.note && (
                          <p className="text-sm leading-relaxed rounded-xl px-3 py-2"
                            style={{
                              background: isReveal ? 'rgba(239,68,68,0.06)' : 'rgba(255,255,255,0.03)',
                              border: `1px solid ${isReveal ? 'rgba(239,68,68,0.15)' : 'var(--theme-border)'}`,
                              color: isReveal ? '#fca5a5' : 'var(--theme-text)',
                            }}>
                            {entry.note}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

      </div>

      {/* ── SRS-49: Justification Modal ─────────────────────── */}
      {showRevealModal && (
        <JustificationModal
          onConfirm={handleReveal}
          onClose={() => setShowRevealModal(false)}
          loading={revealing}
        />
      )}

      {/* ── Escalate Modal ────────────────────────────────────── */}
      {showEscalateModal && (
        <EscalateModal
          ticketNumber={complaint.ticketNumber}
          onConfirm={handleEscalate}
          onClose={() => setShowEscalateModal(false)}
          loading={escalating}
        />
      )}

      {/* ── SRS-78, SRS-79, SRS-80: Hidden print layout ──────── */}
      {/* Mounted unconditionally so it's ready instantly on Print click */}
      <PrintResolutionSummary complaint={complaint} printRef={printRef} />


    </DashboardLayout>
  );
}
