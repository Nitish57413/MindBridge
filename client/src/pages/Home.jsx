import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useEffect, useState } from 'react';
import { selectUser } from '../features/auth/authSlice';
import DashboardLayout from '../layouts/DashboardLayout';
import api from '../services/api';

const QUICK_ACTIONS = [
  { to: '/checkin',       icon: 'mood',          label: 'Daily Check-In',  bg: 'surface-blue',    text: 'primary',    desc: 'Log your mood & journal' },
  { to: '/rooms',         icon: 'groups',        label: 'Peer Rooms',      bg: 'surface-sage',    text: 'secondary',  desc: 'Connect anonymously'     },
  { to: '/counselors',    icon: 'psychology',    label: 'Find Counselor',  bg: 'surface-warm',    text: 'tertiary',   desc: 'Book a session'          },
  { to: '/resources',     icon: 'library_books', label: 'Resources',       bg: 'surface-lavender',text: 'primary',    desc: 'Articles & exercises'    },
];

const RISK_COLORS = {
  low:      { bg: 'surface-sage',   text: 'secondary',       icon: 'check_circle',  label: 'Low'      },
  moderate: { bg: 'surface-blue',   text: 'primary',         icon: 'info',          label: 'Moderate' },
  high:     { bg: 'surface-warm',   text: 'tertiary',        icon: 'warning',       label: 'High'     },
  critical: { bg: 'amber-50',       text: 'critical-amber',  icon: 'emergency',     label: 'Critical' },
};

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatApptTime(iso) {
  return new Date(iso).toLocaleString('en-IN', {
    weekday: 'short', day: 'numeric', month: 'short',
    hour: '2-digit', minute: '2-digit',
  });
}

export default function Home() {
  const user      = useSelector(selectUser);
  const firstName = user?.name?.split(' ')[0] || 'there';

  const [streak,      setStreak]      = useState(null);
  const [risk,        setRisk]        = useState(null);
  const [nextAppt,    setNextAppt]    = useState(null);
  const [isLoading,   setIsLoading]   = useState(true);

  useEffect(() => {
    let alive = true;
    Promise.all([
      api.get('/api/checkins/streak/me').then(r => alive && setStreak(r.data)),
      api.get('/api/risk/me/latest').then(r => alive && setRisk(r.data.riskScore)),
      api.get('/api/appointments/me?status=booked&limit=1')
        .then(r => alive && setNextAppt((r.data.appointments || [])[0] || null)),
    ])
      .catch(() => {})
      .finally(() => alive && setIsLoading(false));
    return () => { alive = false; };
  }, []);


  const riskCfg = RISK_COLORS[risk?.level] || null;

  return (
    <DashboardLayout>
      <div className="px-margin-mobile pt-6 pb-8 max-w-lg mx-auto space-y-6 animate-slide-up">

        {/* ── Greeting ───────────────────────────────────────────────── */}
        <section className="flex items-center justify-between">
          <div className="space-y-0.5">
            <h1 className="text-headline-lg-mobile font-bold text-on-surface">
              {getGreeting()}, {firstName} 🌿
            </h1>
            <p className="text-body-md text-on-surface-variant">How are you feeling today?</p>
          </div>
          {/* Streak badge */}
          {streak !== null && (
            <div className="flex flex-col items-center bg-secondary-container rounded-xl px-4 py-2">
              <span className="text-xl">🔥</span>
              <span className="text-label-md font-bold text-on-secondary-container leading-none">{streak.current}</span>
              <span className="text-label-sm text-on-secondary-container/70">day streak</span>
            </div>
          )}
        </section>

        {/* ── Risk Widget — only shown when risk is moderate/high/critical ── */}
        {!isLoading && riskCfg && risk?.level !== 'low' && (
          <section className={`bg-${riskCfg.bg} border border-${riskCfg.text}/20 rounded-xl p-4 flex items-center gap-4 animate-fade-in`}>
            <div className={`w-11 h-11 rounded-full bg-${riskCfg.text}/10 flex items-center justify-center flex-shrink-0`}>
              <span className={`material-symbols-outlined text-${riskCfg.text} text-2xl`}
                style={{ fontVariationSettings: "'FILL' 1" }}>
                {riskCfg.icon}
              </span>
            </div>
            <div className="flex-1">
              <p className={`text-label-md font-bold text-${riskCfg.text}`}>
                {riskCfg.label} risk detected
              </p>
              <p className="text-label-sm text-on-surface-variant mt-0.5">
                Score: {risk.score}/100 · A counselor may reach out.
              </p>
            </div>
            <Link to="/counselors"
              className={`flex-shrink-0 text-label-sm font-semibold text-${riskCfg.text} hover:underline`}>
              Get help
            </Link>
          </section>
        )}

        {/* ── Today's check-in CTA ───────────────────────────────────── */}
        <section>
          <div className="bg-primary rounded-xl p-5 shadow-card relative overflow-hidden">
            <div className="absolute -top-6 -right-6 w-28 h-28 bg-white/10 rounded-full" />
            <div className="absolute -bottom-8 -right-2 w-20 h-20 bg-white/5 rounded-full" />
            <div className="relative z-10 flex items-center justify-between">
              <div className="space-y-1.5">
                <p className="text-label-sm text-on-primary/70 uppercase tracking-widest">Today's check-in</p>
                <h2 className="text-headline-md font-bold text-on-primary">Take a moment</h2>
                <p className="text-body-md text-on-primary/80">Log your mood to keep your streak alive.</p>
              </div>
              <Link
                to="/checkin"
                className="flex-shrink-0 w-12 h-12 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition-colors active:scale-95"
              >
                <span className="material-symbols-outlined text-on-primary text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>
                  arrow_forward
                </span>
              </Link>
            </div>
          </div>
        </section>

        {/* ── Next appointment banner ────────────────────────────────── */}
        {nextAppt && (
          <section className="bg-surface-container-lowest rounded-xl p-4 border border-primary/10 flex items-center gap-4 shadow-sm animate-fade-in">
            <div className="w-11 h-11 rounded-xl bg-surface-blue flex items-center justify-center flex-shrink-0">
              <span className="material-symbols-outlined text-primary text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>event</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-label-sm text-on-surface-variant">Next session</p>
              <p className="text-label-md font-bold text-on-surface truncate">
                {nextAppt.counselorId?.name || 'Your counselor'}
              </p>
              <p className="text-label-sm text-primary font-semibold">{formatApptTime(nextAppt.scheduledAt)}</p>
            </div>
            <Link to="/appointments"
              className="flex-shrink-0 text-label-sm font-semibold text-primary hover:underline">
              View
            </Link>
          </section>
        )}

        {/* ── Quick Actions Grid ──────────────────────────────────────── */}
        <section className="space-y-3">
          <h2 className="text-headline-md font-semibold text-on-surface">What would you like to do?</h2>
          <div className="grid grid-cols-2 gap-3">
            {QUICK_ACTIONS.map(({ to, icon, label, bg, text, desc }) => (
              <Link
                key={to}
                to={to}
                className={`bg-${bg} rounded-xl p-4 flex flex-col gap-3 hover:shadow-card transition-all duration-200 active:scale-95 border border-white/50`}
              >
                <span className={`material-symbols-outlined text-${text} text-2xl`} style={{ fontVariationSettings: "'FILL' 1" }}>
                  {icon}
                </span>
                <div>
                  <p className={`text-label-md font-semibold text-${text}`}>{label}</p>
                  <p className="text-label-sm text-on-surface-variant mt-0.5">{desc}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* ── Crisis resources — always visible ─────────────────────── */}
        <section>
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center">
                <span className="material-symbols-outlined text-critical-amber" style={{ fontVariationSettings: "'FILL' 1" }}>
                  emergency
                </span>
              </div>
              <div>
                <p className="text-label-md font-semibold text-critical-amber">Crisis support — 24/7</p>
                <p className="text-label-sm text-on-surface-variant">Help is always available.</p>
              </div>
            </div>
            <Link to="/resources?type=hotline" className="text-label-md font-semibold text-critical-amber hover:underline">
              View
            </Link>
          </div>
        </section>

        {/* ── Group sessions banner ───────────────────────────────────── */}
        <section className="bg-surface-sage rounded-xl p-5 border border-secondary/10">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-full bg-secondary-container flex items-center justify-center flex-shrink-0">
              <span className="material-symbols-outlined text-secondary" style={{ fontVariationSettings: "'FILL' 1" }}>
                group_work
              </span>
            </div>
            <div className="flex-1">
              <p className="text-label-sm text-on-secondary-fixed-variant uppercase tracking-widest mb-1">Community</p>
              <h3 className="text-headline-md font-semibold text-on-secondary-fixed">Group Therapy Sessions</h3>
              <p className="text-body-md text-on-surface-variant mt-1">
                Join scheduled group sessions led by licensed counselors.
              </p>
              <Link
                to="/group-sessions"
                className="inline-flex items-center gap-1 mt-3 text-label-md font-semibold text-secondary hover:underline"
              >
                Browse sessions <span className="material-symbols-outlined text-lg">chevron_right</span>
              </Link>
            </div>
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}
