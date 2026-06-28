/**
 * PrintResolutionSummary — SRS-78, SRS-79, SRS-80
 *
 * ROOT CAUSE FIX: Rendered via ReactDOM.createPortal into document.body,
 * completely outside DashboardLayout's DOM tree.
 *
 * Why the previous version was blank:
 *   The .print-only div was nested 5 levels deep inside DashboardLayout.
 *   The print CSS rule `#root > * { display: none !important }` hides
 *   DashboardLayout. A child CANNOT be visible if its parent is display:none —
 *   even with `display: block !important` on the child itself.
 *
 * How the Portal fixes it:
 *   DOM tree during @media print:
 *     <body>
 *       <div id="root">...</div>             ← display:none (whole app hidden)
 *       <div class="print-only">...</div>    ← DIRECT child of body, Portal target
 *     </body>
 *   CSS specificity: .print-only (0,1,0) beats `body > *` (0,0,1),
 *   so `display: block !important` wins.
 *
 * Variables: Uses `complaint` prop — the exact same name used in ComplaintDetail.jsx.
 * Loading guard: Returns null if complaint is null/undefined (data still loading).
 * Privacy: SRS-80 — preserves Hash ID when complaint.isPrivate is true.
 */
import { createPortal } from 'react-dom';

/* ── Date helpers ────────────────────────────────────────────── */
const fmt = (d) =>
  d
    ? new Date(d).toLocaleString('en-PK', {
        day: 'numeric', month: 'long', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
      })
    : '—';

const fmtDate = (d) =>
  d
    ? new Date(d).toLocaleDateString('en-PK', {
        day: 'numeric', month: 'long', year: 'numeric',
      })
    : '—';

/* ── Action label map (mirrors ComplaintDetail ACTION_MAP) ───── */
const ACTION_LABELS = {
  SUBMITTED:         'Grievance Submitted',
  STATUS_CHANGED:    'Status Updated',
  TRANSFERRED:       'Transferred to Department',
  COMMENT_ADDED:     'Official Comment Added',
  IDENTITY_REVEALED: 'Whistleblower Identity Revealed',
  FEEDBACK_GIVEN:    'Resolution Feedback Submitted',
};

/* ══════════════════════════════════════════════════════════════
   PrintResolutionSummary
   Props:
     complaint — full complaint object from API (variable name confirmed
                 from ComplaintDetail.jsx useState declaration)
     printRef  — React ref for the outer wrapper div
══════════════════════════════════════════════════════════════ */
export default function PrintResolutionSummary({ complaint, printRef }) {
  /* ── Loading guard ───────────────────────────────────────────
   * If MongoDB data hasn't resolved yet (async fetch in progress),
   * complaint will be null. Return null to avoid rendering blank fields.
   */
  if (!complaint) return null;

  /* ── Variable name audit ─────────────────────────────────────
   * ComplaintDetail.jsx line 188: const [complaint, setComplaint] = useState(null);
   * Prop passed at line 489:     <PrintResolutionSummary complaint={complaint} ...>
   * All fields below use `complaint.*` — correct, no mismatch.
   */

  /* ── Identity display (SRS-80) ───────────────────────────── */
  const submitterDisplay = complaint.isPrivate
    ? `Anonymous — ${complaint.hashId}`
    : complaint.submittedBy?.fullName || '—';

  const submitterMeta = complaint.isPrivate
    ? 'Identity Protected under Whistleblower Policy'
    : [
        complaint.submittedBy?.employeeId,
        complaint.submittedBy?.department,
        complaint.submittedBy?.bpsGrade ? `BPS-${complaint.submittedBy.bpsGrade}` : null,
      ].filter(Boolean).join(' · ') || '—';

  /* ── Resolution note: most recent STATUS_CHANGED → Resolved ── */
  const auditTrail = complaint.auditTrail || [];
  const resolutionEntry = [...auditTrail]
    .reverse()
    .find((e) => e.action === 'STATUS_CHANGED' && e.note?.toLowerCase().includes('resolved'));

  const resolutionNote = resolutionEntry?.note || 'Grievance resolved by assigned department.';
  const resolvedBy     = resolutionEntry?.performedByDisplay || '—';

  /* ── Resolution velocity (SRS-75) ───────────────────────── */
  const velocityDays =
    complaint.resolvedAt && complaint.createdAt
      ? ((new Date(complaint.resolvedAt) - new Date(complaint.createdAt)) /
          (1000 * 60 * 60 * 24)).toFixed(1)
      : null;

  /* ════════════════════════════════════════════════════════════
     Portal: render directly into document.body.
     This is the structural fix — .print-only now lives OUTSIDE
     of DashboardLayout, so parent display:none cannot suppress it.
  ════════════════════════════════════════════════════════════ */
  return createPortal(
    <div ref={printRef} className="print-only">
      <div className="print-page">

        {/* ══ HEADER ═══════════════════════════════════════════ */}
        <header className="print-header">
          <div className="print-emblem">
            <div className="print-emblem-ring">
              <span className="print-emblem-text">CDA</span>
            </div>
          </div>

          <div className="print-header-text">
            <p className="print-org-name">CAPITAL DEVELOPMENT AUTHORITY</p>
            <p className="print-org-sub">Government of Pakistan · Islamabad</p>
            <div className="print-title-rule" />
            <h1 className="print-doc-title">OFFICIAL RESOLUTION SUMMARY</h1>
            <p className="print-doc-sub">Grievance Management System — CDA-Insaaf</p>
          </div>

          <div className="print-meta-box">
            <div className="print-meta-row">
              <span className="print-meta-label">Document Ref:</span>
              <span className="print-meta-value">{complaint.ticketNumber}</span>
            </div>
            <div className="print-meta-row">
              <span className="print-meta-label">Print Date:</span>
              <span className="print-meta-value">{fmtDate(new Date())}</span>
            </div>
            <div className="print-meta-row">
              <span className="print-meta-label">Status:</span>
              <span className="print-meta-value print-status-resolved">✓ RESOLVED</span>
            </div>
          </div>
        </header>

        {/* ══ SECTION I — GRIEVANCE DOSSIER ════════════════════ */}
        <section className="print-section">
          <h2 className="print-section-title">SECTION I — GRIEVANCE DOSSIER</h2>
          {/* 2-column bordered grid (SRS-79) */}
          <table className="print-grid">
            <tbody>
              <tr>
                <td className="print-grid-label">Ticket Number</td>
                <td className="print-grid-value">{complaint.ticketNumber}</td>
                <td className="print-grid-label">Category</td>
                <td className="print-grid-value">{complaint.category}</td>
              </tr>
              <tr>
                <td className="print-grid-label">Assigned Department</td>
                <td className="print-grid-value">{complaint.assignedDepartment}</td>
                <td className="print-grid-label">Submission Date</td>
                <td className="print-grid-value">{fmtDate(complaint.createdAt)}</td>
              </tr>
              <tr>
                <td className="print-grid-label">Resolution Date</td>
                <td className="print-grid-value">{fmtDate(complaint.resolvedAt)}</td>
                <td className="print-grid-label">Resolution Time</td>
                <td className="print-grid-value">
                  {velocityDays ? `${velocityDays} days` : '—'}
                </td>
              </tr>
              <tr>
                {/* SRS-80: Real name OR Hash ID depending on isPrivate */}
                <td className="print-grid-label">Filed By</td>
                <td className="print-grid-value" colSpan={3}>
                  {submitterDisplay}
                  <br />
                  <span className="print-grid-subtext">{submitterMeta}</span>
                </td>
              </tr>
              {complaint.isPrivate && (
                <tr>
                  <td className="print-grid-label">Anonymity Status</td>
                  <td className="print-grid-value print-anonymous" colSpan={3}>
                    🔒 PROTECTED — Hash ID: {complaint.hashId}
                    <br />
                    <span className="print-grid-subtext">
                      Real identity withheld per the Whistleblower Protection Policy.
                    </span>
                  </td>
                </tr>
              )}
              <tr>
                <td className="print-grid-label">Resolved By Officer</td>
                <td className="print-grid-value" colSpan={3}>{resolvedBy}</td>
              </tr>
            </tbody>
          </table>
        </section>

        {/* ══ SECTION II — GRIEVANCE SUBJECT ═══════════════════ */}
        <section className="print-section">
          <h2 className="print-section-title">SECTION II — GRIEVANCE SUBJECT</h2>
          <p className="print-complaint-title">{complaint.title}</p>
          <p className="print-complaint-desc">{complaint.description}</p>
        </section>

        {/* ══ SECTION III — FINAL RESOLUTION OUTCOME ═══════════ */}
        <section className="print-section">
          <h2 className="print-section-title">SECTION III — FINAL RESOLUTION OUTCOME</h2>
          <div className="print-resolution-box">
            <p className="print-resolution-text">{resolutionNote}</p>
          </div>
          {complaint.feedback && (
            <div className="print-feedback-box">
              <span className="print-feedback-label">Employee Satisfaction Rating:</span>
              <span className="print-feedback-stars">
                {'★'.repeat(complaint.feedback.rating)}
                {'☆'.repeat(5 - complaint.feedback.rating)}
              </span>
              <span className="print-feedback-score">{complaint.feedback.rating}/5</span>
              {complaint.feedback.comments && (
                <p className="print-feedback-comment">"{complaint.feedback.comments}"</p>
              )}
            </div>
          )}
        </section>

        {/* ══ SECTION IV — IMMUTABLE AUDIT TRAIL ══════════════ */}
        <section className="print-section">
          <h2 className="print-section-title">
             SECTION IV — IMMUTABLE AUDIT TRAIL
          </h2>
          <p className="print-section-note">
            The following chronological log records every action performed on this grievance.
            All timestamps are system-generated and immutable.
          </p>
          <table className="print-audit-table">
            <thead>
              <tr>
                <th className="print-audit-th">#</th>
                <th className="print-audit-th">Timestamp</th>
                <th className="print-audit-th">Action / Phase</th>
                <th className="print-audit-th">Performed By</th>
                <th className="print-audit-th">Notes</th>
              </tr>
            </thead>
            <tbody>
              {auditTrail.length > 0 ? auditTrail.map((entry, idx) => (
                <tr
                  key={idx}
                  className={idx % 2 === 0 ? 'print-audit-row-even' : 'print-audit-row-odd'}
                >
                  <td className="print-audit-td print-audit-num">{idx + 1}</td>
                  <td className="print-audit-td print-audit-time">{fmt(entry.timestamp)}</td>
                  <td className="print-audit-td print-audit-action">
                    {ACTION_LABELS[entry.action] || entry.action}
                  </td>
                  <td className="print-audit-td">{entry.performedByDisplay || '—'}</td>
                  <td className="print-audit-td print-audit-note">{entry.note || '—'}</td>
                </tr>
              )) : (
                <tr>
                  <td className="print-audit-td" colSpan={5} style={{ textAlign: 'center' }}>
                    No audit entries recorded.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </section>

        {/* ══ SECTION V — SIGN-OFF BLOCK ════════════════════════ */}
        <section className="print-section print-signoff-section">
          <h2 className="print-section-title">SECTION V — ADMINISTRATIVE VERIFICATION</h2>
          <div className="print-signoff-grid">
            {/* Resolving Officer */}
            <div className="print-signoff-block">
              <div className="print-signoff-line" />
              <p className="print-signoff-name">{resolvedBy}</p>
              <p className="print-signoff-role">Resolving Officer</p>
              <p className="print-signoff-dept">{complaint.assignedDepartment} Department</p>
              <p className="print-signoff-date">Date: ___________________</p>
            </div>
            {/* Department Head */}
            <div className="print-signoff-block">
              <div className="print-signoff-line" />
              <p className="print-signoff-name">Department Head</p>
              <p className="print-signoff-role">Department Head / Director</p>
              <p className="print-signoff-dept">{complaint.assignedDepartment} Department</p>
              <p className="print-signoff-date">Date: ___________________</p>
            </div>
            {/* Super Admin */}
            <div className="print-signoff-block">
              <div className="print-signoff-line" />
              <p className="print-signoff-name">Super Admin / Director</p>
              <p className="print-signoff-role">System Administrator</p>
              <p className="print-signoff-dept">Capital Development Authority</p>
              <p className="print-signoff-date">Date: ___________________</p>
            </div>
          </div>
          <div className="print-official-seal">
            <div className="print-seal-circle">
              <p className="print-seal-text">OFFICIAL</p>
              <p className="print-seal-text">SEAL</p>
            </div>
          </div>
        </section>

        {/* ══ FOOTER ════════════════════════════════════════════ */}
        <footer className="print-footer">
          <div className="print-footer-rule" />
          <div className="print-footer-row">
            <span>CDA-Insaaf Grievance Management System</span>
            <span>Ticket: {complaint.ticketNumber}</span>
            <span>Printed: {fmtDate(new Date())}</span>
          </div>
          <p className="print-footer-disclaimer">
            This document is an official record of the Capital Development Authority internal
            grievance resolution process. It is confidential and intended solely for authorized
            CDA administrative personnel. Unauthorized disclosure is prohibited under CDA
            Information Security Policy.
          </p>
        </footer>

      </div>{/* end .print-page */}
    </div>,
    document.body   /* ← PORTAL TARGET: direct child of body, outside #root */
  );
}
