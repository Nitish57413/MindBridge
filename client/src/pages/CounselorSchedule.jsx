import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import DashboardLayout from '../layouts/DashboardLayout';
import api from '../services/api';

const STATUS_STYLES = {
  booked:    { text: 'primary',   bg: 'surface-blue', icon: 'event'            },
  completed: { text: 'secondary', bg: 'surface-sage',  icon: 'check_circle'    },
  cancelled: { text: 'outline',   bg: 'surface-container-high', icon: 'event_busy' },
  no_show:   { text: 'tertiary',  bg: 'surface-warm',  icon: 'person_off'      },
};

function formatDT(iso) {
  return new Date(iso).toLocaleString('en-IN', {
    weekday: 'short', day: 'numeric', month: 'short',
    hour: '2-digit', minute: '2-digit',
  });
}

function SessionRow({ appt, onComplete }) {
  const cfg = STATUS_STYLES[appt.status] || STATUS_STYLES.booked;
  const client = appt.userId;

  return (
    <div className="flex items-center gap-4 p-4 bg-surface-container-lowest rounded-xl border border-outline-variant/20 hover:shadow-card transition-all">
      <div className={`w-12 h-12 rounded-xl bg-${cfg.bg} flex items-center justify-center flex-shrink-0`}>
        <span className={`material-symbols-outlined text-${cfg.text}`} style={{ fontVariationSettings: "'FILL' 1" }}>
          {cfg.icon}
        </span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-label-md font-bold text-on-surface truncate">
          {client?.name || 'Client'}
        </p>
        <p className="text-label-sm text-on-surface-variant">{formatDT(appt.scheduledAt)}</p>
        <p className="text-label-sm text-outline">{appt.duration || 50} min · {appt.type || '1-on-1'}</p>
      </div>
      <div className="flex flex-col items-end gap-2 flex-shrink-0">
        <span className={`px-2 py-0.5 rounded-full text-label-sm font-semibold bg-${cfg.bg} text-${cfg.text} capitalize`}>
          {appt.status}
        </span>
        {appt.status === 'booked' && new Date(appt.scheduledAt) <= new Date() && (
          <button
            onClick={() => onComplete(appt._id)}
            className="text-label-sm font-semibold text-secondary hover:underline"
          >
            Mark done
          </button>
        )}
      </div>
    </div>
  );
}

export default function CounselorSchedule() {
  const [appts,    setAppts]    = useState([]);
  const [isLoading,setIsLoading]= useState(true);
  const [filter,   setFilter]   = useState('booked');

  useEffect(() => {
    // Role-aware: counselors get sessions where they are counselorId
    api.get('/api/appointments/me?limit=100')
      .then(r => setAppts(r.data.appointments || []))
      .catch(() => {})
      .finally(() => setIsLoading(false));
  }, []);


  async function markComplete(id) {
    try {
      // Counselors use the PUT appointment endpoint to update status
      await api.put(`/api/appointments/${id}`, { status: 'completed' });
      setAppts(prev => prev.map(a => a._id === id ? { ...a, status: 'completed' } : a));
    } catch { /* ignore */ }
  }

  const displayed = appts.filter(a => filter === 'all' ? true : a.status === filter);

  // Group by date
  const grouped = {};
  for (const a of displayed) {
    const day = new Date(a.scheduledAt).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
    if (!grouped[day]) grouped[day] = [];
    grouped[day].push(a);
  }

  return (
    <DashboardLayout>
      <div className="px-margin-mobile pt-4 pb-8 max-w-2xl mx-auto space-y-6 animate-slide-up">
        <div className="space-y-1">
          <h1 className="text-headline-lg-mobile font-bold text-on-surface">My Schedule</h1>
          <p className="text-body-md text-on-surface-variant">Upcoming client sessions</p>
        </div>

        {/* Filter chips */}
        <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-1">
          {['booked','completed','all'].map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`flex-shrink-0 px-5 py-2 rounded-full text-label-md font-medium transition-all active:scale-95 capitalize ${
                filter === f ? 'bg-primary text-on-primary shadow-sm' : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'
              }`}>
              {f === 'all' ? 'All sessions' : f}
            </button>
          ))}
        </div>

        {/* New session CTA */}
        <Link to="/group-sessions"
          className="flex items-center gap-4 p-4 bg-surface-blue rounded-xl hover:shadow-card transition-all active:scale-[0.98]">
          <div className="w-11 h-11 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
            <span className="material-symbols-outlined text-on-primary" style={{ fontVariationSettings: "'FILL' 1" }}>add</span>
          </div>
          <div>
            <p className="text-label-md font-bold text-primary">Create Group Session</p>
            <p className="text-label-sm text-on-surface-variant">Schedule a group therapy session</p>
          </div>
          <span className="ml-auto material-symbols-outlined text-primary/60">arrow_forward_ios</span>
        </Link>

        {isLoading ? (
          <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="h-24 bg-surface-container rounded-xl animate-pulse" />)}</div>
        ) : Object.keys(grouped).length === 0 ? (
          <div className="text-center py-16 space-y-3">
            <span className="material-symbols-outlined text-5xl text-on-surface-variant">calendar_today</span>
            <h3 className="text-headline-md font-semibold text-on-surface">
              {filter === 'booked' ? 'No upcoming sessions' : 'No sessions here'}
            </h3>
            <p className="text-body-md text-on-surface-variant">Sessions booked by your clients will appear here.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {Object.entries(grouped).map(([day, sessions]) => (
              <div key={day} className="space-y-3">
                <h2 className="text-label-md font-bold text-on-surface-variant uppercase tracking-wider">{day}</h2>
                {sessions.map(a => (
                  <SessionRow key={a._id} appt={a} onComplete={markComplete} />
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
