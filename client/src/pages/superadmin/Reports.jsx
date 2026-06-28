import { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { getDepartmentPerformance } from '../../api/adminApi';

/* ── Dept color palette (distinct per dept) ───────────────────── */
const DEPT_COLORS = {
  HR:             '#5992ff',
  Finance:        '#22c55e',
  IT:             '#c084fc',
  Engineering:    '#f59e0b',
  Administration: '#38bdf8',
  Legal:          '#fb923c',
  Procurement:    '#f472b6',
};
const getDeptColor = (dept) => DEPT_COLORS[dept] || '#94a3b8';

/* ── Helpers ──────────────────────────────────────────────────── */
const pct = (n, d) => (d === 0 ? 0 : Math.round((n / d) * 100));
const fmtDays = (d) => {
  if (d == null) return '—';
  if (d < 1) return `${Math.round(d * 24)}h`;
  return `${Number(d).toFixed(1)}d`;
};
const rateColor = (r) => r >= 70 ? '#22c55e' : r >= 40 ? '#f59e0b' : '#ef4444';

/* ── Stat Card ─────────────────────────────────────────────────── */
function StatCard({ label, value, sub, icon, color }) {
  const C = {
    blue:   { bg:'rgba(58,110,232,0.12)',  border:'rgba(58,110,232,0.25)',  ic:'#5992ff' },
    green:  { bg:'rgba(34,197,94,0.1)',    border:'rgba(34,197,94,0.25)',   ic:'#22c55e' },
    orange: { bg:'rgba(245,158,11,0.1)',   border:'rgba(245,158,11,0.25)', ic:'#f59e0b' },
    red:    { bg:'rgba(239,68,68,0.1)',    border:'rgba(239,68,68,0.25)',   ic:'#ef4444' },
  }[color] || { bg:'rgba(255,255,255,0.05)', border:'rgba(255,255,255,0.1)', ic:'#64748b' };

  return (
    <div
      className="glass-card rounded-2xl p-5 flex items-start gap-4 transition-all"
      style={{ background: C.bg, border: `1px solid ${C.border}` }}
    >
      <div className="p-2.5 rounded-xl shrink-0" style={{ background:'rgba(255,255,255,0.06)' }}>
        <span style={{ color: C.ic }}>{icon}</span>
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wider mb-1" style={{ color:'#64748b' }}>{label}</p>
        <p className="text-3xl font-extrabold text-white leading-none">{value ?? '—'}</p>
        {sub && <p className="text-xs mt-1.5" style={{ color:'#475569' }}>{sub}</p>}
      </div>
    </div>
  );
}

const Svg = ({ d }) => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d={d}/>
  </svg>
);

/* ── Horizontal Status Bar (per dept row) ─────────────────────── */
function StatusBar({ dept, data, maxTotal }) {
  const total     = data.totalTickets    || 0;
  const resolved  = data.resolvedTickets || 0;
  const pending   = data.pendingTickets  != null ? data.pendingTickets : total - resolved;
  const barWidth  = pct(total, maxTotal || 1);
  const resolvedW = pct(resolved, total || 1);
  const pendingW  = pct(pending,  total || 1);
  const rate      = pct(resolved, total);

  return (
    <div className="flex items-center gap-4">
      <span className="text-xs font-semibold text-slate-700 dark:text-white w-24 shrink-0 truncate">{dept}</span>
      <div className="flex-1 h-3 rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800/60">
        <div className="h-full flex rounded-full overflow-hidden" style={{ width:`${Math.max(barWidth, 4)}%` }}>
          <div className="h-full bg-emerald-500" style={{ width:`${resolvedW}%` }}/>
          <div className="h-full bg-amber-500"   style={{ width:`${pendingW}%` }}/>
        </div>
      </div>
      <span className="text-xs font-bold w-10 text-right" style={{ color: rateColor(rate) }}>{rate}%</span>
      <span className="text-xs w-8 text-right text-slate-500 dark:text-slate-400">{total}</span>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   Super Admin Global Reports
══════════════════════════════════════════════════════════════ */
export default function SuperAdminReports() {
  const [rows, setRows]       = useState([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getDepartmentPerformance();
      setRows(res.data.data.performance || []);
    } catch { toast.error('Failed to load performance data'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  /* ── Global KPIs ─────────────────────────────────────────── */
  const totalTickets   = rows.reduce((s,r) => s + (r.totalTickets   || 0), 0);
  const totalResolved  = rows.reduce((s,r) => s + (r.resolvedTickets|| 0), 0);
  const globalRate     = pct(totalResolved, totalTickets);
  const avgRes = rows.length === 0 ? null
    : rows.filter(r=>r.avgResolutionDays!=null).reduce((s,r)=>s+r.avgResolutionDays,0)
      / (rows.filter(r=>r.avgResolutionDays!=null).length || 1);

  const bottlenecks = rows.filter(r => {
    const rate = pct(r.resolvedTickets||0, r.totalTickets||1);
    return (100 - rate) > 50 || (r.avgResolutionDays || 0) > 2;
  });

  // Sort by resolution rate desc for leaderboard
  const ranked = [...rows].sort((a,b) =>
    pct(b.resolvedTickets||0,b.totalTickets||1) - pct(a.resolvedTickets||0,a.totalTickets||1)
  );
  const topDept  = ranked[0]?.department;
  const maxTotal = Math.max(...rows.map(r=>r.totalTickets||0), 1);

  const SkeletonRow = () => (
    <tr>{[120,80,80,80,80,60].map((w,i)=>(
      <td key={i} className="px-5 py-4">
        <div className="h-4 rounded-lg animate-pulse bg-slate-200 dark:bg-slate-800/60" style={{ width:w }}/>
      </td>
    ))}</tr>
  );

  return (
    <DashboardLayout>
      <div className="space-y-8 fade-in-up">

        {/* ── Header ─────────────────────────────────────────── */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Global Performance Reports</h1>
            <p className="text-sm mt-1 text-slate-500 dark:text-slate-400">
              Cross-department comparison
            </p>
          </div>
          <button onClick={fetch}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors
              bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-200
              dark:bg-white/5 dark:hover:bg-white/10 dark:text-slate-400 dark:border-white/10"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
            </svg>
            Refresh
          </button>
        </div>

        {/* ── Global KPI cards ───────────────────────────────── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard label="Total Grievances"      value={loading?'—':totalTickets}  color="blue"
            sub="All departments combined"
            icon={<Svg d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>}/>
          <StatCard label="Global Resolution Rate" value={loading?'—':`${globalRate}%`}
            color={globalRate>=70?'green':globalRate>=40?'orange':'red'}
            sub={`${totalResolved} of ${totalTickets} resolved`}
            icon={<Svg d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>}/>
          <StatCard label="Avg. Resolution Time" value={loading?'—':fmtDays(avgRes)}
            color={avgRes===null?'blue':avgRes<=2?'green':avgRes<=5?'orange':'red'}
            sub="48-hour SLA target" icon={<Svg d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>}/>
          <StatCard label="Bottleneck Departments" value={loading?'—':bottlenecks.length}
            color={bottlenecks.length===0?'green':bottlenecks.length<=2?'orange':'red'}
            sub="Exceeding SLA or >50% backlog"
            icon={<Svg d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>}/>
        </div>

        {/* ── Bottleneck Alert ─────────────────────────────────── */}
        {!loading && bottlenecks.length > 0 && (
          <div className="bg-white dark:bg-slate-900/40 border border-slate-200/60 dark:border-slate-800/80 rounded-2xl p-6 shadow-sm">

            {/* Alert header */}
            <div className="flex items-center gap-2.5 mb-5">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                style={{ background:'rgba(239,68,68,0.08)', border:'1px solid rgba(239,68,68,0.2)' }}>
                <svg className="w-4 h-4" style={{ color:'#dc2626' }} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
                </svg>
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">SLA Bottleneck Alert</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">Departments exceeding SLA or carrying &gt;50% unresolved backlog</p>
              </div>
              <span className="ml-auto text-xs px-2.5 py-1 rounded-full font-bold"
                style={{ background:'rgba(239,68,68,0.1)', color:'#dc2626', border:'1px solid rgba(239,68,68,0.2)' }}>
                {bottlenecks.length} dept{bottlenecks.length>1?'s':''}
              </span>
            </div>

            {/* Department alert cards grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {bottlenecks.map(r => {
                const rate        = pct(r.resolvedTickets||0, r.totalTickets||1);
                const slaBreached = (r.avgResolutionDays||0) > 2;
                const backlogHigh = (100-rate) > 50;
                const accentColor = slaBreached ? '#ef4444' : '#f59e0b';
                return (
                  <div key={r.department}
                    className="flex items-start gap-0 overflow-hidden rounded-xl
                      bg-slate-50 border border-slate-200/40
                      dark:bg-slate-900/60 dark:border-slate-800/50">

                    {/* Left accent strip */}
                    <div className="w-1 self-stretch shrink-0"
                      style={{ background: accentColor }} />

                    {/* Card body */}
                    <div className="flex-1 px-4 py-3 min-w-0">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="w-2 h-2 rounded-full shrink-0"
                          style={{ background: getDeptColor(r.department) }} />
                        <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{r.department}</p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {slaBreached && (
                          <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-semibold
                            bg-red-50 text-red-700 border border-red-200
                            dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/50">
                            ⏱ {fmtDays(r.avgResolutionDays)} avg · SLA: 2d
                          </span>
                        )}
                        {backlogHigh && (
                          <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-semibold
                            bg-amber-50 text-amber-800 border border-amber-200
                            dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900/50">
                            📥 {100-rate}% backlog
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Department Leaderboard Table ─────────────────────── */}
        <div>
          <div className="flex items-center gap-3 mb-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Department Leaderboard</h2>
            <span className="text-xs px-2.5 py-1 rounded-full font-medium
              bg-slate-100 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400
              border border-slate-200 dark:border-slate-700/60">
              Ranked by resolution rate
            </span>
          </div>

          <div className="rounded-2xl overflow-hidden bg-white dark:bg-slate-900/40 border border-slate-200/60 dark:border-slate-800/80 shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800/80">
                    {['Rank','Department','Total','Resolved','Pending','Res. Rate','Avg. Time'].map(h=>(
                      <th key={h}
                        className="text-left px-5 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading
                    ? [1,2,3,4,5].map(i=><SkeletonRow key={i}/>)
                    : ranked.length === 0
                    ? (
                      <tr><td colSpan={7} className="text-center py-14">
                        <p className="font-semibold text-slate-700 dark:text-white">No performance data yet</p>
                        <p className="text-xs mt-1 text-slate-400">Data appears once complaints are submitted and processed.</p>
                      </td></tr>
                    )
                    : ranked.map((r, idx) => {
                      const rate    = pct(r.resolvedTickets||0, r.totalTickets||1);
                      const pending = r.pendingTickets != null ? r.pendingTickets : (r.totalTickets||0) - (r.resolvedTickets||0);
                      const isTop   = r.department === topDept && (r.totalTickets||0) > 0;
                      const isBottleneck = bottlenecks.find(b=>b.department===r.department);

                      return (
                        <tr key={r.department}
                          className="border-b border-slate-100 dark:border-transparent last:border-0 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/20">

                          {/* Rank */}
                          <td className="px-5 py-4">
                            <span className="text-sm font-bold"
                              style={{ color: idx===0?'#f59e0b':idx===1?'#94a3b8':idx===2?'#fb923c':'#475569' }}>
                              {idx===0?'🥇':idx===1?'🥈':idx===2?'🥉':`#${idx+1}`}
                            </span>
                          </td>

                          {/* Dept name */}
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-2.5">
                              <span className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ background:getDeptColor(r.department) }}/>
                              <span className="font-semibold text-slate-800 dark:text-white">{r.department}</span>
                              {isTop && (
                                <span className="text-xs px-2 py-0.5 rounded-full font-bold"
                                  style={{ background:'rgba(34,197,94,0.15)', color:'#22c55e', border:'1px solid rgba(34,197,94,0.3)' }}>
                                  ⭐ Top
                                </span>
                              )}
                              {isBottleneck && (
                                <span className="text-xs px-2 py-0.5 rounded-full font-bold"
                                  style={{ background:'rgba(239,68,68,0.12)', color:'#ef4444', border:'1px solid rgba(239,68,68,0.25)' }}>
                                  ⚠️
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Total */}
                          <td className="px-5 py-4 font-semibold text-slate-800 dark:text-white">{r.totalTickets||0}</td>

                          {/* Resolved */}
                          <td className="px-5 py-4">
                            <span className="font-semibold" style={{ color:'#22c55e' }}>{r.resolvedTickets||0}</span>
                          </td>

                          {/* Pending */}
                          <td className="px-5 py-4">
                            <span className="font-semibold" style={{ color: pending>0?'#f59e0b':'#94a3b8' }}>{pending}</span>
                          </td>

                          {/* Resolution Rate */}
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-2">
                              <div className="w-16 h-1.5 rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800/60">
                                <div className="h-full rounded-full" style={{ width:`${rate}%`, background:rateColor(rate) }}/>
                              </div>
                              <span className="text-xs font-bold" style={{ color:rateColor(rate) }}>{rate}%</span>
                            </div>
                          </td>

                          {/* Avg time */}
                          <td className="px-5 py-4">
                            <span className="text-sm font-semibold"
                              style={{ color: !r.avgResolutionDays?'#94a3b8':r.avgResolutionDays<=2?'#22c55e':r.avgResolutionDays<=5?'#f59e0b':'#ef4444' }}>
                              {fmtDays(r.avgResolutionDays)}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* ── Status Comparison — Horizontal Bars ─────────────── */}
        <div className="bg-white dark:bg-slate-900/40 border border-slate-200/60 dark:border-slate-800/80 rounded-2xl p-6 shadow-sm">
          <div className="mb-5">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Status Comparison — All Departments</h2>
            <p className="text-xs mt-0.5 text-slate-500 dark:text-slate-400">
              Bar width proportional to total ticket count · Green = Resolved · Amber = Pending
            </p>
          </div>

          {/* Legend */}
          <div className="flex items-center gap-6 mb-5">
            {[['Resolved','bg-emerald-500'],['Pending','bg-amber-500']].map(([l,cls])=>(
              <div key={l} className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className={`w-3 h-3 rounded-sm ${cls}`}/>
                {l}
              </div>
            ))}
          </div>

          {loading
            ? <div className="space-y-3">
                {[1,2,3,4].map(i=><div key={i} className="h-8 rounded-xl animate-pulse bg-slate-100 dark:bg-slate-800/60"/>)}
              </div>
            : rows.length === 0
            ? <p className="text-sm text-center py-8 text-slate-400">No data yet — complaints will populate this chart once processed.</p>
            : (
              <div className="space-y-3.5">
                {[...rows].sort((a,b)=>(b.totalTickets||0)-(a.totalTickets||0)).map(r => (
                  <StatusBar key={r.department} dept={r.department} data={r} maxTotal={maxTotal}/>
                ))}
              </div>
            )}

          {/* Axis labels */}
          {!loading && rows.length > 0 && (
            <div className="flex justify-between mt-4 text-xs text-slate-400 dark:text-slate-500">
              <span>0</span><span>{Math.round(maxTotal/2)}</span><span>{maxTotal}</span>
            </div>
          )}
        </div>

      </div>
    </DashboardLayout>
  );
}
