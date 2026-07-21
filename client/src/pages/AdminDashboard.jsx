import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../layouts/DashboardLayout';
import api from '../services/api';

// ── Helpers ───────────────────────────────────────────────────────────────
function KPICard({ label, value, icon, bg = 'surface-container-low', urgent = false, trend }) {
  return (
    <div className={`bg-${bg} p-4 rounded-xl border border-outline-variant/10 space-y-2 shadow-sm`}>
      <div className="flex items-center justify-between">
        <p className={`text-label-sm font-semibold uppercase tracking-wider ${urgent ? 'text-critical-amber' : 'text-on-surface-variant'}`}>{label}</p>
        <span className={`material-symbols-outlined text-[18px] ${urgent ? 'text-critical-amber' : 'text-on-surface-variant'}`}
          style={{ fontVariationSettings: "'FILL' 1" }}>{icon}</span>
      </div>
      <p className={`text-[28px] font-bold leading-none ${urgent ? 'text-critical-amber' : 'text-on-surface'}`}>{value ?? '—'}</p>
      {trend && <p className="text-label-sm text-secondary flex items-center gap-1"><span className="material-symbols-outlined text-[14px]">trending_up</span>{trend}</p>}
    </div>
  );
}

function MoodBar({ day, avg }) {
  const pct = avg ? ((avg / 10) * 100).toFixed(0) : 0;
  const color = avg >= 7 ? 'secondary' : avg >= 4 ? 'critical-amber' : 'error';
  return (
    <div className="flex flex-col items-center gap-1.5 flex-1">
      <div className="w-full h-24 bg-surface-container rounded-lg overflow-hidden flex flex-col justify-end">
        <div className={`bg-${color} rounded-lg transition-all duration-500`} style={{ height: `${pct}%` }} />
      </div>
      <p className="text-[10px] text-outline font-semibold uppercase">{day}</p>
    </div>
  );
}

function ReportRow({ report, onAction }) {
  const REASON_COLOR = {
    Harassment: 'critical-amber', Spam: 'tertiary', harmful_content: 'error',
  };
  const color = REASON_COLOR[report.reason] || 'outline';
  return (
    <tr className="hover:bg-surface-container-low transition-colors cursor-pointer border-b border-surface-container last:border-0">
      <td className="px-4 py-3 text-label-md font-semibold text-on-surface">#{String(report._id).slice(-4).toUpperCase()}</td>
      <td className="px-4 py-3">
        <span className={`inline-flex items-center gap-1 text-${color} text-label-sm font-semibold`}>
          <span className="material-symbols-outlined text-[14px]" style={{ fontVariationSettings: "'FILL' 1" }}>warning</span>
          {report.reason?.slice(0, 24)}
        </span>
      </td>
      <td className="px-4 py-3 text-label-sm text-on-surface-variant">{report.contentType}</td>
      <td className="px-4 py-3">
        <span className="px-2 py-0.5 bg-surface-warm text-tertiary rounded-full text-label-sm font-semibold capitalize">{report.status}</span>
      </td>
      <td className="px-4 py-3">
        <div className="flex gap-2">
          <button onClick={() => onAction(report._id, 'dismiss')}
            className="px-3 py-1 text-label-sm font-semibold text-on-surface-variant border border-outline-variant rounded-full hover:bg-surface-container transition-all">
            Dismiss
          </button>
          <button onClick={() => onAction(report._id, 'action')}
            className="px-3 py-1 text-label-sm font-semibold text-on-primary bg-error rounded-full hover:opacity-90 transition-all">
            Action
          </button>
        </div>
      </td>
    </tr>
  );
}

export default function AdminDashboard() {
  const [analytics, setAnalytics] = useState(null);
  const [reports,   setReports]   = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [tab,       setTab]       = useState('analytics'); // analytics | moderation | users

  useEffect(() => {
    Promise.all([
      api.get('/api/admin/analytics').then(r => setAnalytics(r.data.analytics)),
      api.get('/api/reports?status=pending&limit=10').then(r => setReports(r.data.reports || [])),
    ]).finally(() => setIsLoading(false));
  }, []);

  async function handleReportAction(id, action) {
    try {
      await api.put(`/api/reports/${id}/review`, { action });
      setReports(prev => prev.filter(r => r._id !== id));
    } catch { /* ignore */ }
  }

  const trend = analytics?.checkins?.moodTrend || [];
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return (
    <DashboardLayout>
      <div className="px-margin-mobile pt-4 pb-10 max-w-4xl mx-auto space-y-6 animate-slide-up">

        {/* Header */}
        <div className="space-y-1">
          <h1 className="text-headline-lg-mobile font-bold text-on-surface">Admin Dashboard</h1>
          <p className="text-body-md text-on-surface-variant">Real-time engagement & risk monitoring</p>
        </div>

        {/* Tab bar */}
        <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-1">
          {[
            { id: 'analytics',  label: 'Analytics',  icon: 'analytics' },
            { id: 'moderation', label: 'Moderation', icon: 'gavel'     },
            { id: 'users',      label: 'Users',      icon: 'manage_accounts' },
          ].map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`flex-shrink-0 flex items-center gap-2 px-5 py-2.5 rounded-full text-label-md font-semibold transition-all active:scale-95 ${
                tab === t.id ? 'bg-primary text-on-primary shadow-sm' : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'
              }`}>
              <span className="material-symbols-outlined text-[16px]" style={tab === t.id ? { fontVariationSettings: "'FILL' 1" } : {}}>{t.icon}</span>
              {t.label}
            </button>
          ))}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-2 gap-4">
            {[1,2,3,4].map(i => <div key={i} className="h-24 bg-surface-container rounded-xl animate-pulse" />)}
          </div>
        ) : (
          <>
            {/* ── ANALYTICS TAB ─────────────────────────────────────────── */}
            {tab === 'analytics' && (
              <div className="space-y-6">
                {/* KPI Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <KPICard label="Total Users"    value={analytics?.users?.total}         icon="group"         />
                  <KPICard label="Check-ins (7d)" value={analytics?.checkins?.thisWeek}   icon="check_circle"  trend="this week" />
                  <KPICard label="Open Escalations" value={analytics?.escalations?.open}  icon="warning"       bg="surface-warm" urgent={analytics?.escalations?.open > 0} />
                  <KPICard label="Active Rooms"   value={analytics?.rooms?.active}        icon="groups"        />
                </div>

                {/* Mood Trend Chart */}
                <div className="bg-surface-container-lowest rounded-xl p-5 border border-outline-variant/10 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-body-md font-bold text-on-surface">Avg Mood — 14 Day Trend</h3>
                    <span className="text-label-sm text-on-surface-variant">Scale 1–10</span>
                  </div>
                  {trend.length > 0 ? (
                    <div className="flex items-end gap-2 h-28">
                      {trend.slice(-7).map((d, i) => (
                        <MoodBar key={d._id} day={days[i]} avg={d.avgMood} />
                      ))}
                    </div>
                  ) : (
                    <p className="text-label-md text-on-surface-variant text-center py-8">No mood data yet</p>
                  )}
                </div>

                {/* Users by role */}
                <div className="bg-surface-container-lowest rounded-xl p-5 border border-outline-variant/10 shadow-sm">
                  <h3 className="text-body-md font-bold text-on-surface mb-4">Users by Role</h3>
                  <div className="space-y-3">
                    {Object.entries(analytics?.users?.byRole || {}).map(([role, count]) => {
                      const total = analytics?.users?.total || 1;
                      const pct = ((count / total) * 100).toFixed(0);
                      return (
                        <div key={role} className="space-y-1">
                          <div className="flex justify-between text-label-sm text-on-surface-variant">
                            <span className="capitalize">{role.replace('_', ' ')}</span>
                            <span className="font-semibold">{count} ({pct}%)</span>
                          </div>
                          <div className="h-2 bg-surface-container rounded-full overflow-hidden">
                            <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Appointment stats */}
                <div className="grid grid-cols-2 gap-3">
                  <KPICard label="Total Appts"   value={analytics?.appointments?.total}    icon="event"        />
                  <KPICard label="Completion %" value={`${analytics?.appointments?.completionRate}%`} icon="event_available" trend="completed" />
                </div>
              </div>
            )}

            {/* ── MODERATION TAB ─────────────────────────────────────────── */}
            {tab === 'moderation' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-headline-md font-bold text-on-surface">Moderation Queue</h2>
                  {reports.length > 0 && (
                    <span className="px-3 py-1 bg-error-container text-on-error-container text-label-sm font-semibold rounded-full">
                      {reports.length} pending
                    </span>
                  )}
                </div>
                {reports.length === 0 ? (
                  <div className="text-center py-16 space-y-3">
                    <span className="material-symbols-outlined text-5xl text-secondary" style={{ fontVariationSettings: "'FILL' 1" }}>verified_user</span>
                    <h3 className="text-headline-md font-semibold text-on-surface">Queue is clear</h3>
                    <p className="text-body-md text-on-surface-variant">No pending reports right now.</p>
                  </div>
                ) : (
                  <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/10 overflow-hidden shadow-sm">
                    <table className="w-full text-left">
                      <thead className="bg-surface-container-low">
                        <tr>
                          {['ID', 'Reason', 'Type', 'Status', 'Actions'].map(h => (
                            <th key={h} className="px-4 py-3 text-label-sm font-semibold text-on-surface-variant uppercase tracking-wider">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {reports.map(r => <ReportRow key={r._id} report={r} onAction={handleReportAction} />)}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* ── USERS TAB ─────────────────────────────────────────────── */}
            {tab === 'users' && <AdminUsers />}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}

// Inline sub-component for user management
function AdminUsers() {
  const [users,    setUsers]    = useState([]);
  const [isLoading,setIsLoading]= useState(true);
  const [search,   setSearch]   = useState('');

  useEffect(() => {
    api.get('/api/admin/users?limit=50')
      .then(r => setUsers(r.data.users || []))
      .finally(() => setIsLoading(false));
  }, []);

  async function setStatus(id, status) {
    await api.put(`/api/admin/users/${id}/status`, { status });
    setUsers(prev => prev.map(u => u._id === id ? { ...u, status } : u));
  }

  const filtered = users.filter(u =>
    !search || u.name?.toLowerCase().includes(search.toLowerCase()) || u.email?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="relative">
        <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-outline">search</span>
        <input value={search} onChange={e => setSearch(e.target.value)}
          className="w-full h-12 pl-12 pr-4 bg-surface-container-lowest border-none rounded-xl shadow-sm focus:ring-2 focus:ring-primary-container outline-none text-body-md placeholder:text-outline"
          placeholder="Search users by name or email…" />
      </div>
      {isLoading ? (
        <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="h-16 bg-surface-container rounded-xl animate-pulse" />)}</div>
      ) : (
        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/10 overflow-hidden shadow-sm">
          <table className="w-full text-left">
            <thead className="bg-surface-container-low">
              <tr>
                {['Name', 'Role', 'Status', 'Actions'].map(h => (
                  <th key={h} className="px-4 py-3 text-label-sm font-semibold text-on-surface-variant uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map(u => (
                <tr key={u._id} className="border-b border-surface-container last:border-0 hover:bg-surface-container-low transition-colors">
                  <td className="px-4 py-3">
                    <p className="text-label-md font-semibold text-on-surface">{u.name}</p>
                    <p className="text-label-sm text-on-surface-variant">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 bg-surface-blue text-primary rounded-full text-label-sm font-semibold capitalize">{u.role?.replace('_',' ')}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-label-sm font-semibold capitalize ${u.status === 'active' ? 'text-secondary' : 'text-error'}`}>{u.status}</span>
                  </td>
                  <td className="px-4 py-3">
                    {u.status === 'active' ? (
                      <button onClick={() => setStatus(u._id, 'suspended')}
                        className="px-3 py-1 text-label-sm font-semibold text-error border border-error/30 rounded-full hover:bg-error-container transition-all">
                        Suspend
                      </button>
                    ) : (
                      <button onClick={() => setStatus(u._id, 'active')}
                        className="px-3 py-1 text-label-sm font-semibold text-secondary border border-secondary/30 rounded-full hover:bg-surface-sage transition-all">
                        Activate
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
