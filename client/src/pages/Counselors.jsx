import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { selectLatestRisk } from '../features/risk/riskSlice';
import { matchCounselor, selectMatchedCounselor, selectCounselorMatching, clearMatched } from '../features/counselors/counselorsSlice';
import DashboardLayout from '../layouts/DashboardLayout';
import api from '../services/api';


const SPECIALTY_COLORS = {
  'Anxiety':      { bg: 'surface-blue',    text: 'primary'           },
  'Grief':        { bg: 'surface-sage',    text: 'secondary'         },
  'Trauma':       { bg: 'surface-lavender',text: 'on-primary-fixed-variant' },
  'Depression':   { bg: 'surface-warm',    text: 'tertiary'          },
  'Relationships':{ bg: 'surface-lavender',text: 'on-primary-fixed-variant' },
  'CBT':          { bg: 'surface-blue',    text: 'primary'           },
  'Self-Esteem':  { bg: 'surface-sage',    text: 'secondary'         },
  'Addiction':    { bg: 'surface-lavender',text: 'on-primary-fixed-variant' },
  'Work Stress':  { bg: 'surface-blue',    text: 'primary'           },
};

function SpecialtyBadge({ label }) {
  const c = SPECIALTY_COLORS[label] || { bg: 'surface-container', text: 'on-surface-variant' };
  return (
    <span className={`px-2 py-0.5 bg-${c.bg} text-${c.text} rounded-md text-label-sm font-semibold`}>
      {label}
    </span>
  );
}

const SPECIALTIES = ['Anxiety', 'Depression', 'Grief', 'Trauma', 'Relationships', 'CBT', 'Addiction', 'Work Stress'];

export default function Counselors() {
  const dispatch   = useDispatch();
  const latestRisk = useSelector(selectLatestRisk);
  const matched    = useSelector(selectMatchedCounselor);
  const isMatching = useSelector(selectCounselorMatching);

  const [counselors, setCounselors] = useState([]);
  const [isLoading, setIsLoading]   = useState(true);
  const [search,    setSearch]      = useState('');
  const [specialty, setSpecialty]   = useState('');

  useEffect(() => {
    setIsLoading(true);
    const params = {};
    if (specialty) params.specialty = specialty;
    api.get('/api/counselors', { params })
      .then(r => setCounselors(r.data.counselors || []))
      .catch(() => {})
      .finally(() => setIsLoading(false));
  }, [specialty]);

  async function handleAutoMatch() {
    const specialties = latestRisk?.level === 'high' || latestRisk?.level === 'critical'
      ? ['Anxiety', 'Depression']
      : specialty ? [specialty] : [];
    dispatch(matchCounselor(specialties));
  }

  const displayed = counselors.filter(c =>
    !search || c.name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <DashboardLayout>
      <div className="px-margin-mobile pt-4 pb-8 max-w-2xl mx-auto space-y-6 animate-slide-up">

        {/* ── Header ──────────────────────────────────────────────────── */}
        <div className="space-y-1">
          <h1 className="text-headline-lg-mobile font-bold text-on-surface">Find a Counselor</h1>
          <p className="text-body-md text-on-surface-variant">Licensed professionals here to support you</p>
        </div>

        {/* ── Auto-match CTA ──────────────────────────────────────────── */}
        <div className="bg-primary-container rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-on-primary-container text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>psychology</span>
            <div>
              <p className="text-label-md font-bold text-on-primary-container">Let us find the best match</p>
              <p className="text-label-sm text-on-primary-container/70">Based on your check-in history and needs</p>
            </div>
          </div>
          {matched ? (
            <Link to={`/counselors/${matched._id}`} className="block bg-surface rounded-xl p-3 flex items-center gap-3 hover:shadow-card transition-all active:scale-95">
              <div className="w-10 h-10 rounded-full bg-surface-blue flex items-center justify-center">
                <span className="material-symbols-outlined text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>person</span>
              </div>
              <div>
                <p className="text-label-md font-bold text-on-surface">{matched.name}</p>
                <p className="text-label-sm text-on-surface-variant">{matched.counselorProfile?.specialties?.slice(0, 2).join(' · ')}</p>
              </div>
              <span className="ml-auto material-symbols-outlined text-primary">arrow_forward_ios</span>
            </Link>
          ) : (
            <button
              id="counselor-auto-match"
              onClick={handleAutoMatch}
              disabled={isMatching}
              className="w-full h-11 bg-primary text-on-primary rounded-full font-semibold text-label-md flex items-center justify-center gap-2 shadow-sm hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-60"
            >
              {isMatching
                ? <><span className="material-symbols-outlined animate-spin">progress_activity</span> Matching…</>
                : <><span className="material-symbols-outlined">auto_awesome</span> Auto-match me</>
              }
            </button>
          )}
        </div>

        {/* ── Search bar ──────────────────────────────────────────────── */}
        <div className="relative">
          <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-outline">search</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-12 pl-12 pr-4 bg-surface-container-lowest border-none rounded-xl shadow-sm focus:ring-2 focus:ring-primary-container outline-none text-body-md placeholder:text-outline"
            placeholder="Search by name or specialty..."
          />
        </div>

        {/* ── Specialty filter chips ───────────────────────────────────── */}
        <div className="flex gap-3 overflow-x-auto hide-scrollbar -mx-margin-mobile px-margin-mobile pb-1">
          <button
            onClick={() => setSpecialty('')}
            className={`flex-shrink-0 px-5 py-2.5 rounded-full text-label-md font-medium transition-all active:scale-95 ${!specialty ? 'bg-primary text-on-primary shadow-sm' : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'}`}
          >
            All
          </button>
          {SPECIALTIES.map(s => (
            <button
              key={s}
              onClick={() => setSpecialty(s === specialty ? '' : s)}
              className={`flex-shrink-0 px-5 py-2.5 rounded-full text-label-md font-medium transition-all active:scale-95 ${specialty === s ? 'bg-primary text-on-primary shadow-sm' : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-high'}`}
            >
              {s}
            </button>
          ))}
        </div>

        {/* ── Counselor grid ───────────────────────────────────────────── */}
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map(i => <div key={i} className="h-36 bg-surface-container rounded-xl animate-pulse" />)}
          </div>
        ) : displayed.length === 0 ? (
          <div className="text-center py-12 space-y-3">
            <span className="material-symbols-outlined text-5xl text-on-surface-variant">person_search</span>
            <h3 className="text-headline-md font-semibold text-on-surface">No counselors found</h3>
            <p className="text-body-md text-on-surface-variant">Try adjusting your filters</p>
          </div>
        ) : (
          <div className="space-y-4">
            {displayed.map((c, i) => {
              const bgColors = ['surface-blue', 'surface-warm', 'surface-sage', 'surface-lavender'];
              const bg = bgColors[i % bgColors.length];
              const specialties = c.counselorProfile?.specialties || [];
              return (
                <article key={c._id} className="bg-surface-container-lowest rounded-xl p-4 border border-surface-container hover:shadow-card transition-all cursor-pointer active:scale-[0.98]">
                  <div className="flex gap-4">
                    <div className={`w-20 h-20 rounded-xl overflow-hidden shrink-0 bg-${bg} flex items-center justify-center`}>
                      <span className="material-symbols-outlined text-4xl text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>person</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start">
                        <div>
                          <h3 className="text-headline-md font-bold text-on-surface truncate">{c.name}</h3>
                          <p className="text-label-md text-primary">{c.counselorProfile?.licenseNumber || 'Licensed Counselor'}</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2 mt-3">
                        {specialties.slice(0, 3).map(s => <SpecialtyBadge key={s} label={s} />)}
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 pt-4 border-t border-surface-container flex items-center justify-between">
                    <div className="flex items-center gap-2 text-secondary">
                      <span className="material-symbols-outlined text-[18px]">event_available</span>
                      <span className="text-label-md">Available for booking</span>
                    </div>
                    <Link to={`/counselors/${c._id}`} className="text-primary text-label-md font-semibold hover:underline underline-offset-4">
                      View Profile
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
