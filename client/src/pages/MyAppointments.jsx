import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import {
  fetchMyAppointments,
  cancelAppointment,
  selectAppointments,
  selectApptLoading,
  selectApptError,
} from '../features/appointments/appointmentsSlice';
import DashboardLayout from '../layouts/DashboardLayout';

const STATUS_CONFIG = {
  booked:    { label: 'Upcoming',  bg: 'surface-blue',          text: 'primary',            icon: 'event'        },
  completed: { label: 'Completed', bg: 'surface-sage',          text: 'secondary',          icon: 'check_circle' },
  cancelled: { label: 'Cancelled', bg: 'surface-container-high',text: 'on-surface-variant', icon: 'event_busy'   },
  no_show:   { label: 'No Show',   bg: 'surface-warm',          text: 'tertiary',           icon: 'event_busy'   },
};

function formatDT(iso) {
  return new Date(iso).toLocaleString('en-IN', {
    weekday: 'short', day: 'numeric', month: 'short',
    hour: '2-digit', minute: '2-digit',
  });
}

function AppointmentCard({ appt, onCancel }) {
  const cfg = STATUS_CONFIG[appt.status] || STATUS_CONFIG.booked;
  const c   = appt.counselorId;

  return (
    <article className="bg-surface-container-lowest rounded-xl p-4 border border-outline-variant/20 hover:shadow-card transition-all">
      <div className="flex items-start gap-4">
        <div className={`w-14 h-14 rounded-xl bg-${cfg.bg} flex items-center justify-center flex-shrink-0`}>
          <span className="material-symbols-outlined text-primary text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>
            person
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-body-md font-bold text-on-surface">{c?.name || 'Licensed Counselor'}</h3>
              <p className="text-label-sm text-on-surface-variant">
                {c?.counselorProfile?.specialties?.slice(0, 2).join(' · ') || 'General Counselling'}
              </p>
            </div>
            <span className={`flex-shrink-0 px-3 py-1 bg-${cfg.bg} text-${cfg.text} rounded-full text-label-sm font-semibold`}>
              {cfg.label}
            </span>
          </div>
          <div className="mt-3 flex items-center gap-2 text-label-md text-on-surface-variant">
            <span className="material-symbols-outlined text-base">event</span>
            <span>{formatDT(appt.scheduledAt)}</span>
          </div>
          <div className="flex items-center gap-2 text-label-sm text-on-surface-variant mt-1">
            <span className="material-symbols-outlined text-base">schedule</span>
            <span>{appt.duration} min · {appt.type === '1on1' ? '1-on-1 Session' : 'Group'}</span>
          </div>
        </div>
      </div>

      {appt.status === 'booked' && (
        <div className="mt-4 pt-4 border-t border-surface-container flex gap-3">
          <button
            onClick={() => onCancel(appt._id)}
            className="flex-1 h-10 border border-outline-variant text-on-surface-variant rounded-full text-label-md font-semibold hover:border-error hover:text-error transition-all active:scale-95"
          >
            Cancel
          </button>
          <Link
            to={`/counselors/${appt.counselorId?._id}`}
            className="flex-1 h-10 bg-primary text-on-primary rounded-full text-label-md font-semibold flex items-center justify-center hover:scale-[1.02] active:scale-95 transition-all"
          >
            View Counselor
          </Link>
        </div>
      )}
    </article>
  );
}

export default function MyAppointments() {
  const dispatch  = useDispatch();
  const appts     = useSelector(selectAppointments);
  const isLoading = useSelector(selectApptLoading);
  const error     = useSelector(selectApptError);
  const [filter,  setFilter]  = useState('booked');

  useEffect(() => {
    dispatch(fetchMyAppointments());
  }, [dispatch]);

  function handleCancel(id) {
    dispatch(cancelAppointment({ id, reason: 'Cancelled by user' }));
  }

  const displayed = appts.filter(a => filter === 'all' || a.status === filter);

  return (
    <DashboardLayout>
      <div className="px-margin-mobile pt-4 pb-8 max-w-2xl mx-auto space-y-6 animate-slide-up">
        <div className="space-y-1">
          <h1 className="text-headline-lg-mobile font-bold text-on-surface">My Appointments</h1>
          <p className="text-body-md text-on-surface-variant">Manage your counselling sessions</p>
        </div>

        {/* Filter chips */}
        <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-1">
          {[
            { id: 'booked',    label: 'Upcoming'  },
            { id: 'completed', label: 'Completed' },
            { id: 'cancelled', label: 'Cancelled' },
            { id: 'all',       label: 'All'       },
          ].map(f => (
            <button key={f.id} onClick={() => setFilter(f.id)}
              className={`flex-shrink-0 px-5 py-2 rounded-full text-label-md font-medium transition-all active:scale-95 ${
                filter === f.id ? 'bg-primary text-on-primary shadow-sm' : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'
              }`}>
              {f.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="bg-error-container text-on-error-container px-4 py-3 rounded-xl text-label-md font-medium animate-fade-in">
            {error}
          </div>
        )}

        {/* Book a new session CTA */}
        <Link to="/counselors"
          className="flex items-center gap-4 p-4 bg-primary-container rounded-xl hover:shadow-card transition-all active:scale-[0.98]">
          <div className="w-11 h-11 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
            <span className="material-symbols-outlined text-on-primary" style={{ fontVariationSettings: "'FILL' 1" }}>add</span>
          </div>
          <div>
            <p className="text-label-md font-bold text-on-primary-container">Book a new session</p>
            <p className="text-label-sm text-on-primary-container/70">Find a licensed counselor</p>
          </div>
          <span className="ml-auto material-symbols-outlined text-on-primary-container/60">arrow_forward_ios</span>
        </Link>

        {/* Appointments list */}
        {isLoading ? (
          <div className="space-y-4">
            {[1,2,3].map(i => <div key={i} className="h-40 bg-surface-container rounded-xl animate-pulse" />)}
          </div>
        ) : displayed.length === 0 ? (
          <div className="text-center py-16 space-y-3">
            <span className="material-symbols-outlined text-5xl text-on-surface-variant">event_busy</span>
            <h3 className="text-headline-md font-semibold text-on-surface">
              {filter === 'booked' ? 'No upcoming sessions' : 'Nothing here yet'}
            </h3>
            <p className="text-body-md text-on-surface-variant">
              Book a session with a counselor to get started.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {displayed.map(a => <AppointmentCard key={a._id} appt={a} onCancel={handleCancel} />)}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
