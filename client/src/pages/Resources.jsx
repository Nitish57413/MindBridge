import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { selectLatestRisk } from '../features/risk/riskSlice';
import DashboardLayout from '../layouts/DashboardLayout';
import resourceService from '../services/resourceService';

// ── Static resource data (replaced by API in Module 7 backend) ──────────────
const CATEGORIES = [
  { id: 'anxiety',   icon: 'filter_drama',    label: 'Anxiety',       bg: 'surface-blue',    text: 'primary'           },
  { id: 'sleep',     icon: 'nights_stay',      label: 'Sleep',         bg: 'surface-lavender',text: 'tertiary-container' },
  { id: 'grief',     icon: 'favorite',         label: 'Grief',         bg: 'surface-warm',    text: 'tertiary'          },
  { id: 'coping',    icon: 'self_improvement', label: 'Coping Skills', bg: 'surface-sage',    text: 'secondary'         },
];

const TYPE_COLORS = {
  exercise: { bg: 'surface-blue',    text: 'primary'   },
  article:  { bg: 'surface-sage',    text: 'secondary' },
  video:    { bg: 'surface-lavender',text: 'tertiary-container' },
  audio:    { bg: 'surface-warm',    text: 'tertiary'  },
  hotline:  { bg: 'amber-100',       text: 'critical-amber' },
};



const HOTLINES = [
  { name: 'iCall',           number: '9152987821', hours: 'Mon–Sat, 8am–10pm' },
  { name: 'Vandrevala Foundation', number: '1860-2662-345', hours: '24/7' },
  { name: 'Fortis Stress Helpline', number: '+918376804102', hours: '24/7' },
  { name: 'NIMHANS SNEHI',  number: '080-46110007', hours: 'Mon–Sat, 8am–10pm' },
];

export default function Resources() {
  const [searchParams, setSearchParams] = useSearchParams();
  const query    = searchParams.get('q') || '';
  const type     = searchParams.get('type') || '';
  const category = searchParams.get('category') || '';
  const latestRisk = useSelector(selectLatestRisk);

  const showHotlines = type === 'hotline' || latestRisk?.riskLevel === 'critical';

  const [resources, setResources] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setIsLoading(true);

    const params = {};
    if (query) params.q = query;
    if (type && type !== 'hotline') params.type = type;
    if (category) params.category = category;

    resourceService.getAll(params)
      .then(data => {
        if (alive) {
          setResources(data.resources || []);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (alive) setIsLoading(false);
      });

    return () => { alive = false; };
  }, [query, type, category]);

  return (
    <DashboardLayout>
      <div className="px-margin-mobile pt-4 pb-8 max-w-2xl mx-auto space-y-8 animate-slide-up">

        {/* ── Search bar ──────────────────────────────────────────────── */}
        <section>
          <div className="relative flex items-center">
            <span className="material-symbols-outlined absolute left-4 text-outline">search</span>
            <input
              value={query}
              onChange={(e) => setSearchParams(p => { p.set('q', e.target.value); return p; })}
              className="w-full h-14 pl-12 pr-4 bg-surface-container-low border-none rounded-xl focus:ring-2 focus:ring-primary-container text-body-md placeholder:text-outline outline-none transition-all"
              placeholder="Search exercises, articles..."
              type="text"
            />
          </div>
        </section>

        {/* ── Crisis hotlines strip (always visible for critical, or ?type=hotline) */}
        {showHotlines && (
          <section className="space-y-3 animate-fade-in">
            <div className="bg-amber-50 border-2 border-critical-amber rounded-xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <span className="material-symbols-outlined text-critical-amber" style={{ fontVariationSettings: "'FILL' 1" }}>crisis_alert</span>
                <h2 className="text-label-md font-bold text-critical-amber uppercase tracking-wider">Crisis Hotlines — 24/7 Support</h2>
              </div>
              <div className="space-y-2">
                {HOTLINES.map((h) => (
                  <div key={h.name} className="flex items-center justify-between bg-white rounded-lg px-4 py-3 border border-amber-100">
                    <div>
                      <p className="text-label-md font-semibold text-on-surface">{h.name}</p>
                      <p className="text-label-sm text-on-surface-variant">{h.hours}</p>
                    </div>
                    <a href={`tel:${h.number}`} className="flex items-center gap-1 bg-critical-amber text-white px-4 py-2 rounded-full text-label-md font-bold active:scale-95 transition-all">
                      <span className="material-symbols-outlined text-base" style={{ fontVariationSettings: "'FILL' 1" }}>call</span>
                      {h.number}
                    </a>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ── Category bento grid ─────────────────────────────────────── */}
        {!query && !type && !category && (
          <section className="space-y-4">
            <h2 className="text-headline-md font-semibold text-on-surface">Categories</h2>
            <div className="grid grid-cols-2 gap-4">
              {CATEGORIES.map(({ id, icon, label, bg, text }) => (
                <button
                  key={id}
                  onClick={() => setSearchParams({ category: id })}
                  className={`bg-${bg} p-5 rounded-xl flex flex-col justify-between min-h-[140px] transition-all active:scale-[0.98] hover:shadow-card text-left`}
                >
                  <div className="w-10 h-10 bg-white/60 backdrop-blur-md rounded-lg flex items-center justify-center">
                    <span className={`material-symbols-outlined text-${text}`} style={{ fontVariationSettings: "'FILL' 1" }}>
                      {icon}
                    </span>
                  </div>
                  <h3 className={`text-headline-md font-bold text-${text}`}>{label}</h3>
                </button>
              ))}

              {/* Full-width crisis card */}
              <button
                onClick={() => setSearchParams({ type: 'hotline' })}
                className="col-span-2 bg-on-tertiary-container p-6 rounded-xl flex items-center justify-between transition-all active:scale-[0.98] hover:shadow-card"
              >
                <div className="flex flex-col text-left">
                  <h3 className="text-headline-md font-bold text-tertiary-fixed-variant">Urgent Support</h3>
                  <p className="text-label-md text-tertiary-fixed-variant/80">Help is available 24/7</p>
                </div>
                <div className="w-14 h-14 bg-white/30 rounded-full flex items-center justify-center">
                  <span className="material-symbols-outlined text-tertiary-fixed-variant text-3xl" style={{ fontVariationSettings: "'FILL' 1" }}>crisis_alert</span>
                </div>
              </button>
            </div>

            {/* Filter pills */}
            <div className="flex gap-2 overflow-x-auto pb-1 hide-scrollbar">
              {['exercise', 'article', 'audio', 'video'].map((t) => (
                <button key={t} onClick={() => setSearchParams({ type: t })}
                  className="flex-shrink-0 px-4 py-2 rounded-full border border-outline-variant bg-surface text-on-surface-variant text-label-md hover:bg-surface-container transition-all capitalize active:scale-95">
                  {t}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* ── Resource list ────────────────────────────────────────────── */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-headline-md font-semibold text-on-surface">
                {category ? `${CATEGORIES.find(c => c.id === category)?.label || category}` : type ? `${type}s` : 'Recommended for you'}
              </h2>
              {!query && !type && !category && <p className="text-label-md text-on-surface-variant">Based on your recent check-ins</p>}
            </div>
            {(category || type || query) && (
              <button onClick={() => setSearchParams({})} className="text-label-md text-primary font-semibold hover:underline">
                Clear filter
              </button>
            )}
          </div>

          <div className="space-y-4">
            {isLoading ? (
              <div className="text-center py-10 space-y-2">
                <div className="w-10 h-10 border-4 border-surface-container border-t-primary rounded-full animate-spin mx-auto"></div>
                <p className="text-body-md text-on-surface-variant">Loading resources...</p>
              </div>
            ) : resources.length === 0 ? (
              <div className="text-center py-10 space-y-2">
                <span className="material-symbols-outlined text-4xl text-on-surface-variant">search_off</span>
                <p className="text-body-md text-on-surface-variant">No resources found.</p>
              </div>
            ) : (
              resources.map((r) => {
                const t = TYPE_COLORS[r.type] || TYPE_COLORS.article;
                return (
                  <Link to={`/resources/${r._id}`} key={r._id} className="bg-surface-container-lowest p-4 rounded-xl border border-surface-container flex gap-4 transition-all active:scale-[0.98] hover:shadow-card cursor-pointer block text-left">
                    <div className={`w-24 h-24 rounded-lg bg-${t.bg} flex-shrink-0 flex items-center justify-center`}>
                      <span className={`material-symbols-outlined text-${t.text} text-3xl`} style={{ fontVariationSettings: "'FILL' 1" }}>
                        {r.type === 'exercise' ? 'self_improvement' : r.type === 'article' ? 'article' : r.type === 'audio' ? 'headphones' : 'play_circle'}
                      </span>
                    </div>
                    <div className="flex flex-col justify-between flex-grow">
                      <div>
                        <div className="flex gap-2 mb-1">
                          <span className={`bg-${t.bg} text-${t.text} px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider`}>
                            {r.type}
                          </span>
                        </div>
                        <h4 className="text-body-md font-bold text-on-surface line-clamp-1">{r.title}</h4>
                        <p className="text-label-sm text-outline flex items-center gap-1 mt-1">
                          <span className="material-symbols-outlined text-[14px]">schedule</span>
                          {r.duration}
                        </p>
                      </div>
                      <div className="flex justify-between items-center">
                        <div className="flex gap-2">
                          {r.tags.map((tag) => (
                            <span key={tag} className={`text-label-sm font-semibold text-${t.text} flex items-center gap-1`}>
                              <span className="material-symbols-outlined text-[14px]">bolt</span>
                              {tag}
                            </span>
                          ))}
                        </div>
                        <span className="material-symbols-outlined text-on-surface-variant">bookmark_add</span>
                      </div>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}
