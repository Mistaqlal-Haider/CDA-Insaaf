import { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import useAuthStore from '../../store/authStore';
import { getAllComplaints } from '../../api/adminApi';
import { getMonthlyReport } from '../../api/adminApi';

/* ── Helpers ──────────────────────────────────────────────────── */
const pct = (n, d) => (d === 0 ? 0 : Math.round((n / d) * 100));
const fmtDays = (d) => {
  if (d == null) return '—';
  if (d < 1) return `${Math.round(d * 24)}h`;
  return `${Number(d).toFixed(1)} days`;
};
const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

/* ── KPI Card ─────────────────────────────────────────────────── */
function KpiCard({ label, value, sub, color, loading, icon }) {
  const C = {
    green:  { bg:'rgba(34,197,94,0.1)',   border:'rgba(34,197,94,0.28)',   ic:'#22c55e' },
    blue:   { bg:'rgba(58,110,232,0.1)',  border:'rgba(58,110,232,0.25)',  ic:'#5992ff' },
    orange: { bg:'rgba(245,158,11,0.1)',  border:'rgba(245,158,11,0.25)', ic:'#f59e0b' },
    red:    { bg:'rgba(239,68,68,0.1)',   border:'rgba(239,68,68,0.25)',   ic:'#ef4444' },
  }[color] || {};
  return (
    <div className="glass-card rounded-2xl p-5" style={{ border:`1px solid ${C.border}`, background:C.bg }}>
      <div className="flex items-start justify-between mb-3">
        <p className="text-xs font-semibold uppercase tracking-wider" style={{ color:'#64748b' }}>{label}</p>
        <span style={{ color:C.ic }}>{icon}</span>
      </div>
      {loading
        ? <div className="h-9 w-24 rounded-xl animate-pulse" style={{ background:'rgba(255,255,255,0.08)' }}/>
        : <p className="text-4xl font-extrabold text-white leading-none">{value}</p>}
      {sub && <p className="text-xs mt-2" style={{ color:'#475569' }}>{sub}</p>}
    </div>
  );
}

/* ── CSS Donut (status distribution) ─────────────────────────── */
function DonutChart({ segments }) {
  // segments: [{ label, count, color }]
  const total = segments.reduce((s,x)=>s+x.count,0);
  if (total === 0) return <p className="text-sm text-center py-8" style={{ color:'#334155' }}>No data yet</p>;

  let cum = 0;
  const stops = segments.map(seg => {
    const s = pct(seg.count, total);
    const from = cum; cum += s;
    return { ...seg, from, to: cum };
  });

  const gradient = stops.map(s => `${s.color} ${s.from}% ${s.to}%`).join(', ');

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="relative w-36 h-36 rounded-full shrink-0"
        style={{ background:`conic-gradient(${gradient})` }}>
        <div className="absolute inset-[20%] rounded-full flex flex-col items-center justify-center shadow-inner"
          style={{ background:'var(--theme-bg)' }}>
          <p className="text-2xl font-extrabold leading-none" style={{ color:'var(--theme-text)' }}>{total}</p>
          <p className="text-xs mt-1" style={{ color:'var(--theme-text-muted)' }}>total</p>
        </div>
      </div>
      <div className="w-full space-y-2">
        {stops.map(s => (
          <div key={s.label} className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background:s.color }}/>
              <span style={{ color:'#94a3b8' }}>{s.label}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-20 h-1.5 rounded-full overflow-hidden" style={{ background:'rgba(255,255,255,0.07)' }}>
                <div className="h-full rounded-full" style={{ width:`${pct(s.count,total)}%`, background:s.color }}/>
              </div>
              <span className="font-bold text-white w-8 text-right">{s.count}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── CSS Bar chart (monthly trend) ────────────────────────────── */
function BarChart({ bars, loading }) {
  const max = Math.max(...bars.map(b => b.value), 1);
  return (
    <div className="flex items-end gap-2 h-36 w-full">
      {loading
        ? Array(6).fill(0).map((_,i)=>(
          <div key={i} className="flex-1 flex flex-col items-center gap-1">
            <div className="w-full rounded-t-lg animate-pulse" style={{ height:`${30+i*10}%`, background:'rgba(255,255,255,0.06)' }}/>
            <div className="h-3 w-6 rounded animate-pulse" style={{ background:'rgba(255,255,255,0.04)' }}/>
          </div>
        ))
        : bars.map(b => {
          const h = Math.max(pct(b.value, max), 4);
          const isCurrentMonth = b.isCurrent;
          return (
            <div key={b.label} className="flex-1 flex flex-col items-center gap-1.5 group">
              <span className="text-xs font-bold mb-1"
                style={{ color: b.value > 0 ? 'var(--color-brand-400)' : '#64748b' }}>{b.value}</span>
              <div className="w-full rounded-t-lg transition-all duration-300 relative"
                style={{
                  height:`${h}%`,
                  background: isCurrentMonth
                    ? 'linear-gradient(180deg,var(--color-brand-500),var(--color-brand-700))'
                    : 'rgba(58,110,232,0.25)',
                  border: isCurrentMonth ? '1px solid var(--color-brand-500)' : '1px solid rgba(58,110,232,0.15)',
                }}/>
              <span className="text-xs" style={{ color: isCurrentMonth ? 'var(--color-brand-400)' : '#475569' }}>{b.label}</span>
            </div>
          );
        })
      }
    </div>
  );
}

/* ── SLA Progress Bar ─────────────────────────────────────────── */
function SlaBar({ value, loading }) {
  const color = value >= 80 ? '#22c55e' : value >= 50 ? '#f59e0b' : '#ef4444';
  return (
    <div>
      <div className="flex justify-between text-xs mb-2">
        <span style={{ color:'#64748b' }}>SLA compliance</span>
        {loading
          ? <div className="h-3 w-10 rounded animate-pulse" style={{ background:'rgba(255,255,255,0.08)' }}/>
          : <span className="font-bold" style={{ color }}>{value}%</span>}
      </div>
      <div className="w-full h-2.5 rounded-full overflow-hidden" style={{ background:'rgba(255,255,255,0.07)' }}>
        <div className="h-full rounded-full transition-all duration-700"
          style={{ width: loading ? '0%' : `${value}%`, background: color }}/>
      </div>
      <p className="text-xs mt-1.5" style={{ color:'#475569' }}>Target: 48-hour resolution window</p>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   Admin Reports Page
══════════════════════════════════════════════════════════════ */
export default function AdminReports() {
  const { user } = useAuthStore();
  const [complaints, setComplaints] = useState([]);
  const [monthlyBars, setMonthlyBars] = useState([]);
  const [loading, setLoading]       = useState(true);
  const [barsLoading, setBarsLoading] = useState(true);

  /* ── Fetch dept complaints ─────────────────────────────────── */
  const fetchComplaints = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAllComplaints();
      setComplaints(res.data.data.complaints || []);
    } catch { toast.error('Failed to load performance data'); }
    finally { setLoading(false); }
  }, []);

  /* ── Fetch last 6 months for trend chart ────────────────────── */
  const fetchTrend = useCallback(async () => {
    setBarsLoading(true);
    try {
      const now = new Date();
      const months = Array.from({ length: 6 }, (_, i) => {
        const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
        return { year: d.getFullYear(), month: d.getMonth() + 1, label: MONTH_NAMES[d.getMonth()], isCurrent: i === 5 };
      });
      const results = await Promise.allSettled(
        months.map(m => getMonthlyReport({ year: m.year, month: m.month }))
      );
      const bars = months.map((m, i) => ({
        label: m.label,
        isCurrent: m.isCurrent,
        value: results[i].status === 'fulfilled'
          ? (results[i].value.data.data.summary?.totalReceived || 0)
          : 0,
      }));
      setMonthlyBars(bars);
    } catch { /* silent */ }
    finally { setBarsLoading(false); }
  }, []);

  useEffect(() => { fetchComplaints(); fetchTrend(); }, [fetchComplaints, fetchTrend]);

  /* ── Compute KPIs ─────────────────────────────────────────── */
  const total     = complaints.length;
  const resolved  = complaints.filter(c => ['Resolved','Closed'].includes(c.status)).length;
  const pending   = complaints.filter(c => c.status === 'Pending').length;
  const active    = complaints.filter(c => ['Under Review','In-Progress'].includes(c.status)).length;
  const resRate   = pct(resolved, total);

  // Avg resolution days from resolved tickets
  const resolvedSet = complaints.filter(c => c.resolvedAt && c.createdAt);
  const avgDays = resolvedSet.length === 0 ? null
    : resolvedSet.reduce((sum, c) => {
        const ms = new Date(c.resolvedAt) - new Date(c.createdAt);
        return sum + ms / 86400000;
      }, 0) / resolvedSet.length;

  // SLA = % resolved within 2 days
  const slaTickets = resolvedSet.filter(c => {
    const days = (new Date(c.resolvedAt) - new Date(c.createdAt)) / 86400000;
    return days <= 2;
  });
  const slaRate = pct(slaTickets.length, resolvedSet.length || 1);

  // High priority backlog = open tickets idle >72h
  const highBacklog = complaints.filter(c => {
    if (['Resolved','Closed'].includes(c.status)) return false;
    const hrs = (Date.now() - new Date(c.lastActionAt || c.createdAt)) / 3600000;
    return hrs > 72;
  }).length;

  // Status distribution for donut
  const donutSegments = [
    { label:'Pending',    count: pending, color:'#f59e0b' },
    { label:'Active',     count: active,  color:'#c084fc' },
    { label:'Resolved',   count: resolved,color:'#22c55e' },
  ].filter(s => s.count > 0);

  // Category breakdown
  const catMap = {};
  complaints.forEach(c => { catMap[c.category] = (catMap[c.category]||0)+1; });
  const catBars = Object.entries(catMap).sort((a,b)=>b[1]-a[1]);
  const maxCat  = Math.max(...catBars.map(([,v])=>v), 1);

  const Svg = ({ d }) => (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d={d}/>
    </svg>
  );

  return (
    <DashboardLayout>
      <div className="space-y-8 fade-in-up">

        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Performance Reports</h1>
            <p className="text-sm mt-1" style={{ color:'#475569' }}>
              {user?.department} Department
            </p>
          </div>
          <button onClick={fetchComplaints}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors"
            style={{ background:'rgba(255,255,255,0.06)', color:'#94a3b8', border:'1px solid rgba(255,255,255,0.1)' }}
            onMouseEnter={e=>e.currentTarget.style.background='rgba(255,255,255,0.1)'}
            onMouseLeave={e=>e.currentTarget.style.background='rgba(255,255,255,0.06)'}>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
            </svg>
            Refresh
          </button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiCard
            label="Resolution Rate" color={resRate>=70?'green':resRate>=40?'orange':'red'}
            value={`${resRate}%`} loading={loading}
            sub={`${resolved} of ${total} tickets resolved`}
            icon={<Svg d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/>}
          />
          <KpiCard
            label="Avg. Resolution Time" color={avgDays===null?'blue':avgDays<=2?'green':avgDays<=5?'orange':'red'}
            value={fmtDays(avgDays)} loading={loading}
            sub={avgDays===null?'No resolved tickets yet':`48h SLA target`}
            icon={<Svg d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>}
          />
          <KpiCard
            label="SLA Compliance" color={slaRate>=80?'green':slaRate>=50?'orange':'red'}
            value={`${slaRate}%`} loading={loading}
            sub={`${slaTickets.length} of ${resolvedSet.length} within 48h`}
            icon={<Svg d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"/>}
          />
          <KpiCard
            label="High-Priority Backlog" color={highBacklog===0?'green':highBacklog<=3?'orange':'red'}
            value={highBacklog} loading={loading}
            sub="Tickets idle > 72 hours"
            icon={<Svg d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>}
          />
        </div>

        {/* Charts row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* Donut — Status Distribution */}
          <div className="rounded-2xl p-6 backdrop-blur-md"
            style={{ border:'1px solid rgba(255,255,255,0.08)', background:'rgba(255,255,255,0.04)' }}>
            <div className="mb-5">
              <h2 className="text-base font-bold text-white">Status Distribution</h2>
              <p className="text-xs mt-0.5" style={{ color:'#475569' }}>Current ticket state breakdown</p>
            </div>
            {loading
              ? <div className="flex justify-center py-8">
                  <div className="w-36 h-36 rounded-full animate-pulse" style={{ background:'rgba(255,255,255,0.06)' }}/>
                </div>
              : <DonutChart segments={donutSegments}/>}
          </div>

          {/* SLA + bar charts */}
          <div className="space-y-6">
            {/* SLA bar */}
            <div className="rounded-2xl p-6 backdrop-blur-md"
              style={{ border:'1px solid rgba(255,255,255,0.08)', background:'rgba(255,255,255,0.04)' }}>
              <h2 className="text-base font-bold text-white mb-4">SLA Performance</h2>
              <SlaBar value={slaRate} loading={loading}/>
              <div className="mt-5 grid grid-cols-3 gap-3 text-center">
                {[
                  { label:'Total',    value: total,    color:'#94a3b8' },
                  { label:'Resolved', value: resolved,  color:'#22c55e' },
                  { label:'Pending',  value: pending,   color:'#f59e0b' },
                ].map(s => (
                  <div key={s.label} className="rounded-xl p-3" style={{ background:'rgba(255,255,255,0.04)' }}>
                    {loading
                      ? <div className="h-6 w-8 mx-auto rounded animate-pulse" style={{ background:'rgba(255,255,255,0.08)' }}/>
                      : <p className="text-xl font-extrabold" style={{ color:s.color }}>{s.value}</p>}
                    <p className="text-xs mt-0.5" style={{ color:'#475569' }}>{s.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Monthly Trend Bar Chart */}
        <div className="rounded-2xl p-6 backdrop-blur-md"
          style={{ border:'1px solid rgba(255,255,255,0.08)', background:'rgba(255,255,255,0.04)' }}>
          <div className="mb-5">
            <h2 className="text-base font-bold text-white">Monthly Grievances Trend</h2>
            <p className="text-xs mt-0.5" style={{ color:'#475569' }}>
              Tickets received over the last 6 months ({user?.role === 'Super Admin' ? 'all departments' : 'your department'})
            </p>
          </div>
          <BarChart bars={monthlyBars} loading={barsLoading}/>
        </div>

        {/* Category Breakdown */}
        <div className="rounded-2xl p-6 backdrop-blur-md"
          style={{ border:'1px solid rgba(255,255,255,0.08)', background:'rgba(255,255,255,0.04)' }}>
          <div className="mb-5">
            <h2 className="text-base font-bold text-white">Tickets by Category</h2>
            <p className="text-xs mt-0.5" style={{ color:'#475569' }}>Breakdown of complaint types in your department</p>
          </div>
          {loading ? (
            <div className="space-y-3">
              {[1,2,3].map(i=><div key={i} className="h-8 rounded-xl animate-pulse" style={{ background:'rgba(255,255,255,0.05)' }}/>)}
            </div>
          ) : catBars.length === 0 ? (
            <p className="text-sm text-center py-8" style={{ color:'#334155' }}>No complaints yet in this department</p>
          ) : (
            <div className="space-y-3">
              {catBars.map(([cat, count]) => (
                <div key={cat} className="flex items-center gap-4">
                  <span className="text-sm font-medium text-white w-28 shrink-0">{cat}</span>
                  <div className="flex-1 h-2.5 rounded-full overflow-hidden" style={{ background:'rgba(255,255,255,0.07)' }}>
                    <div className="h-full rounded-full transition-all duration-500"
                      style={{ width:`${pct(count, maxCat)}%`, background:'linear-gradient(90deg,var(--color-brand-600),var(--color-brand-400))' }}/>
                  </div>
                  <span className="text-sm font-bold text-white w-8 text-right">{count}</span>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </DashboardLayout>
  );
}
