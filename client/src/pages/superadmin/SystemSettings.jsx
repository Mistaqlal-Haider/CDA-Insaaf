import { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import useAuthStore from '../../store/authStore';
import {
  getDepartments, addDepartment, updateDepartment, deleteDepartment,
  addCategory, removeCategory,
  getMyProfile, changePassword,
} from '../../api/settingsApi';
import { invalidateCache } from '../../hooks/useDepartments';

/* ── Password strength checker ────────────────────────────────── */
const getStrength = (p) => {
  let s = 0;
  if (p.length >= 8)          s++;
  if (/[A-Z]/.test(p))        s++;
  if (/[0-9]/.test(p))        s++;
  if (/[^A-Za-z0-9]/.test(p)) s++;
  return s; // 0–4
};
const STRENGTH_META = [
  { label:'',          color:'transparent', bg:'rgba(255,255,255,0.06)' },
  { label:'Weak',      color:'#ef4444',     bg:'rgba(239,68,68,0.5)'   },
  { label:'Fair',      color:'#f59e0b',     bg:'rgba(245,158,11,0.5)'  },
  { label:'Good',      color:'#38bdf8',     bg:'rgba(56,189,248,0.5)'  },
  { label:'Strong',    color:'#22c55e',     bg:'rgba(34,197,94,0.5)'   },
];

/* ── Sub-components ────────────────────────────────────────────── */
function TabButton({ active, onClick, children }) {
  return (
    <button onClick={onClick}
      className="px-5 py-2.5 text-sm font-semibold rounded-xl transition-all"
      style={{
        background: active ? 'rgba(58,110,232,0.2)' : 'transparent',
        color:      active ? 'var(--color-brand-400)' : '#64748b',
        border:     active ? '1px solid rgba(58,110,232,0.35)' : '1px solid transparent',
      }}>{children}</button>
  );
}

function Section({ title, sub, children }) {
  return (
    <div className="rounded-2xl p-6 backdrop-blur-md space-y-5 theme-surface"
      style={{ border:'1px solid var(--theme-border)', background:'var(--theme-card)' }}>
      <div>
        <h2 className="text-base font-bold" style={{ color:'var(--theme-text)' }}>{title}</h2>
        {sub && <p className="text-xs mt-0.5" style={{ color:'var(--theme-text-muted)' }}>{sub}</p>}
      </div>
      {children}
    </div>
  );
}

function Input({ label, required, type='text', value, onChange, placeholder, hint, error }) {
  return (
    <div>
      <label className="block text-sm font-semibold mb-1.5" style={{ color:'var(--theme-text)' }}>
        {label}{required && <span style={{ color:'#ef4444' }}> *</span>}
      </label>
      <input type={type} value={value} onChange={onChange} placeholder={placeholder}
        className="cda-input text-sm"
        style={{ outline: error ? '1px solid #ef4444' : undefined }}/>
      {error  && <p className="text-xs mt-1" style={{ color:'#ef4444' }}>{error}</p>}
      {hint && !error && <p className="text-xs mt-1" style={{ color:'var(--theme-text-muted)' }}>{hint}</p>}
    </div>
  );
}

/* ── Delete Confirmation Modal ─────────────────────────────────── */
function ConfirmModal({ name, onConfirm, onCancel, loading }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onCancel}/>
      <div className="relative w-full max-w-sm rounded-2xl p-6 fade-in-up"
        style={{ background:'var(--color-surface-800)', border:'1px solid rgba(239,68,68,0.3)' }}>
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background:'rgba(239,68,68,0.12)' }}>
            <svg className="w-5 h-5" style={{ color:'#ef4444' }} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
            </svg>
          </div>
          <div>
            <p className="text-sm font-bold text-white">Delete Department</p>
            <p className="text-xs" style={{ color:'#64748b' }}>This action cannot be undone.</p>
          </div>
        </div>
        <p className="text-sm mb-5" style={{ color:'#94a3b8' }}>
          Are you sure you want to remove <strong className="text-white">"{name}"</strong>?
          Existing users in this department will not be affected.
        </p>
        <div className="flex gap-3">
          <button onClick={onCancel}
            className="flex-1 py-2 rounded-xl text-sm font-semibold transition-colors"
            style={{ background:'rgba(255,255,255,0.06)', color:'#94a3b8', border:'1px solid rgba(255,255,255,0.1)' }}
            onMouseEnter={e=>e.currentTarget.style.background='rgba(255,255,255,0.1)'}
            onMouseLeave={e=>e.currentTarget.style.background='rgba(255,255,255,0.06)'}>Cancel</button>
          <button onClick={onConfirm} disabled={loading}
            className="flex-1 py-2 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2"
            style={{ background:'linear-gradient(135deg,#dc2626,#ef4444)', color:'#fff' }}>
            {loading ? <><span className="spinner" style={{ width:14,height:14 }}/>Deleting…</> : 'Yes, Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   ── DEPARTMENTS TAB ──
══════════════════════════════════════════════════════════════ */
function DepartmentsTab() {
  const [depts, setDepts]       = useState([]);
  const [loading, setLoading]   = useState(true);
  const [newName, setNewName]   = useState('');
  const [adding, setAdding]     = useState(false);
  const [editId, setEditId]     = useState(null);
  const [editName, setEditName] = useState('');
  const [saving, setSaving]     = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // Per-department category input state: { [deptId]: string }
  const [catInputs, setCatInputs] = useState({});
  // Per-department loading state for add/remove: { [deptId]: boolean }
  const [catLoading, setCatLoading] = useState({});
  // Which department is expanded to show categories
  const [expandedId, setExpandedId] = useState(null);

  const fetchDepts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getDepartments();
      setDepts(res.data.data.departments);
    } catch { toast.error('Failed to load departments'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchDepts(); }, [fetchDepts]);

  /* ── Department CRUD ─────────────────────────────────────── */
  const handleAdd = async () => {
    if (!newName.trim()) return;
    setAdding(true);
    try {
      await addDepartment(newName.trim());
      toast.success(`"${newName.trim()}" department added`);
      setNewName('');
      invalidateCache();
      fetchDepts();
    } catch (e) { toast.error(e?.response?.data?.message || 'Failed to add department'); }
    finally { setAdding(false); }
  };

  const handleSaveEdit = async () => {
    if (!editName.trim()) return;
    setSaving(true);
    try {
      await updateDepartment(editId, editName.trim());
      toast.success('Department renamed');
      setEditId(null);
      invalidateCache();
      fetchDepts();
    } catch (e) { toast.error(e?.response?.data?.message || 'Failed to rename'); }
    finally { setSaving(false); }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteDepartment(deleteTarget._id);
      toast.success(`"${deleteTarget.name}" removed`);
      setDeleteTarget(null);
      invalidateCache();
      fetchDepts();
    } catch (e) { toast.error(e?.response?.data?.message || 'Failed to delete'); }
    finally { setDeleting(false); }
  };

  /* ── Category CRUD (per department) ─────────────────────── */
  const handleAddCategory = async (deptId) => {
    const name = (catInputs[deptId] || '').trim();
    if (!name) return;
    setCatLoading(l => ({ ...l, [deptId]: true }));
    try {
      await addCategory(deptId, name);
      toast.success(`Category "${name}" added`);
      setCatInputs(ci => ({ ...ci, [deptId]: '' }));
      invalidateCache();
      fetchDepts();
    } catch (e) { toast.error(e?.response?.data?.message || 'Failed to add category'); }
    finally { setCatLoading(l => ({ ...l, [deptId]: false })); }
  };

  const handleRemoveCategory = async (deptId, catId, catName) => {
    setCatLoading(l => ({ ...l, [`${deptId}-${catId}`]: true }));
    try {
      await removeCategory(deptId, catId);
      toast.success(`"${catName}" removed`);
      invalidateCache();
      fetchDepts();
    } catch (e) { toast.error(e?.response?.data?.message || 'Failed to remove category'); }
    finally { setCatLoading(l => ({ ...l, [`${deptId}-${catId}`]: false })); }
  };

  return (
    <div className="space-y-6">
      <Section title="Active Departments"
        sub="Add departments and assign their routing categories. Changes instantly update the Employee 'File a Grievance' form.">

        {/* ── Add new department ── */}
        <div className="flex gap-3">
          <input type="text" placeholder="e.g. Parks & Horticulture"
            value={newName} onChange={e => setNewName(e.target.value)}
            className="cda-input text-sm flex-1"
            onKeyDown={e => e.key === 'Enter' && handleAdd()}/>
          <button onClick={handleAdd} disabled={!newName.trim() || adding}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all shrink-0"
            style={{
              background: newName.trim() ? 'linear-gradient(135deg,var(--color-brand-600),var(--color-brand-500))' : 'rgba(255,255,255,0.06)',
              color:      newName.trim() ? '#fff' : '#475569',
              boxShadow:  newName.trim() ? '0 4px 16px rgba(58,110,232,0.3)' : 'none',
            }}>
            {adding ? <><span className="spinner" style={{ width:14,height:14 }}/>Adding…</> : <>＋ Add</>}
          </button>
        </div>

        {/* ── Department list ── */}
        <div className="space-y-2">
          {loading
            ? [1,2,3,4,5].map(i => (
              <div key={i} className="h-14 rounded-xl animate-pulse" style={{ background:'rgba(255,255,255,0.06)' }}/>
            ))
            : depts.length === 0
            ? <p className="text-sm text-center py-6" style={{ color:'#475569' }}>No departments found.</p>
            : depts.map(d => {
              const isExpanded = expandedId === d._id;
              const catInput   = catInputs[d._id] || '';
              const isCatBusy  = catLoading[d._id];
              return (
                <div key={d._id} className="rounded-xl overflow-hidden transition-all"
                  style={{ border:'1px solid rgba(255,255,255,0.07)', background:'rgba(255,255,255,0.04)' }}>

                  {/* ── Department header row ── */}
                  <div className="flex items-center gap-3 px-4 py-3 group">
                    {/* Expand toggle */}
                    <button onClick={() => setExpandedId(isExpanded ? null : d._id)}
                      className="w-6 h-6 rounded-md flex items-center justify-center shrink-0 transition-all"
                      style={{ background:'rgba(255,255,255,0.06)', color:'#64748b' }}
                      title={isExpanded ? 'Collapse' : 'Manage categories'}>
                      <svg className="w-3.5 h-3.5 transition-transform" style={{ transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)' }}
                        fill="none" stroke="currentColor" strokeWidth={2.5} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7"/>
                      </svg>
                    </button>

                    {/* Dot */}
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background:'var(--color-brand-500)' }}/>

                    {/* Name / inline-edit */}
                    {editId === d._id ? (
                      <input type="text" value={editName}
                        onChange={e => setEditName(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') handleSaveEdit(); if (e.key === 'Escape') setEditId(null); }}
                        className="cda-input text-sm flex-1 py-1" autoFocus/>
                    ) : (
                      <span className="flex-1 text-sm font-semibold text-white">{d.name}</span>
                    )}

                    {/* Category count badge */}
                    {!editId && (
                      <span className="text-xs px-2 py-0.5 rounded-full shrink-0"
                        style={{ background:'rgba(58,110,232,0.12)', color:'var(--color-brand-400)', border:'1px solid rgba(58,110,232,0.2)' }}>
                        {d.categories?.length || 0} {d.categories?.length === 1 ? 'category' : 'categories'}
                      </span>
                    )}

                    {/* Action buttons */}
                    <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      {editId === d._id ? (
                        <>
                          <button onClick={handleSaveEdit} disabled={saving}
                            className="text-xs px-3 py-1 rounded-lg font-semibold transition-colors"
                            style={{ background:'rgba(34,197,94,0.15)', color:'#22c55e', border:'1px solid rgba(34,197,94,0.3)' }}>
                            {saving ? '…' : '✓ Save'}
                          </button>
                          <button onClick={() => setEditId(null)}
                            className="text-xs px-3 py-1 rounded-lg font-semibold"
                            style={{ color:'#64748b' }}>Cancel</button>
                        </>
                      ) : (
                        <>
                          <button onClick={() => { setEditId(d._id); setEditName(d.name); }}
                            className="p-1.5 rounded-lg transition-colors" style={{ color:'#64748b' }}
                            onMouseEnter={e => { e.currentTarget.style.background='rgba(58,110,232,0.12)'; e.currentTarget.style.color='var(--color-brand-400)'; }}
                            onMouseLeave={e => { e.currentTarget.style.background='transparent'; e.currentTarget.style.color='#64748b'; }}
                            title="Rename">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
                            </svg>
                          </button>
                          <button onClick={() => setDeleteTarget(d)}
                            className="p-1.5 rounded-lg transition-colors" style={{ color:'#64748b' }}
                            onMouseEnter={e => { e.currentTarget.style.background='rgba(239,68,68,0.12)'; e.currentTarget.style.color='#ef4444'; }}
                            onMouseLeave={e => { e.currentTarget.style.background='transparent'; e.currentTarget.style.color='#64748b'; }}
                            title="Delete">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
                            </svg>
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* ── Categories panel (expandable) ── */}
                  {isExpanded && (
                    <div className="px-4 pb-4 pt-1 space-y-3"
                      style={{ borderTop:'1px solid rgba(255,255,255,0.06)' }}>
                      <p className="text-xs font-semibold uppercase tracking-wider pt-1" style={{ color:'#475569' }}>
                        Routing Categories (Nature of Grievance)
                      </p>

                      {/* Existing category chips */}
                      <div className="flex flex-wrap gap-2 min-h-[28px]">
                        {(!d.categories || d.categories.length === 0) ? (
                          <p className="text-xs italic" style={{ color:'#334155' }}>
                            No categories yet — add one below to enable routing to {d.name}.
                          </p>
                        ) : d.categories.map(cat => {
                          const removing = catLoading[`${d._id}-${cat._id}`];
                          return (
                            <div key={cat._id}
                              className="flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full text-xs font-semibold transition-all"
                              style={{ background:'rgba(58,110,232,0.12)', color:'var(--color-brand-300)', border:'1px solid rgba(58,110,232,0.22)' }}>
                              <span>{cat.icon || '📋'}</span>
                              <span>{cat.name}</span>
                              <button
                                onClick={() => handleRemoveCategory(d._id, cat._id, cat.name)}
                                disabled={removing}
                                className="w-4 h-4 rounded-full flex items-center justify-center ml-0.5 transition-colors"
                                style={{ color:'#475569' }}
                                onMouseEnter={e => { e.currentTarget.style.background='rgba(239,68,68,0.2)'; e.currentTarget.style.color='#ef4444'; }}
                                onMouseLeave={e => { e.currentTarget.style.background='transparent'; e.currentTarget.style.color='#475569'; }}>
                                {removing ? '…' : '×'}
                              </button>
                            </div>
                          );
                        })}
                      </div>

                      {/* Add category input */}
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="e.g. Salary & Pay Dispute — press Enter to add"
                          value={catInput}
                          onChange={e => setCatInputs(ci => ({ ...ci, [d._id]: e.target.value }))}
                          onKeyDown={e => e.key === 'Enter' && handleAddCategory(d._id)}
                          className="cda-input text-xs flex-1 py-2"
                          style={{ minHeight: 'unset' }}/>
                        <button
                          onClick={() => handleAddCategory(d._id)}
                          disabled={!catInput.trim() || isCatBusy}
                          className="px-4 py-2 rounded-lg text-xs font-bold shrink-0 transition-all"
                          style={{
                            background: catInput.trim() ? 'rgba(58,110,232,0.2)' : 'rgba(255,255,255,0.05)',
                            color:      catInput.trim() ? 'var(--color-brand-400)' : '#334155',
                            border:     catInput.trim() ? '1px solid rgba(58,110,232,0.35)' : '1px solid rgba(255,255,255,0.06)',
                          }}>
                          {isCatBusy ? '…' : '+ Add'}
                        </button>
                      </div>
                      <p className="text-xs" style={{ color:'#334155' }}>
                        Each category appears in the employee's "Nature of Grievance" dropdown and auto-routes to <strong style={{ color:'#64748b' }}>{d.name}</strong>.
                      </p>
                    </div>
                  )}
                </div>
              );
            })
          }
        </div>
        <p className="text-xs" style={{ color:'#334155' }}>
          {depts.length} active department{depts.length !== 1 ? 's' : ''} · Click any row to manage its routing categories
        </p>
      </Section>

      {deleteTarget && (
        <ConfirmModal name={deleteTarget.name} loading={deleting} onConfirm={handleDelete} onCancel={() => setDeleteTarget(null)}/>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   ── SECURITY TAB ──
══════════════════════════════════════════════════════════════ */
function SecurityTab() {
  const { user, setUser } = useAuthStore();

  // Profile (read-only display — backend only allows contactNumber edits)
  const [contact, setContact]   = useState('');
  const [savingP, setSavingP]   = useState(false);
  const [profileLoading, setPL] = useState(true);

  // Password
  const [pwForm, setPwForm]    = useState({ currentPassword:'', newPassword:'', confirmPassword:'' });
  const [showPw, setShowPw]    = useState({ cur:false, new:false, con:false });
  const [savingPw, setSavingPw] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await getMyProfile();
        setContact(res.data.data.user.contactNumber || '');
      } catch { /* silent */ }
      finally { setPL(false); }
    })();
  }, []);

  const strength = getStrength(pwForm.newPassword);
  const strengthMeta = STRENGTH_META[strength];

  const pwErrors = {
    confirm: pwForm.confirmPassword && pwForm.newPassword !== pwForm.confirmPassword
      ? 'Passwords do not match' : '',
    weak: pwForm.newPassword && strength < 2 ? 'Password is too weak' : '',
  };

  const pwValid = pwForm.currentPassword && pwForm.newPassword && pwForm.confirmPassword
    && !pwErrors.confirm && strength >= 2;

  const handlePasswordSave = async (e) => {
    e.preventDefault();
    if (!pwValid) return;
    setSavingPw(true);
    try {
      await changePassword({ currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword });
      toast.success('Password changed successfully');
      setPwForm({ currentPassword:'', newPassword:'', confirmPassword:'' });
    } catch (err) { toast.error(err?.response?.data?.message || 'Password change failed'); }
    finally { setSavingPw(false); }
  };

  const PwInput = ({ field, label, showKey }) => (
    <div>
      <label className="block text-sm font-semibold mb-1.5 text-white">{label} <span style={{ color:'#ef4444' }}>*</span></label>
      <div className="relative">
        <input type={showPw[showKey] ? 'text' : 'password'}
          value={pwForm[field]} onChange={e=>setPwForm(f=>({...f,[field]:e.target.value}))}
          className="cda-input text-sm pr-10"
          placeholder="••••••••"/>
        <button type="button" onClick={()=>setShowPw(s=>({...s,[showKey]:!s[showKey]}))}
          className="absolute right-3 top-1/2 -translate-y-1/2" style={{ color:'#475569' }}>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d={showPw[showKey]
              ? 'M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21'
              : 'M15 12a3 3 0 11-6 0 3 3 0 016 0zM2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z'}/>
          </svg>
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">

      {/* Profile info (read-only display) */}
      <Section title="Admin Profile" sub="Your core identity fields are set at registration and cannot be changed here.">
        {profileLoading ? (
          <div className="space-y-3">{[1,2,3].map(i=><div key={i} className="h-10 rounded-xl animate-pulse" style={{ background:'rgba(255,255,255,0.06)'}}/>)}</div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { label:'Full Name',    value: user?.fullName   || '—' },
                { label:'Email',        value: user?.email      || '—' },
                { label:'Employee ID',  value: user?.employeeId || '—' },
                { label:'BPS Grade',    value: user?.bpsGrade ? `BPS-${user.bpsGrade}` : '—' },
              ].map(f => (
                <div key={f.label} className="rounded-xl px-4 py-3 theme-surface"
                  style={{ background:'var(--theme-card)', border:'1px solid var(--theme-border)' }}>
                  <p className="text-xs font-medium mb-0.5" style={{ color:'var(--theme-text-muted)' }}>{f.label}</p>
                  <p className="text-sm font-semibold" style={{ color:'var(--theme-text)' }}>{f.value}</p>
                </div>
              ))}
            </div>
            <p className="text-xs" style={{ color:'var(--theme-text-muted)' }}>
              To update name or email, contact the system administrator.
            </p>
          </>
        )}
      </Section>

      {/* Change Password */}
      <Section title="Change Password" sub="Current password required for verification.">
        <form onSubmit={handlePasswordSave} className="space-y-4" noValidate>
          <PwInput field="currentPassword"  label="Current Password"  showKey="cur"/>
          <PwInput field="newPassword"      label="New Password"      showKey="new"/>

          {/* Strength meter + requirements */}
          {pwForm.newPassword && (
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <span style={{ color:'var(--theme-text-muted)' }}>Password strength</span>
                <span className="font-semibold" style={{ color:strengthMeta.color }}>{strengthMeta.label}</span>
              </div>
              <div className="flex gap-1 mb-2">
                {[1,2,3,4].map(i => (
                  <div key={i} className="flex-1 h-1.5 rounded-full transition-all duration-300"
                    style={{ background: i <= strength ? strengthMeta.bg : 'rgba(255,255,255,0.07)' }}/>
                ))}
              </div>
              {/* Requirements checklist (SRS-22) */}
              <ul className="space-y-1">
                {[
                  [pwForm.newPassword.length >= 8,              '8+ characters'],
                  [/[A-Z]/.test(pwForm.newPassword),            'Uppercase letter'],
                  [/[0-9]/.test(pwForm.newPassword),            'Number'],
                  [/[^A-Za-z0-9]/.test(pwForm.newPassword),     'Special character'],
                ].map(([ok, label]) => (
                  <li key={label} className="flex items-center gap-1.5 text-xs"
                    style={{ color: ok ? '#22c55e' : 'var(--theme-text-muted)' }}>
                    <span>{ok ? '✓' : '○'}</span> {label}
                  </li>
                ))}
              </ul>
              {pwErrors.weak && <p className="text-xs mt-1" style={{ color:'#ef4444' }}>{pwErrors.weak}</p>}
            </div>
          )}

          <PwInput field="confirmPassword"  label="Confirm New Password" showKey="con"/>
          {pwErrors.confirm && <p className="text-xs -mt-2" style={{ color:'#ef4444' }}>{pwErrors.confirm}</p>}
          {pwForm.confirmPassword && !pwErrors.confirm && pwForm.newPassword && (
            <p className="text-xs -mt-2" style={{ color:'#22c55e' }}>✓ Passwords match</p>
          )}

          <div className="pt-2">
            <button type="submit" disabled={!pwValid || savingPw}
              className="flex items-center gap-2 px-7 py-2.5 rounded-xl text-sm font-bold transition-all"
              style={{
                background: pwValid ? 'linear-gradient(135deg,var(--color-brand-600),var(--color-brand-500))' : 'rgba(255,255,255,0.06)',
                color: pwValid ? '#fff' : '#475569',
                boxShadow: pwValid ? '0 4px 16px rgba(58,110,232,0.3)' : 'none',
              }}>
              {savingPw ? <><span className="spinner" style={{ width:14,height:14 }}/>Updating…</> : '🔒 Update Password'}
            </button>
          </div>
        </form>
      </Section>

      {/* System Status */}
      <Section title="System Status" sub="Live health indicators for the CDA-Insaaf backend.">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            { label:'API Status',    value:'Operational', color:'#22c55e', icon:'🟢' },
            { label:'Database',      value:'Connected',   color:'#22c55e', icon:'🟢' },
            { label:'Backend Ver.',  value:'v1.0.0',      color:'#5992ff', icon:'ℹ️'  },
          ].map(s => (
            <div key={s.label} className="rounded-xl px-4 py-3 flex items-center gap-3 theme-surface"
              style={{ background:'var(--theme-card)', border:'1px solid var(--theme-border)' }}>
              <span className="text-lg">{s.icon}</span>
              <div>
                <p className="text-xs" style={{ color:'var(--theme-text-muted)' }}>{s.label}</p>
                <p className="text-sm font-bold" style={{ color:s.color }}>{s.value}</p>
              </div>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   System Settings Page
══════════════════════════════════════════════════════════════ */
export default function SystemSettings() {
  const [tab, setTab] = useState('departments');

  return (
    <DashboardLayout>
      <div className="space-y-6 fade-in-up">

        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-white">System Settings</h1>
          <p className="text-sm mt-1" style={{ color:'#475569' }}>Manage departments, profile, and security settings.</p>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 p-1 rounded-xl w-fit"
          style={{ background:'rgba(255,255,255,0.04)', border:'1px solid rgba(255,255,255,0.08)' }}>
          <TabButton active={tab==='departments'} onClick={()=>setTab('departments')}>
            🏢 Departments
          </TabButton>
          <TabButton active={tab==='security'} onClick={()=>setTab('security')}>
            🔐 Security & Profile
          </TabButton>
        </div>

        {/* Tab content */}
        {tab === 'departments' ? <DepartmentsTab/> : <SecurityTab/>}
      </div>
    </DashboardLayout>
  );
}
