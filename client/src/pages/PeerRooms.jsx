import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  fetchRooms,
  selectRooms,
  selectRoomsLoading,
} from '../features/rooms/roomsSlice';
import DashboardLayout from '../layouts/DashboardLayout';

const TOPIC_COLORS = [
  'surface-blue', 'surface-sage', 'surface-lavender',
  'surface-warm', 'secondary-container',
];

const FEATURED_TOPICS = [
  { label: 'Anxiety & Stress',    icon: 'filter_drama'    },
  { label: 'Sleep Issues',        icon: 'nights_stay'     },
  { label: 'Relationship Support',icon: 'favorite'        },
  { label: 'Grief & Loss',        icon: 'spa'             },
  { label: 'Late Night Support',  icon: 'bedtime'         },
  { label: 'General Support',     icon: 'groups'          },
];

export default function PeerRooms() {
  const dispatch  = useDispatch();
  const rooms     = useSelector(selectRooms);
  const isLoading = useSelector(selectRoomsLoading);

  useEffect(() => {
    dispatch(fetchRooms({ limit: 30 }));
  }, [dispatch]);

  return (
    <DashboardLayout>
      <div className="px-margin-mobile pt-4 pb-8 max-w-2xl mx-auto space-y-8 animate-slide-up">

        {/* ── Header ──────────────────────────────────────────────────── */}
        <div className="space-y-1">
          <h1 className="text-headline-lg-mobile font-bold text-on-surface">Peer Support Rooms</h1>
          <p className="text-body-md text-on-surface-variant">Anonymous spaces. Your name stays private.</p>
        </div>

        {/* ── Privacy notice ──────────────────────────────────────────── */}
        <div className="bg-surface-blue flex items-center gap-3 px-4 py-3 rounded-xl border border-primary-container/10">
          <span className="material-symbols-outlined text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>lock</span>
          <p className="text-label-md text-primary font-medium">
            You'll be assigned a random alias — no one sees your real name
          </p>
        </div>

        {/* ── Browse by topic ─────────────────────────────────────────── */}
        <section className="space-y-4">
          <h2 className="text-headline-md font-semibold text-on-surface">Browse by Topic</h2>
          <div className="flex gap-2 overflow-x-auto pb-1 hide-scrollbar">
            {FEATURED_TOPICS.map(({ label, icon }, i) => (
              <button
                key={label}
                onClick={() => dispatch(fetchRooms({ topic: label }))}
                className={`flex-shrink-0 flex items-center gap-2 px-4 py-2 bg-${TOPIC_COLORS[i % TOPIC_COLORS.length]} rounded-full text-label-md font-medium text-on-surface border border-white/50 hover:shadow-card transition-all active:scale-95`}
              >
                <span className="material-symbols-outlined text-base">{icon}</span>
                {label}
              </button>
            ))}
          </div>
        </section>

        {/* ── Room list ────────────────────────────────────────────────── */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-headline-md font-semibold text-on-surface">Open Rooms</h2>
            <button
              onClick={() => dispatch(fetchRooms({ limit: 30 }))}
              className="text-label-md text-primary font-semibold hover:underline"
            >
              Refresh
            </button>
          </div>

          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => <div key={i} className="h-24 bg-surface-container rounded-xl animate-pulse" />)}
            </div>
          ) : rooms.length === 0 ? (
            <div className="text-center py-12 space-y-3">
              <span className="material-symbols-outlined text-5xl text-on-surface-variant">groups</span>
              <h3 className="text-headline-md font-semibold text-on-surface">No open rooms right now</h3>
              <p className="text-body-md text-on-surface-variant">Check back later or start a conversation with a counselor.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {rooms.map((room, i) => {
                const pct = (room.participantCount / room.maxCapacity) * 100;
                const isFull = room.participantCount >= room.maxCapacity;
                return (
                  <Link
                    key={room._id}
                    to={`/rooms/${room._id}`}
                    className={`block bg-surface-container-lowest rounded-xl p-4 border border-outline-variant/30 hover:shadow-card transition-all active:scale-[0.98] group ${isFull ? 'opacity-60 pointer-events-none' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className={`w-12 h-12 rounded-full bg-${TOPIC_COLORS[i % TOPIC_COLORS.length]} flex items-center justify-center flex-shrink-0`}>
                        <span className="material-symbols-outlined text-primary">groups</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <h3 className="text-body-md font-bold text-on-surface truncate">{room.name}</h3>
                          {isFull && (
                            <span className="text-label-sm text-on-surface-variant bg-surface-container px-2 py-0.5 rounded-full">Full</span>
                          )}
                        </div>
                        {room.topic && (
                          <p className="text-label-md text-on-surface-variant truncate">{room.topic}</p>
                        )}
                        <div className="flex items-center gap-3 mt-2">
                          <span className="text-label-sm text-on-surface-variant flex items-center gap-1">
                            <span className="material-symbols-outlined text-sm">person</span>
                            {room.participantCount}/{room.maxCapacity}
                          </span>
                          <div className="flex-1 h-1.5 bg-surface-container rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${pct >= 90 ? 'bg-critical-amber' : 'bg-primary'}`}
                              style={{ width: `${Math.min(100, pct)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                      <span className="material-symbols-outlined text-on-surface-variant group-hover:text-primary transition-colors">arrow_forward_ios</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
