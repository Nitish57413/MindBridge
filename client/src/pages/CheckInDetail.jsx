import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  fetchCheckinById,
  updateCheckin,
  deleteCheckin,
  selectCurrentCheckin,
  selectCheckinLoading,
} from '../features/checkin/checkinSlice';
import DashboardLayout from '../layouts/DashboardLayout';

const MOOD_MAP = {
  1: { emoji: '😫', label: 'Awful'  },
  2: { emoji: '😫', label: 'Awful'  },
  3: { emoji: '😔', label: 'Low'    },
  4: { emoji: '😔', label: 'Low'    },
  5: { emoji: '😐', label: 'Okay'   },
  6: { emoji: '😐', label: 'Okay'   },
  7: { emoji: '😊', label: 'Good'   },
  8: { emoji: '😊', label: 'Good'   },
  9: { emoji: '🤩', label: 'Great'  },
  10:{ emoji: '🤩', label: 'Great'  },
};

export default function CheckInDetail() {
  const { id }      = useParams();
  const dispatch    = useDispatch();
  const navigate    = useNavigate();
  const checkin     = useSelector(selectCurrentCheckin);
  const isLoading   = useSelector(selectCheckinLoading);
  const [editing,   setEditing]   = useState(false);
  const [editMood,  setEditMood]  = useState('');
  const [editJournal, setEditJournal] = useState('');

  useEffect(() => {
    dispatch(fetchCheckinById(id));
  }, [dispatch, id]);

  useEffect(() => {
    if (checkin) {
      setEditMood(checkin.moodScore);
      setEditJournal(checkin.journalText || '');
    }
  }, [checkin]);

  async function handleSave() {
    const result = await dispatch(updateCheckin({ id, data: { moodScore: Number(editMood), journalText: editJournal || null } }));
    if (updateCheckin.fulfilled.match(result)) setEditing(false);
  }

  async function handleDelete() {
    if (!window.confirm('Delete this check-in? This cannot be undone.')) return;
    const result = await dispatch(deleteCheckin(id));
    if (deleteCheckin.fulfilled.match(result)) navigate('/checkin');
  }

  const mood = MOOD_MAP[checkin?.moodScore] || { emoji: '😐', label: 'Okay' };

  return (
    <DashboardLayout>
      <div className="px-margin-mobile pt-6 pb-8 max-w-lg mx-auto space-y-6 animate-slide-up">

        {/* Back */}
        <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-on-surface-variant hover:text-primary transition-colors">
          <span className="material-symbols-outlined">arrow_back</span>
          <span className="text-label-md">Back to history</span>
        </button>

        {isLoading || !checkin ? (
          <div className="space-y-4">
            {[1, 2, 3].map(i => <div key={i} className="h-24 bg-surface-container rounded-xl animate-pulse" />)}
          </div>
        ) : (
          <>
            {/* ── Header ────────────────────────────────────────────── */}
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-surface-blue flex items-center justify-center text-4xl shadow-card">
                  {mood.emoji}
                </div>
                <div>
                  <h1 className="text-headline-lg-mobile font-bold text-on-surface">{mood.label}</h1>
                  <p className="text-body-md text-on-surface-variant">
                    {new Date(checkin.createdAt).toLocaleDateString('en-US', {
                      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
                    })}
                  </p>
                </div>
              </div>
              {checkin.isEditable && (
                <div className="flex gap-2">
                  <button onClick={() => setEditing((v) => !v)}
                    className="w-10 h-10 rounded-full bg-surface-blue flex items-center justify-center text-primary hover:shadow-card transition-all">
                    <span className="material-symbols-outlined text-lg">edit</span>
                  </button>
                  <button onClick={handleDelete}
                    className="w-10 h-10 rounded-full bg-surface-warm flex items-center justify-center text-tertiary hover:shadow-card transition-all">
                    <span className="material-symbols-outlined text-lg">delete</span>
                  </button>
                </div>
              )}
            </div>

            {/* ── Stats cards ───────────────────────────────────────── */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-surface-blue rounded-xl p-3 text-center">
                <p className="text-headline-md font-bold text-primary">{checkin.moodScore}/10</p>
                <p className="text-label-sm text-on-surface-variant">Mood</p>
              </div>
              {checkin.sleepHours != null && (
                <div className="bg-surface-lavender rounded-xl p-3 text-center">
                  <p className="text-headline-md font-bold text-primary">{checkin.sleepHours}h</p>
                  <p className="text-label-sm text-on-surface-variant">Sleep</p>
                </div>
              )}
              {checkin.energyLevel != null && (
                <div className="bg-surface-sage rounded-xl p-3 text-center">
                  <p className="text-headline-md font-bold text-secondary">{checkin.energyLevel}/10</p>
                  <p className="text-label-sm text-on-surface-variant">Energy</p>
                </div>
              )}
            </div>

            {/* ── Tags ──────────────────────────────────────────────── */}
            {checkin.tags?.length > 0 && (
              <section className="space-y-2">
                <h3 className="text-label-md font-medium text-on-surface-variant">Contributing factors</h3>
                <div className="flex flex-wrap gap-2">
                  {checkin.tags.map((tag) => (
                    <span key={tag} className="px-4 py-2 bg-surface-blue text-primary rounded-full text-label-md font-medium capitalize">
                      {tag}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {/* ── Journal ───────────────────────────────────────────── */}
            {editing ? (
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-label-md font-medium text-on-surface-variant flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary text-base">edit_note</span>
                    Edit journal
                  </h3>
                  <div className="flex gap-2">
                    <button onClick={handleSave} className="btn-primary py-1 px-4 text-label-md">Save</button>
                    <button onClick={() => setEditing(false)} className="btn-secondary py-1 px-4 text-label-md">Cancel</button>
                  </div>
                </div>
                <textarea
                  value={editJournal}
                  onChange={(e) => setEditJournal(e.target.value)}
                  rows={5}
                  className="w-full bg-surface-container-low border border-outline-variant rounded-xl p-4 text-body-md focus:ring-2 focus:ring-primary outline-none resize-none transition-all"
                />
              </section>
            ) : checkin.journalText ? (
              <section className="space-y-2">
                <h3 className="text-label-md font-medium text-on-surface-variant flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary text-base">edit_note</span>
                  Journal
                  <span className="text-label-sm text-on-surface-variant">(encrypted)</span>
                </h3>
                <div className="bg-surface-container-low rounded-xl p-4 border border-outline-variant/30">
                  <p className="text-body-md text-on-surface leading-relaxed">{checkin.journalText}</p>
                </div>
              </section>
            ) : null}

            {/* ── Edit window notice ────────────────────────────────── */}
            {!checkin.isEditable && (
              <p className="text-label-sm text-on-surface-variant text-center">
                This check-in is no longer editable (24-hour window has passed).
              </p>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
