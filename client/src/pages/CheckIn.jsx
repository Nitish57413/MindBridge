import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  submitCheckin,
  fetchStreak,
  selectStreak,
  selectCheckinSubmitting,
  clearCurrent,
} from '../features/checkin/checkinSlice';
import DashboardLayout from '../layouts/DashboardLayout';
import { Link } from 'react-router-dom';

const MOODS = [
  { value: 2,  emoji: '😫', label: 'Awful',  bg: 'surface-warm',    ring: 'ring-tertiary'  },
  { value: 4,  emoji: '😔', label: 'Low',    bg: 'surface-lavender', ring: 'ring-outline'   },
  { value: 6,  emoji: '😐', label: 'Okay',   bg: 'surface-container', ring: 'ring-outline'  },
  { value: 8,  emoji: '😊', label: 'Good',   bg: 'surface-sage',    ring: 'ring-secondary' },
  { value: 10, emoji: '🤩', label: 'Great',  bg: 'surface-blue',    ring: 'ring-primary'   },
];

const TAGS = [
  'sleep', 'anxious', 'energetic', 'lonely', 'calm', 'focused',
  'work', 'family', 'health', 'exercise', 'grateful', 'stressed',
];

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CheckIn() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const streak   = useSelector(selectStreak);
  const isSubmitting = useSelector(selectCheckinSubmitting);

  const [moodScore,   setMoodScore]   = useState(null);
  const [tags,        setTags]        = useState([]);
  const [journalOpen, setJournalOpen] = useState(false);
  const [journalText, setJournalText] = useState('');
  const [sleepHours,  setSleepHours]  = useState(7);
  const [energyLevel, setEnergyLevel] = useState(5);
  const [submitted,   setSubmitted]   = useState(null); // checkin object after success
  const [error,       setError]       = useState('');

  useEffect(() => {
    dispatch(fetchStreak());
    dispatch(clearCurrent());
  }, [dispatch]);

  function toggleTag(tag) {
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!moodScore) { setError('Please select how you are feeling.'); return; }
    setError('');
    const result = await dispatch(
      submitCheckin({ moodScore, tags, journalText: journalText || null, sleepHours, energyLevel })
    );
    if (submitCheckin.fulfilled.match(result)) {
      setSubmitted(result.payload.checkin);
    } else {
      setError(result.payload || 'Something went wrong. Please try again.');
    }
  }

  // ── SUCCESS SCREEN ─────────────────────────────────────────────────────
  if (submitted) {
    const isCritical = submitted.moodScore <= 2;
    return (
      <DashboardLayout>
        <div className="px-margin-mobile pt-10 pb-8 max-w-lg mx-auto space-y-6 animate-slide-up">
          <div className="text-center space-y-4">
            <div className="w-20 h-20 mx-auto rounded-full bg-secondary-container flex items-center justify-center shadow-card">
              <span className="material-symbols-outlined text-secondary text-4xl" style={{ fontVariationSettings: "'FILL' 1" }}>
                check_circle
              </span>
            </div>
            <h1 className="text-headline-lg-mobile font-bold text-on-surface">Check-in recorded!</h1>
            <p className="text-body-md text-on-surface-variant">
              {isCritical
                ? "We noticed you're having a tough time. You're not alone."
                : "Great job taking a moment for yourself. Your streak is growing 🌿"}
            </p>
          </div>

          {/* Crisis resources — shown immediately for low mood (non-negotiable per plan) */}
          {isCritical && (
            <div className="bg-amber-50 border-2 border-critical-amber rounded-xl p-5 space-y-3 animate-fade-in">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-critical-amber" style={{ fontVariationSettings: "'FILL' 1" }}>emergency</span>
                <p className="text-label-md font-bold text-critical-amber uppercase tracking-wider">Crisis Support Available 24/7</p>
              </div>
              <p className="text-body-md text-on-surface">
                If you're feeling overwhelmed or unsafe, reach out right now. You matter.
              </p>
              <Link to="/resources?type=hotline" className="btn-primary w-full flex justify-center">
                View Crisis Resources
              </Link>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Link to="/checkin" onClick={() => { setSubmitted(null); setMoodScore(null); setTags([]); setJournalText(''); }}
              className="flex flex-col items-center gap-2 bg-surface-blue rounded-xl p-4 hover:shadow-card transition-all active:scale-95">
              <span className="material-symbols-outlined text-primary text-2xl">add_circle</span>
              <span className="text-label-md font-semibold text-primary">Log another</span>
            </Link>
            <Link to="/" className="flex flex-col items-center gap-2 bg-surface-sage rounded-xl p-4 hover:shadow-card transition-all active:scale-95">
              <span className="material-symbols-outlined text-secondary text-2xl">home</span>
              <span className="text-label-md font-semibold text-secondary">Go home</span>
            </Link>
          </div>

          {!isCritical && (
            <div className="grid grid-cols-2 gap-3">
              <Link to="/rooms" className="flex flex-col items-center gap-2 bg-surface-container-low rounded-xl p-4 border border-outline-variant hover:shadow-card transition-all active:scale-95">
                <span className="material-symbols-outlined text-on-surface-variant text-2xl">groups</span>
                <span className="text-label-md text-on-surface">Join a peer room</span>
              </Link>
              <Link to="/resources" className="flex flex-col items-center gap-2 bg-surface-container-low rounded-xl p-4 border border-outline-variant hover:shadow-card transition-all active:scale-95">
                <span className="material-symbols-outlined text-on-surface-variant text-2xl">library_books</span>
                <span className="text-label-md text-on-surface">Browse resources</span>
              </Link>
            </div>
          )}
        </div>
      </DashboardLayout>
    );
  }

  // ── FORM SCREEN ────────────────────────────────────────────────────────
  return (
    <DashboardLayout>
      <form onSubmit={handleSubmit} className="px-margin-mobile mt-6 pb-8 space-y-8 max-w-lg mx-auto animate-slide-up">

        {/* ── Streak Card ──────────────────────────────────────────────── */}
        <section className="bg-surface-container-low p-5 rounded-xl border border-white/50">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-label-md font-medium text-on-surface-variant">Check-in Streak</h2>
            <div className="flex items-center gap-1">
              <span className="material-symbols-outlined text-primary text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>
                local_fire_department
              </span>
              <span className="font-bold text-headline-md text-primary">
                {streak?.currentStreak ?? 0} {streak?.currentStreak === 1 ? 'Day' : 'Days'}
              </span>
            </div>
          </div>
          <div className="flex justify-between items-center gap-1">
            {(streak?.last7 || Array.from({ length: 7 }, (_, i) => {
              const d = new Date(); d.setUTCDate(d.getUTCDate() - (6 - i));
              return { date: d.toISOString().slice(0, 10), checked: false };
            })).map(({ date, checked }, i) => {
              const dayLabel = DAYS[new Date(date + 'T00:00:00Z').getUTCDay()];
              const isToday  = date === new Date().toISOString().slice(0, 10);
              return (
                <div key={date} className="flex flex-col items-center gap-1">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                    isToday
                      ? 'bg-primary-container text-on-primary-container ring-4 ring-surface-blue animate-pulse'
                      : checked
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container text-on-surface-variant'
                  }`}>
                    <span className="material-symbols-outlined text-sm" style={isToday ? {} : { fontVariationSettings: "'FILL' 1" }}>
                      {isToday ? 'edit' : checked ? 'check' : 'radio_button_unchecked'}
                    </span>
                  </div>
                  <span className={`text-label-sm font-semibold ${isToday ? 'text-primary' : 'text-on-surface-variant'}`}>
                    {isToday ? 'Today' : dayLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* ── Mood Selector ─────────────────────────────────────────────── */}
        <section className="text-center space-y-6">
          <div className="space-y-1">
            <h1 className="text-headline-lg-mobile font-bold text-on-surface">How are you feeling?</h1>
            <p className="text-body-md text-on-surface-variant">Take a moment to reflect on your energy today.</p>
          </div>
          <div className="flex justify-between items-end gap-1">
            {MOODS.map(({ value, emoji, label, ring }) => (
              <button
                key={value}
                type="button"
                onClick={() => setMoodScore(value)}
                className={`flex-1 flex flex-col items-center gap-2 p-3 rounded-2xl transition-all duration-300 ${
                  moodScore === value
                    ? `scale-110 ring-4 ${ring} bg-surface-blue shadow-card filter-none opacity-100`
                    : 'opacity-60 hover:opacity-80 filter grayscale hover:grayscale-0'
                }`}
              >
                <span className="text-4xl select-none">{emoji}</span>
                <span className={`text-label-sm font-semibold ${moodScore === value ? 'text-on-surface' : 'text-on-surface-variant'}`}>
                  {label}
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* ── Tag Chips ─────────────────────────────────────────────────── */}
        <section className="space-y-4">
          <h3 className="text-label-md font-medium text-on-surface-variant">
            What's contributing to this?
          </h3>
          <div className="flex flex-wrap gap-2.5">
            {TAGS.map((tag) => {
              const active = tags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className={`px-5 py-2.5 rounded-full text-body-md font-medium border transition-all duration-200 capitalize active:scale-95 ${
                    active
                      ? 'bg-primary-container text-on-primary border-transparent shadow-sm'
                      : 'bg-surface text-on-surface-variant border-outline-variant hover:bg-surface-container'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </section>

        {/* ── Sleep & Energy (collapsible) ─────────────────────────────── */}
        <section>
          <details className="group bg-surface-container-low rounded-xl overflow-hidden border border-transparent open:border-surface-variant transition-all duration-300">
            <summary className="flex items-center justify-between p-4 cursor-pointer list-none">
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-primary">bedtime</span>
                <span className="text-body-md font-semibold text-on-surface">Sleep & Energy</span>
              </div>
              <span className="material-symbols-outlined text-on-surface-variant group-open:rotate-180 transition-transform">
                expand_more
              </span>
            </summary>
            <div className="px-4 pb-5 space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-label-md font-medium text-on-surface">Sleep hours</label>
                  <span className="text-label-md font-semibold text-primary">{sleepHours}h</span>
                </div>
                <input type="range" min="0" max="12" step="0.5"
                  value={sleepHours} onChange={(e) => setSleepHours(Number(e.target.value))}
                  className="w-full accent-primary" />
                <div className="flex justify-between text-label-sm text-on-surface-variant">
                  <span>0h</span><span>6h</span><span>12h</span>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="text-label-md font-medium text-on-surface">Energy level</label>
                  <span className="text-label-md font-semibold text-primary">{energyLevel}/10</span>
                </div>
                <input type="range" min="1" max="10" step="1"
                  value={energyLevel} onChange={(e) => setEnergyLevel(Number(e.target.value))}
                  className="w-full accent-primary" />
                <div className="flex justify-between text-label-sm text-on-surface-variant">
                  <span>Low</span><span>High</span>
                </div>
              </div>
            </div>
          </details>
        </section>

        {/* ── Journal (collapsible) ─────────────────────────────────────── */}
        <section>
          <details
            className="group bg-surface-container-low rounded-xl overflow-hidden border border-transparent open:border-surface-variant transition-all duration-300"
            onToggle={(e) => setJournalOpen(e.target.open)}
          >
            <summary className="flex items-center justify-between p-4 cursor-pointer list-none">
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-primary">edit_note</span>
                <span className="text-body-md font-semibold text-on-surface">Journal your thoughts</span>
                <span className="text-label-sm text-on-surface-variant">(encrypted)</span>
              </div>
              <span className="material-symbols-outlined text-on-surface-variant group-open:rotate-180 transition-transform">
                expand_more
              </span>
            </summary>
            <div className="px-4 pb-4">
              <textarea
                value={journalText}
                onChange={(e) => setJournalText(e.target.value)}
                placeholder="Want to write a bit more about today? Your journal is private and encrypted."
                rows={4}
                className="w-full bg-surface border border-outline-variant rounded-xl p-4 text-body-md focus:ring-2 focus:ring-primary focus:border-transparent outline-none resize-none transition-all"
              />
            </div>
          </details>
        </section>

        {/* ── Error ─────────────────────────────────────────────────────── */}
        {error && (
          <div className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 animate-fade-in">
            <span className="material-symbols-outlined text-critical-amber text-xl">warning</span>
            <p className="text-body-md text-critical-amber">{error}</p>
          </div>
        )}

        {/* ── Submit ────────────────────────────────────────────────────── */}
        <button
          id="checkin-submit"
          type="submit"
          disabled={isSubmitting || !moodScore}
          className="w-full h-12 bg-primary text-on-primary rounded-full font-semibold flex items-center justify-center gap-2 shadow-lg shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:scale-100"
        >
          {isSubmitting ? (
            <><span className="material-symbols-outlined animate-spin">progress_activity</span> Saving…</>
          ) : (
            <>Submit Check-In <span className="material-symbols-outlined">arrow_forward</span></>
          )}
        </button>
      </form>
    </DashboardLayout>
  );
}
