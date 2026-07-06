import { useState, useRef, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { submitComplaint } from '../../api/complaintApi';
import useDepartments from '../../hooks/useDepartments';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

/**
 * SRS-28 / SRS-32 — Default categories pre-loaded in the UI.
 * Each maps to a target department by NAME so the ObjectId can be resolved
 * from the loaded `objects` array once departments arrive from the backend.
 * These are shown immediately (before/if DB categories load) and merged with
 * any categories the Super Admin adds via System Settings.
 */
const INITIAL_CATEGORIES = [
  { name: 'Salary & Pay Dispute',       icon: '💰', deptName: 'Finance'         },
  { name: 'Facility & Infrastructure',  icon: '🏗️', deptName: 'Engineering'     },
  { name: 'Misconduct & Harassment',    icon: '⚠️', deptName: 'HR'              },
  { name: 'HR & Leave Issues',          icon: '👥', deptName: 'HR'              },
  { name: 'IT & System Issues',         icon: '💻', deptName: 'IT'              },
  { name: 'Legal & Compliance',         icon: '⚖️', deptName: 'Legal'           },
  { name: 'Audit & Accountability',     icon: '🔍', deptName: 'Administration'  },
  { name: 'Water & Utilities',          icon: '💧', deptName: 'Engineering'     },
  { name: 'Procurement & Supply',       icon: '📦', deptName: 'Procurement'     },
  { name: 'Environment & Sanitation',   icon: '🌿', deptName: 'Administration'  },
  { name: 'Recruitment & Hiring',       icon: '👔', deptName: 'HR'              },
  { name: 'General Complaint',          icon: '📋', deptName: 'Administration'  },
];

/* ══════════════════════════════════════════════════════════════
   SubmitComplaint Page — SRS-28 to SRS-34
══════════════════════════════════════════════════════════════ */
export default function SubmitComplaint() {
  const navigate = useNavigate();
  const dropRef  = useRef(null);
  const fileRef  = useRef(null);

  // ── Form state ────────────────────────────────────────────────
  const [form, setForm] = useState({
    title:       '',
    categoryId:  '',   // ObjectId of selected Category
    description: '',
    isPrivate:   false,
  });
  const [files, setFiles]         = useState([]);
  const [dragOver, setDragOver]   = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [ticket, setTicket]       = useState(null); // success state

  // ── SRS-32: fetch departments (with embedded categories) ─────
  const { allCategories, objects: deptObjects, loading: catsLoading } = useDepartments();

  /**
   * combinedCategories — merged list for the dropdown (SRS-28, SRS-32).
   *
   * Strategy:
   *  1. Enrich INITIAL_CATEGORIES with deptId by matching department name
   *     from the loaded `deptObjects` array.
   *  2. DB categories (`allCategories`) take precedence — any initial item
   *     whose name already exists in the DB list is replaced by the DB version.
   *  3. Result: dropdown is NEVER empty (fallback items show instantly) and
   *     DB-managed categories are always authoritative.
   */
  const combinedCategories = useMemo(() => {
    // Enrich initials with resolved deptId
    const enriched = INITIAL_CATEGORIES.map(cat => {
      const dept = deptObjects.find(
        d => d.name.toLowerCase() === cat.deptName.toLowerCase()
      );
      return {
        _id:      `init::${cat.name}`,   // stable key for React + form state
        name:     cat.name,
        icon:     cat.icon,
        deptId:   dept?._id   ?? null,
        deptName: dept?.name  ?? cat.deptName,
      };
    });

    // Build a set of names already covered by the DB list
    const dbNames = new Set(allCategories.map(c => c.name.toLowerCase()));

    // Keep DB categories first, then append any initials not already in DB
    const extras = enriched.filter(c => !dbNames.has(c.name.toLowerCase()));
    return [...allCategories, ...extras];
  }, [allCategories, deptObjects]);

  // Resolved category object ({ _id, name, icon, deptId, deptName })
  const selectedCat = combinedCategories.find(c => c._id === form.categoryId);

  // ── Form helpers ──────────────────────────────────────────────
  const set = (field, value) => setForm(f => ({ ...f, [field]: value }));

  const isValid =
    form.title.trim().length >= 5 &&
    form.categoryId &&
    selectedCat?.deptId &&          // must have a resolved department ObjectId
    form.description.trim().length >= 20;

  // ── File handling ─────────────────────────────────────────────
  const addFiles = useCallback((incoming) => {
    const valid = Array.from(incoming).filter(f => {
      if (!ALLOWED_TYPES.includes(f.type)) { toast.error(`${f.name}: unsupported type`); return false; }
      if (f.size > MAX_FILE_SIZE)          { toast.error(`${f.name}: exceeds 5 MB limit`); return false; }
      return true;
    });
    setFiles(prev => {
      const names = new Set(prev.map(p => p.name));
      return [...prev, ...valid.filter(v => !names.has(v.name))].slice(0, 5);
    });
  }, []);

  const onDrop      = (e) => { e.preventDefault(); setDragOver(false); addFiles(e.dataTransfer.files); };
  const removeFile  = (name) => setFiles(f => f.filter(x => x.name !== name));

  // ── Submit (SRS-32 Smart Routing Payload) ─────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isValid || !selectedCat) return;

    // Final guard: ensure department was resolved (departments may still be loading)
    if (!selectedCat.deptId) {
      toast.error('Department is still loading — please wait a moment and try again.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('title',        form.title.trim());
      fd.append('category',     selectedCat.name);    // e.g. "Salary & Pay Dispute"
      fd.append('departmentId', selectedCat.deptId);  // SRS-32: ObjectId → resolves to dept name
      fd.append('description',  form.description.trim());
      fd.append('isPrivate',    form.isPrivate);
      files.forEach(f => fd.append('attachments', f));

      const res = await submitComplaint(fd);
      const { ticketNumber, _id } = res.data.data.complaint;
      setTicket(ticketNumber || `CDA-${_id.slice(-8).toUpperCase()}`);
      toast.success('Grievance submitted successfully!');
      setTimeout(() => navigate('/employee/complaints'), 3000);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Submission failed. Please try again.');
    } finally { setSubmitting(false); }
  };

  // ── Success screen ─────────────────────────────────────────────
  if (ticket) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[70vh]">
          <div className="text-center space-y-6 max-w-md fade-in-up">
            <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto"
              style={{ background:'rgba(34,197,94,0.15)', border:'1px solid rgba(34,197,94,0.3)' }}>
              <svg className="w-10 h-10" style={{ color:'#22c55e' }} fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
              </svg>
            </div>
            <div>
              <h2 className="text-2xl font-bold text-white mb-2">Grievance Submitted!</h2>
              <p className="text-sm" style={{ color:'#64748b' }}>
                Your complaint has been securely recorded and auto-routed to the responsible department.
              </p>
            </div>
            <div className="rounded-2xl p-5" style={{ background:'rgba(58,110,232,0.1)', border:'1px solid rgba(58,110,232,0.25)' }}>
              <p className="text-xs font-medium uppercase tracking-wider mb-2" style={{ color:'#64748b' }}>Your Ticket Number</p>
              <p className="text-2xl font-extrabold font-mono" style={{ color:'var(--color-brand-400)' }}>{ticket}</p>
              <p className="text-xs mt-2" style={{ color:'#475569' }}>Save this number to track your grievance status.</p>
            </div>
            <p className="text-xs" style={{ color:'#475569' }}>Redirecting to your grievances in a moment…</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // ── Form ────────────────────────────────────────────────────────
  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto fade-in-up">

        {/* Page header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold" style={{ color:'var(--theme-text)' }}>File a Grievance</h1>
          <p className="text-sm mt-1" style={{ color:'var(--theme-text-muted)' }}>
            Your submission is securely recorded. Selecting a category auto-routes your ticket.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="rounded-2xl p-6 space-y-6 backdrop-blur-md theme-surface"
            style={{ border:'1px solid var(--theme-border)', background:'var(--theme-card)' }}>

            {/* ── 1. Subject / Title ── */}
            <div>
              <label className="block text-sm font-semibold mb-2" style={{ color:'var(--theme-text)' }} htmlFor="title">
                Subject / Title <span style={{ color:'#ef4444' }}>*</span>
              </label>
              <input
                id="title"
                type="text"
                maxLength={200}
                placeholder="e.g. Salary not disbursed for March 2026"
                value={form.title}
                onChange={e => set('title', e.target.value)}
                className="cda-input text-sm"
                style={{ outline: form.title.trim().length > 0 && form.title.trim().length < 5 ? '1px solid #ef4444' : undefined }}
              />
              <div className="flex justify-between mt-1.5">
                {form.title.trim().length > 0 && form.title.trim().length < 5
                  ? <p className="text-xs" style={{ color:'#ef4444' }}>Minimum 5 characters required</p>
                  : <span/>}
                <p className="text-xs" style={{ color:'var(--theme-text-muted)' }}>{form.title.length}/200</p>
              </div>
            </div>

            {/* ── 2. Nature of Grievance (Category) — SRS-32 ── */}
            <div>
              <label className="block text-sm font-semibold mb-2" style={{ color:'var(--theme-text)' }} htmlFor="categoryId">
                Nature of Grievance (Category) <span style={{ color:'#ef4444' }}>*</span>
              </label>

              {/* Dropdown — shown immediately from INITIAL_CATEGORIES, updated when DB loads */}
              <select
                id="categoryId"
                value={form.categoryId}
                onChange={e => set('categoryId', e.target.value)}
                className="cda-input text-sm"
                style={{ appearance:'none' }}>
                <option value="" disabled>— Select nature of grievance —</option>
                {combinedCategories.map(cat => (
                  <option key={cat._id} value={cat._id}>
                    {cat.icon}  {cat.name}
                  </option>
                ))}
              </select>

              {/* SRS-32: Auto-routing preview pill */}
              {selectedCat && (
                <div className="mt-3 flex items-center gap-2">
                  {selectedCat.deptId ? (
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold"
                      style={{ background:'rgba(34,197,94,0.1)', border:'1px solid rgba(34,197,94,0.25)', color:'#22c55e' }}>
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>
                      </svg>
                      Auto-routed → <strong>{selectedCat.deptName}</strong> Department
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold"
                      style={{ background:'rgba(245,158,11,0.08)', border:'1px solid rgba(245,158,11,0.25)', color:'#f59e0b' }}>
                      <span className="spinner" style={{ width:10, height:10, borderColor:'rgba(245,158,11,0.3)', borderTopColor:'#f59e0b' }}/>
                      Resolving department… (connecting to server)
                    </div>
                  )}
                  {selectedCat.deptId && (
                    <span className="text-xs" style={{ color:'#334155' }}>No manual selection needed</span>
                  )}
                </div>
              )}
            </div>

            {/* ── 3. Full Description ── */}
            <div>
              <label className="block text-sm font-semibold mb-2" style={{ color:'var(--theme-text)' }} htmlFor="description">
                Full Description <span style={{ color:'#ef4444' }}>*</span>
              </label>
              <textarea
                id="description"
                rows={6}
                maxLength={5000}
                placeholder="Provide full details of your grievance. Include dates, people involved, and any prior steps taken…"
                value={form.description}
                onChange={e => set('description', e.target.value)}
                className="cda-input text-sm resize-none leading-relaxed"
                style={{ outline: form.description.trim().length > 0 && form.description.trim().length < 20 ? '1px solid #ef4444' : undefined }}
              />
              <div className="flex justify-between mt-1.5">
                {form.description.trim().length > 0 && form.description.trim().length < 20
                  ? <p className="text-xs" style={{ color:'#ef4444' }}>Minimum 20 characters required</p>
                  : <span/>}
                <p className="text-xs" style={{ color:'var(--theme-text-muted)' }}>{form.description.length}/5000</p>
              </div>
            </div>

            {/* ── 4. Evidence Upload ── */}
            <div>
              <label className="block text-sm font-semibold mb-2" style={{ color:'var(--theme-text)' }}>
                Supporting Evidence{' '}
                <span className="text-xs font-normal" style={{ color:'var(--theme-text-muted)' }}>(optional · max 5 files · 5 MB each)</span>
              </label>

              {/* Drop zone */}
              <div
                ref={dropRef}
                className="rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition-all"
                style={{
                  borderColor: dragOver ? 'var(--color-brand-500)' : 'var(--theme-border)',
                  background:  dragOver ? 'rgba(58,110,232,0.08)' : 'var(--theme-card)',
                }}
                onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={onDrop}
                onClick={() => fileRef.current?.click()}>
                <input
                  ref={fileRef}
                  type="file"
                  multiple
                  accept=".jpg,.jpeg,.png,.webp,.pdf"
                  className="hidden"
                  onChange={e => addFiles(e.target.files)}
                />
                <svg className="w-8 h-8 mx-auto mb-3"
                  style={{ color: dragOver ? 'var(--color-brand-400)' : '#475569' }}
                  fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"/>
                </svg>
                <p className="text-sm font-medium" style={{ color:'var(--theme-text)' }}>
                  {dragOver ? 'Drop files here' : 'Drag & drop files, or click to browse'}
                </p>
                <p className="text-xs mt-1" style={{ color:'var(--theme-text-muted)' }}>JPG, PNG, WEBP, PDF — up to 5 MB each</p>
              </div>

              {/* File list */}
              {files.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {files.map(f => (
                    <li key={f.name} className="flex items-center justify-between px-4 py-2.5 rounded-xl"
                      style={{ background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.08)' }}>
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-lg">{f.type === 'application/pdf' ? '📄' : '🖼️'}</span>
                        <p className="text-xs font-medium truncate" style={{ color:'var(--theme-text)' }}>{f.name}</p>
                        <span className="text-xs shrink-0" style={{ color:'var(--theme-text-muted)' }}>({(f.size / 1024).toFixed(0)} KB)</span>
                      </div>
                      <button type="button" onClick={() => removeFile(f.name)}
                        className="text-xs px-2 py-1 rounded-lg transition-colors"
                        style={{ color:'#ef4444' }}
                        onMouseEnter={e => e.currentTarget.style.background = 'rgba(239,68,68,0.1)'}
                        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                        ✕
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* ── 5. Whistleblower / Anonymous Toggle (SRS-43) ── */}
            <div className="flex items-start gap-4 rounded-xl p-4"
              style={{ background:'rgba(168,85,247,0.06)', border:'1px solid rgba(168,85,247,0.18)' }}>
              <button
                type="button"
                onClick={() => set('isPrivate', !form.isPrivate)}
                className="w-10 h-6 rounded-full shrink-0 relative transition-all mt-0.5"
                style={{ background: form.isPrivate ? '#a855f7' : 'var(--theme-input-border)' }}>
                <span className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform shadow-sm"
                  style={{ transform: form.isPrivate ? 'translateX(16px)' : 'translateX(0)' }}/>
              </button>
              <div>
                <p className="text-sm font-semibold flex items-center gap-2" style={{ color:'var(--theme-text)' }}>
                  <span>🔒</span> Submit Anonymously (Whistleblower Mode)
                </p>
                <p className="text-xs mt-1" style={{ color:'var(--theme-text-muted)' }}>
                  Your identity will be replaced with a unique Hash ID. Only the Super Admin can reveal it with formal justification.
                </p>
              </div>
            </div>
          </div>

          {/* Submit row */}
          <div className="mt-6 flex items-center justify-between">
            <button type="button" onClick={() => navigate(-1)}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold transition-colors"
              style={{ background:'rgba(255,255,255,0.06)', color:'#94a3b8', border:'1px solid rgba(255,255,255,0.1)' }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.1)'}
              onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'}>
              ← Cancel
            </button>

            <button
              type="submit"
              disabled={!isValid || submitting}
              className="flex items-center gap-2 px-8 py-2.5 rounded-xl text-sm font-bold transition-all"
              style={{
                background: isValid && !submitting
                  ? 'linear-gradient(135deg,var(--color-brand-600),var(--color-brand-500))'
                  : 'rgba(255,255,255,0.06)',
                color:     isValid && !submitting ? '#fff' : '#475569',
                boxShadow: isValid && !submitting ? '0 4px 16px rgba(58,110,232,0.35)' : 'none',
                cursor:    !isValid || submitting ? 'not-allowed' : 'pointer',
              }}>
              {submitting ? (
                <><span className="spinner" style={{ width:14, height:14 }}/>Submitting…</>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/>
                  </svg>
                  Submit Grievance
                </>
              )}
            </button>
          </div>

          {/* Validation hint */}
          {!isValid && (form.title || form.description || form.categoryId) && (
            <p className="mt-3 text-xs text-center" style={{ color:'#475569' }}>
              Please complete all required fields to submit.
            </p>
          )}
        </form>
      </div>
    </DashboardLayout>
  );
}
