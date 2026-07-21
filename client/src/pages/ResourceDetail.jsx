import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import DashboardLayout from '../layouts/DashboardLayout';
import api from '../services/api';

const TYPE_CONFIG = {
  article:  { icon: 'article',          label: 'Article',   bg: 'surface-blue',    text: 'primary'         },
  exercise: { icon: 'self_improvement',  label: 'Exercise',  bg: 'surface-sage',    text: 'secondary'       },
  audio:    { icon: 'headphones',        label: 'Audio',     bg: 'surface-warm',    text: 'tertiary'        },
  video:    { icon: 'play_circle',       label: 'Video',     bg: 'surface-lavender',text: 'primary'         },
  hotline:  { icon: 'call',             label: 'Hotline',   bg: 'amber-50',        text: 'critical-amber'  },
};

function TagPill({ tag }) {
  return (
    <span className="px-3 py-1 bg-surface-container text-on-surface-variant rounded-full text-label-sm font-medium">
      #{tag}
    </span>
  );
}

export default function ResourceDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [resource,  setResource]  = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error,     setError]     = useState('');

  useEffect(() => {
    api.get(`/api/resources/${id}`)
      .then(r => setResource(r.data.resource))
      .catch(() => setError('Resource not found.'))
      .finally(() => setIsLoading(false));
  }, [id]);

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="px-margin-mobile pt-4 max-w-2xl mx-auto space-y-4">
          <div className="h-6 w-24 bg-surface-container rounded animate-pulse" />
          <div className="h-48 bg-surface-container rounded-xl animate-pulse" />
          <div className="h-32 bg-surface-container rounded-xl animate-pulse" />
        </div>
      </DashboardLayout>
    );
  }

  if (error || !resource) {
    return (
      <DashboardLayout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
          <span className="material-symbols-outlined text-5xl text-on-surface-variant">search_off</span>
          <h1 className="text-headline-md font-bold text-on-surface">Resource not found</h1>
          <button onClick={() => navigate('/resources')} className="text-primary font-semibold hover:underline">
            Browse all resources
          </button>
        </div>
      </DashboardLayout>
    );
  }

  const cfg = TYPE_CONFIG[resource.type] || TYPE_CONFIG.article;
  const isHotline = resource.type === 'hotline';
  const isVideo   = resource.type === 'video';
  const isAudio   = resource.type === 'audio';

  // Extract YouTube embed URL if applicable
  const ytId = resource.url?.match(/(?:v=|youtu\.be\/)([A-Za-z0-9_-]+)/)?.[1];

  return (
    <DashboardLayout>
      <div className="px-margin-mobile pt-4 pb-10 max-w-2xl mx-auto space-y-6 animate-slide-up">

        {/* Back */}
        <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-label-md text-on-surface-variant hover:text-on-surface transition-colors">
          <span className="material-symbols-outlined text-base">arrow_back</span>
          Resources
        </button>

        {/* Hero card */}
        <div className={`bg-${cfg.bg} rounded-xl p-6 space-y-3`}>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-white/60 flex items-center justify-center flex-shrink-0">
              <span className={`material-symbols-outlined text-${cfg.text} text-2xl`} style={{ fontVariationSettings: "'FILL' 1" }}>
                {cfg.icon}
              </span>
            </div>
            <div>
              <span className={`text-label-sm font-bold uppercase tracking-wider text-${cfg.text}`}>{cfg.label}</span>
              {resource.duration && (
                <p className="text-label-sm text-on-surface-variant">{resource.duration}</p>
              )}
            </div>
            {resource.isFeatured && (
              <span className="ml-auto px-3 py-1 bg-white/60 text-primary rounded-full text-label-sm font-bold">
                ⭐ Featured
              </span>
            )}
          </div>
          <h1 className="text-headline-md font-bold text-on-surface">{resource.title}</h1>
          {resource.category?.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {resource.category.map(c => (
                <span key={c} className="px-2 py-0.5 bg-white/50 text-on-surface rounded-md text-label-sm font-semibold">{c}</span>
              ))}
            </div>
          )}
        </div>

        {/* Hotline CTA */}
        {isHotline && resource.url && (
          <a
            href={resource.url}
            className="flex items-center justify-center gap-3 w-full h-14 bg-error text-on-error rounded-full text-body-md font-bold shadow-sm hover:scale-[1.02] active:scale-95 transition-all"
          >
            <span className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>call</span>
            Call Now — Free & Confidential
          </a>
        )}

        {/* YouTube embed */}
        {isVideo && ytId && (
          <div className="rounded-xl overflow-hidden shadow-sm aspect-video">
            <iframe
              className="w-full h-full"
              src={`https://www.youtube.com/embed/${ytId}`}
              title={resource.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        )}

        {/* Audio embed (YouTube audio workaround or external link) */}
        {isAudio && resource.url && !ytId && (
          <a href={resource.url} target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-4 p-4 bg-surface-container-lowest rounded-xl border border-outline-variant/20 hover:shadow-card transition-all">
            <div className="w-12 h-12 rounded-full bg-surface-warm flex items-center justify-center flex-shrink-0">
              <span className="material-symbols-outlined text-tertiary text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>headphones</span>
            </div>
            <div>
              <p className="text-label-md font-bold text-on-surface">Listen on external platform</p>
              <p className="text-label-sm text-on-surface-variant truncate max-w-xs">{resource.url}</p>
            </div>
            <span className="ml-auto material-symbols-outlined text-on-surface-variant">open_in_new</span>
          </a>
        )}

        {/* Audio on YouTube */}
        {isAudio && ytId && (
          <div className="rounded-xl overflow-hidden shadow-sm aspect-video">
            <iframe
              className="w-full h-full"
              src={`https://www.youtube.com/embed/${ytId}`}
              title={resource.title}
              allowFullScreen
            />
          </div>
        )}

        {/* Article / exercise content */}
        {resource.content && (
          <div className="bg-surface-container-lowest rounded-xl p-5 border border-outline-variant/10 shadow-sm">
            <div className="prose prose-sm max-w-none text-body-md text-on-surface leading-relaxed whitespace-pre-line">
              {resource.content}
            </div>
          </div>
        )}

        {/* External link (for video/article with URL) */}
        {resource.url && !isHotline && !ytId && (
          <a href={resource.url} target="_blank" rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 w-full h-12 border border-primary text-primary rounded-full text-label-md font-semibold hover:bg-surface-blue transition-all active:scale-95">
            <span className="material-symbols-outlined text-base">open_in_new</span>
            Open external resource
          </a>
        )}

        {/* Tags */}
        {resource.tags?.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {resource.tags.map(t => <TagPill key={t} tag={t} />)}
          </div>
        )}

        {/* Stats footer */}
        <div className="flex items-center gap-4 text-label-sm text-outline pt-2 border-t border-surface-container">
          <span className="flex items-center gap-1">
            <span className="material-symbols-outlined text-base">visibility</span>
            {resource.viewCount || 0} views
          </span>
          <span>·</span>
          <span>Added {new Date(resource.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
        </div>
      </div>
    </DashboardLayout>
  );
}
