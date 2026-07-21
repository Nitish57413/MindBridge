import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  fetchMyCheckins,
  fetchStreak,
  deleteCheckin,
  selectCheckins,
  selectStreak,
  selectCheckinLoading,
} from '../features/checkin/checkinSlice';
import DashboardLayout from '../layouts/DashboardLayout';

const MOOD_MAP = {
  1: '😫', 2: '😫', 3: '😔', 4: '😔',
  5: '😐', 6: '😐', 7: '😊', 8: '😊',
  9: '🤩', 10: '🤩',
};

function MoodBadge({ score }) {
  const emoji = MOOD_MAP[score] || '😐';
  const color = score <= 3 ? 'bg-surface-warm' : score <= 5 ? 'bg-surface-container' : score <= 7 ? 'bg-surface-sage' : 'bg-surface-blue';
  return (
    <div className={`w-11 h-11 rounded-full ${color} flex items-center justify-center text-2xl flex-shrink-0`}>
      {emoji}
    </div>
  );
}

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric',
  });
}

export default function CheckInHistory() {
  const dispatch = useDispatch();
  const checkins  = useSelector(selectCheckins);
  const streak    = useSelector(selectStreak);
  const isLoading = useSelector(selectCheckinLoading);

  useEffect(() => {
    dispatch(fetchMyCheckins({ page: 1, limit: 20 }));
    dispatch(fetchStreak());
  }, [dispatch]);

  async function handleDelete(id, e) {
    e.preventDefault();
    if (window.confirm('Delete this check-in? This cannot be undone.')) {
      dispatch(deleteCheckin(id));
    }
  }

  return (
    <DashboardLayout>
      <div className="px-margin-mobile pt-6 pb-8 max-w-lg mx-auto space-y-6 animate-slide-up">

        {/* ── Header ──────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between">
          <h1 className="text-headline-lg-mobile font-bold text-on-surface">Your Journey</h1>
          <Link to="/checkin" className="btn-primary py-2 px-4 text-label-md">
            + Check-In
          </Link>
        </div>

        {/* ── Streak stats ─────────────────────────────────────────────── */}
        {streak && (
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Current streak', value: `${streak.currentStreak}d`, icon: 'local_fire_department', color: 'text-primary' },
              { label: 'Longest streak', value: `${streak.longestStreak}d`, icon: 'emoji_events',          color: 'text-critical-amber' },
              { label: 'Total logs',     value: streak.totalCheckins,       icon: 'calendar_month',         color: 'text-secondary' },
            ].map(({ label, value, icon, color }) => (
              <div key={label} className="bg-surface-container-low rounded-xl p-3 text-center border border-white/50">
                <span className={`material-symbols-outlined ${color}`} style={{ fontVariationSettings: "'FILL' 1" }}>{icon}</span>
                <p className="text-headline-md font-bold text-on-surface mt-1">{value}</p>
                <p className="text-label-sm text-on-surface-variant">{label}</p>
              </div>
            ))}
          </div>
        )}

        {/* ── List ────────────────────────────────────────────────────── */}
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 bg-surface-container rounded-xl animate-pulse" />
            ))}
          </div>
        ) : checkins.length === 0 ? (
          <div className="text-center py-12 space-y-3">
            <span className="material-symbols-outlined text-5xl text-on-surface-variant">mood</span>
            <h2 className="text-headline-md font-semibold text-on-surface">No check-ins yet</h2>
            <p className="text-body-md text-on-surface-variant">Start your daily check-in to build your streak.</p>
            <Link to="/checkin" className="btn-primary inline-flex">Start now</Link>
          </div>
        ) : (
          <div className="space-y-3">
            {checkins.map((c) => (
              <Link
                key={c._id}
                to={`/checkin/${c._id}`}
                className="flex items-center gap-4 bg-surface-container-lowest rounded-xl p-4 border border-outline-variant/30 hover:shadow-card transition-all active:scale-95 group"
              >
                <MoodBadge score={c.moodScore} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className="text-body-md font-semibold text-on-surface">
                      Mood: {c.moodScore}/10
                    </p>
                    <p className="text-label-sm text-on-surface-variant">{formatDate(c.createdAt)}</p>
                  </div>
                  {c.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      {c.tags.slice(0, 4).map((tag) => (
                        <span key={tag} className="text-label-sm px-2 py-0.5 bg-surface-blue text-primary rounded-full capitalize">
                          {tag}
                        </span>
                      ))}
                      {c.tags.length > 4 && (
                        <span className="text-label-sm px-2 py-0.5 bg-surface-container text-on-surface-variant rounded-full">
                          +{c.tags.length - 4}
                        </span>
                      )}
                    </div>
                  )}
                  {c.journalText && (
                    <p className="text-label-sm text-on-surface-variant mt-1 truncate">{c.journalText}</p>
                  )}
                </div>
                <button
                  onClick={(e) => handleDelete(c._id, e)}
                  className="opacity-0 group-hover:opacity-100 p-2 text-on-surface-variant hover:text-critical-amber transition-all rounded-full hover:bg-surface-container"
                  title="Delete"
                >
                  <span className="material-symbols-outlined text-lg">delete</span>
                </button>
              </Link>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
