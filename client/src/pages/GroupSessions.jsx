import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  fetchGroupSessions,
  bookGroupSession,
  cancelGroupBooking,
  selectGroupSessions,
  selectGroupSessionLoading,
  selectGroupSessionBooking,
} from '../features/groupSessions/groupSessionsSlice';
import DashboardLayout from '../layouts/DashboardLayout';

const TOPIC_COLORS = ['surface-blue', 'surface-sage', 'surface-lavender', 'surface-warm'];

function formatDateTime(iso) {
  return new Date(iso).toLocaleString('en-IN', {
    weekday: 'short', day: 'numeric', month: 'short',
    hour: '2-digit', minute: '2-digit',
  });
}

function SessionCard({ session, onBook, onCancel, isBooked, isBooking }) {
  const pct      = ((session.participantCount || 0) / session.maxCapacity) * 100;
  const isFull   = session.status === 'full';
  const colorIdx = (session.title?.charCodeAt(0) || 0) % TOPIC_COLORS.length;
  const isPast   = new Date(session.scheduledAt) < new Date();

  return (
    <article className="bg-surface-container-lowest rounded-xl p-5 border border-outline-variant/20 hover:shadow-card transition-all space-y-4">
      <div className="flex items-start gap-4">
        <div className={`w-14 h-14 rounded-xl bg-${TOPIC_COLORS[colorIdx]} flex items-center justify-center flex-shrink-0`}>
          <span className="material-symbols-outlined text-primary text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>
            groups
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-body-md font-bold text-on-surface">{session.title}</h3>
          {session.topic && <p className="text-label-md text-on-surface-variant">{session.topic}</p>}
          <p className="text-label-sm text-primary font-semibold mt-1">
            {session.counselorId?.name || 'Licensed Counselor'}
          </p>
        </div>
        {isFull && (
          <span className="flex-shrink-0 px-3 py-1 bg-surface-container-high text-on-surface-variant text-label-sm rounded-full">
            Full
          </span>
        )}
        {isPast && !isFull && (
          <span className="flex-shrink-0 px-3 py-1 bg-surface-container-high text-on-surface-variant text-label-sm rounded-full">
            Ended
          </span>
        )}
      </div>

      {/* Description */}
      {session.description && (
        <p className="text-label-sm text-on-surface-variant line-clamp-2">{session.description}</p>
      )}

      {/* Date / duration row */}
      <div className="flex items-center gap-4 text-label-md text-on-surface-variant">
        <span className="flex items-center gap-1.5">
          <span className="material-symbols-outlined text-base">event</span>
          {formatDateTime(session.scheduledAt)}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="material-symbols-outlined text-base">schedule</span>
          {session.duration} min
        </span>
      </div>

      {/* Capacity bar */}
      <div className="space-y-1.5">
        <div className="flex justify-between text-label-sm text-on-surface-variant">
          <span>{session.participantCount || 0}/{session.maxCapacity} participants</span>
          <span>{isFull ? 'Full' : `${session.maxCapacity - (session.participantCount || 0)} spots left`}</span>
        </div>
        <div className="h-1.5 bg-surface-container rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${pct >= 90 ? 'bg-critical-amber' : 'bg-secondary'}`}
            style={{ width: `${Math.min(100, pct)}%` }}
          />
        </div>
      </div>

      {/* Action */}
      {!isPast && (
        <div className="flex gap-3">
          {isBooked ? (
            <button
              onClick={() => onCancel(session._id)}
              disabled={isBooking}
              className="flex-1 h-11 border border-outline-variant text-on-surface-variant rounded-full text-label-md font-semibold hover:border-error hover:text-error transition-all active:scale-95 disabled:opacity-50"
            >
              Cancel Booking
            </button>
          ) : (
            <button
              onClick={() => onBook(session._id)}
              disabled={isFull || isBooking}
              className="flex-1 h-11 bg-primary text-on-primary rounded-full text-label-md font-semibold shadow-sm hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isFull ? 'Session Full' : isBooking ? 'Booking…' : 'Book a Seat'}
            </button>
          )}
        </div>
      )}
    </article>
  );
}

export default function GroupSessions() {
  const dispatch  = useDispatch();
  const sessions  = useSelector(selectGroupSessions);
  const isLoading = useSelector(selectGroupSessionLoading);
  const isBooking = useSelector(selectGroupSessionBooking);
  const [error,      setError]      = useState('');
  const [myBookings, setMyBookings] = useState(new Set());

  useEffect(() => {
    dispatch(fetchGroupSessions({ limit: 30 }));
  }, [dispatch]);

  async function handleBook(id) {
    setError('');
    const result = await dispatch(bookGroupSession(id));
    if (bookGroupSession.fulfilled.match(result)) {
      setMyBookings(prev => new Set([...prev, id]));
    } else {
      setError(result.payload || 'Failed to book session');
    }
  }

  async function handleCancel(id) {
    setError('');
    const result = await dispatch(cancelGroupBooking(id));
    if (cancelGroupBooking.fulfilled.match(result)) {
      setMyBookings(prev => { const s = new Set(prev); s.delete(id); return s; });
    } else {
      setError(result.payload || 'Failed to cancel booking');
    }
  }

  return (
    <DashboardLayout>
      <div className="px-margin-mobile pt-4 pb-8 max-w-2xl mx-auto space-y-6 animate-slide-up">
        <div className="space-y-1">
          <h1 className="text-headline-lg-mobile font-bold text-on-surface">Group Therapy Sessions</h1>
          <p className="text-body-md text-on-surface-variant">Facilitated by licensed counselors. Safe, structured support.</p>
        </div>

        {/* Info card */}
        <div className="bg-surface-sage flex items-start gap-3 p-4 rounded-xl">
          <span className="material-symbols-outlined text-secondary text-2xl flex-shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>groups</span>
          <div>
            <p className="text-label-md font-bold text-secondary">What is group therapy?</p>
            <p className="text-label-sm text-secondary/80 mt-0.5">Small, confidential groups guided by a professional. Share, listen, and heal together.</p>
          </div>
        </div>

        {error && (
          <div className="bg-error-container text-on-error-container px-4 py-3 rounded-xl text-label-md font-medium animate-fade-in">
            {error}
          </div>
        )}

        {isLoading ? (
          <div className="space-y-4">
            {[1,2,3].map(i => <div key={i} className="h-52 bg-surface-container rounded-xl animate-pulse" />)}
          </div>
        ) : sessions.length === 0 ? (
          <div className="text-center py-16 space-y-3">
            <span className="material-symbols-outlined text-5xl text-on-surface-variant">event_busy</span>
            <h3 className="text-headline-md font-semibold text-on-surface">No sessions scheduled</h3>
            <p className="text-body-md text-on-surface-variant">Check back later for upcoming group sessions.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {sessions.map(s => (
              <SessionCard
                key={s._id}
                session={s}
                isBooked={myBookings.has(s._id) || s.isBooked}
                isBooking={isBooking}
                onBook={handleBook}
                onCancel={handleCancel}
              />
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
