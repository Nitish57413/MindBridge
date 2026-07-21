import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../layouts/DashboardLayout';
import api from '../services/api';

const RISK_COLORS = {
  low:      { bg: 'surface-sage',   text: 'secondary',      pill: 'bg-secondary/10 text-secondary'           },
  moderate: { bg: 'surface-blue',   text: 'primary',        pill: 'bg-primary/10 text-primary'               },
  high:     { bg: 'surface-warm',   text: 'critical-amber', pill: 'bg-critical-amber/10 text-critical-amber' },
  critical: { bg: 'amber-50',       text: 'error',          pill: 'bg-error/10 text-error'                   },
};

function ClientCard({ client, riskScore }) {
  const level = riskScore?.level || 'low';
  const cfg   = RISK_COLORS[level] || RISK_COLORS.low;

  return (
    <article className={`bg-${cfg.bg} rounded-xl p-4 border border-outline-variant/20 hover:shadow-card transition-all`}>
      <div className="flex items-start gap-4">
        <div className="w-12 h-12 rounded-full bg-surface-container-lowest flex items-center justify-center flex-shrink-0 border border-outline-variant/20">
          <span className="material-symbols-outlined text-on-surface-variant text-2xl">person</span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-body-md font-bold text-on-surface">{client.name}</h3>
              <p className="text-label-sm text-on-surface-variant">{client.email}</p>
            </div>
            <span className={`flex-shrink-0 px-2 py-0.5 rounded-full text-label-sm font-semibold capitalize ${cfg.pill}`}>
              {level} risk
            </span>
          </div>
          {riskScore && (
            <div className="mt-2 flex items-center gap-3 text-label-sm text-on-surface-variant">
              <span className="flex items-center gap-1">
                <span className="material-symbols-outlined text-base" style={{ fontVariationSettings: "'FILL' 1" }}>
                  {level === 'low' ? 'check_circle' : 'warning'}
                </span>
                Score: {riskScore.score}/100
              </span>
              <span>·</span>
              <span>{new Date(riskScore.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>
            </div>
          )}
        </div>
      </div>
      <div className="flex gap-2 mt-4 pt-3 border-t border-surface-container">
        <Link
          to={`/appointments`}
          className="flex-1 h-9 bg-primary text-on-primary rounded-full text-label-sm font-semibold flex items-center justify-center gap-1.5 hover:scale-[1.02] active:scale-95 transition-all"
        >
          <span className="material-symbols-outlined text-base">event</span>
          Schedule
        </Link>
        <Link
          to={`/chat`}
          className="flex-1 h-9 border border-outline-variant text-on-surface-variant rounded-full text-label-sm font-semibold flex items-center justify-center gap-1.5 hover:border-primary hover:text-primary transition-all"
        >
          <span className="material-symbols-outlined text-base">chat</span>
          Message
        </Link>
      </div>
    </article>
  );
}

export default function CounselorClients() {
  const [clients,    setClients]    = useState([]);
  const [riskMap,    setRiskMap]    = useState({});
  const [isLoading,  setIsLoading]  = useState(true);
  const [search,     setSearch]     = useState('');
  const [filterRisk, setFilterRisk] = useState('all');

  useEffect(() => {
    // /api/appointments/me is role-aware: counselors get appointments where they are counselorId
    api.get('/api/appointments/me?limit=100')
      .then(r => {
        const appts = r.data.appointments || [];
        // Deduplicate by userId
        const seen = new Set();
        const unique = [];
        for (const a of appts) {
          const uid = a.userId?._id || a.userId;
          if (!seen.has(uid) && a.userId) {
            seen.add(uid);
            unique.push(a.userId);
          }
        }
        setClients(unique);
        // Load risk scores for each client
        Promise.allSettled(
          unique.map(u =>
            api.get(`/api/risk/user/${u._id || u}/history?limit=1`)
              .then(r => ({ id: u._id || u, score: (r.data.scores || [])[0] || null }))
          )
        ).then(results => {
          const map = {};
          results.forEach(r => {
            if (r.status === 'fulfilled' && r.value) map[r.value.id] = r.value.score;
          });
          setRiskMap(map);
        });
      })
      .catch(() => {})
      .finally(() => setIsLoading(false));
  }, []);

  const displayed = clients.filter(c => {
    const matchSearch = !search ||
      c.name?.toLowerCase().includes(search.toLowerCase()) ||
      c.email?.toLowerCase().includes(search.toLowerCase());
    const risk  = riskMap[c._id]?.level || 'low';
    const matchRisk = filterRisk === 'all' || risk === filterRisk;
    return matchSearch && matchRisk;
  });

  return (
    <DashboardLayout>
      <div className="px-margin-mobile pt-4 pb-8 max-w-2xl mx-auto space-y-6 animate-slide-up">
        <div className="space-y-1">
          <h1 className="text-headline-lg-mobile font-bold text-on-surface">My Clients</h1>
          <p className="text-body-md text-on-surface-variant">
            {clients.length} client{clients.length !== 1 ? 's' : ''} assigned
          </p>
        </div>

        {/* Search */}
        <div className="relative">
          <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-outline">search</span>
          <input value={search} onChange={e => setSearch(e.target.value)}
            className="w-full h-12 pl-12 pr-4 bg-surface-container-lowest border-none rounded-xl shadow-sm focus:ring-2 focus:ring-primary-container outline-none text-body-md placeholder:text-outline"
            placeholder="Search clients…" />
        </div>

        {/* Risk filter chips */}
        <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-1">
          {['all', 'low', 'moderate', 'high', 'critical'].map(r => (
            <button key={r} onClick={() => setFilterRisk(r)}
              className={`flex-shrink-0 px-4 py-2 rounded-full text-label-sm font-semibold transition-all active:scale-95 capitalize ${
                filterRisk === r
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'
              }`}>
              {r === 'all' ? 'All clients' : `${r} risk`}
            </button>
          ))}
        </div>

        {/* Client list */}
        {isLoading ? (
          <div className="space-y-4">{[1,2,3].map(i => <div key={i} className="h-32 bg-surface-container rounded-xl animate-pulse" />)}</div>
        ) : displayed.length === 0 ? (
          <div className="text-center py-16 space-y-3">
            <span className="material-symbols-outlined text-5xl text-on-surface-variant">people</span>
            <h3 className="text-headline-md font-semibold text-on-surface">
              {clients.length === 0 ? 'No clients yet' : 'No clients match this filter'}
            </h3>
            <p className="text-body-md text-on-surface-variant">
              {clients.length === 0 ? 'Clients with booked appointments will appear here.' : 'Try a different risk filter.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {displayed.map(c => (
              <ClientCard key={c._id} client={c} riskScore={riskMap[c._id]} />
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
