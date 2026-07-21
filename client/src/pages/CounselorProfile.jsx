import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import DashboardLayout from '../layouts/DashboardLayout';
import api from '../services/api';

const SPECIALTY_COLORS = [
  'surface-blue', 'surface-sage', 'surface-lavender', 'surface-warm',
];

function SlotButton({ slot, selected, onSelect }) {
  const time = new Date(slot.scheduledAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  const date = new Date(slot.scheduledAt).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  return (
    <button
      onClick={() => slot.available && onSelect(slot)}
      disabled={!slot.available}
      className={`p-3 rounded-xl border text-center transition-all active:scale-95 ${
        !slot.available
          ? 'bg-surface-container border-outline-variant/20 opacity-40 cursor-not-allowed'
          : selected?.scheduledAt === slot.scheduledAt
            ? 'bg-primary border-primary text-on-primary shadow-sm'
            : 'bg-surface-container-lowest border-outline-variant/30 hover:border-primary hover:bg-surface-blue'
      }`}
    >
      <p className={`text-label-md font-bold ${selected?.scheduledAt === slot.scheduledAt ? 'text-on-primary' : 'text-on-surface'}`}>{time}</p>
      <p className={`text-label-sm mt-0.5 ${selected?.scheduledAt === slot.scheduledAt ? 'text-on-primary/80' : 'text-on-surface-variant'}`}>{date}</p>
    </button>
  );
}

export default function CounselorProfile() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [counselor, setCounselor] = useState(null);
  const [slots,     setSlots]     = useState([]);
  const [selected,  setSelected]  = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isBooking, setIsBooking] = useState(false);
  const [error,     setError]     = useState('');
  const [success,   setSuccess]   = useState('');

  useEffect(() => {
    Promise.all([
      api.get(`/api/counselors/${id}`).then(r => setCounselor(r.data.counselor)),
      api.get(`/api/counselors/${id}/availability`).then(r => setSlots(r.data.slots || [])),
    ]).finally(() => setIsLoading(false));
  }, [id]);


  async function handleBook() {
    if (!selected) return;
    setIsBooking(true);
    setError('');
    try {
      await api.post('/api/appointments', {
        counselorId: id,
        scheduledAt: selected.scheduledAt,
      });
      setSuccess('Session booked successfully! 🎉');
      setTimeout(() => navigate('/appointments'), 2000);
    } catch (e) {
      setError(e.response?.data?.error || 'Booking failed. Please try again.');
    } finally {
      setIsBooking(false);
    }
  }

  const specialties = counselor?.counselorProfile?.specialties || [];
  const availableSlots = slots.filter(s => s.available);

  return (
    <DashboardLayout>
      <div className="px-margin-mobile pt-4 pb-8 max-w-2xl mx-auto space-y-6 animate-slide-up">

        {/* Back button */}
        <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-label-md text-on-surface-variant hover:text-on-surface transition-colors">
          <span className="material-symbols-outlined text-base">arrow_back</span>
          Back
        </button>

        {isLoading ? (
          <div className="space-y-4">
            <div className="h-40 bg-surface-container rounded-xl animate-pulse" />
            <div className="h-48 bg-surface-container rounded-xl animate-pulse" />
          </div>
        ) : !counselor ? (
          <div className="text-center py-16">
            <p className="text-body-md text-on-surface-variant">Counselor not found.</p>
            <Link to="/counselors" className="text-primary font-semibold hover:underline mt-2 inline-block">Browse counselors</Link>
          </div>
        ) : (
          <>
            {/* ── Profile Card ─────────────────────────────────────────── */}
            <div className="bg-surface-container-lowest rounded-xl p-5 border border-outline-variant/20 shadow-sm space-y-4">
              <div className="flex items-start gap-5">
                <div className="w-20 h-20 rounded-xl bg-surface-blue flex items-center justify-center flex-shrink-0">
                  <span className="material-symbols-outlined text-4xl text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>person</span>
                </div>
                <div className="flex-1 min-w-0">
                  <h1 className="text-headline-md font-bold text-on-surface">{counselor.name}</h1>
                  <p className="text-label-md text-primary">{counselor.counselorProfile?.licenseNumber || 'Licensed Counselor'}</p>
                  <div className="flex flex-wrap gap-2 mt-3">
                    {specialties.map((s, i) => (
                      <span key={s} className={`px-2 py-0.5 bg-${SPECIALTY_COLORS[i % 4]} text-on-surface rounded-md text-label-sm font-semibold`}>{s}</span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Stats row */}
              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-surface-container">
                <div className="text-center">
                  <p className="text-label-sm text-on-surface-variant">Available Slots</p>
                  <p className="text-headline-md font-bold text-primary">{availableSlots.length}</p>
                </div>
                <div className="text-center">
                  <p className="text-label-sm text-on-surface-variant">Session</p>
                  <p className="text-headline-md font-bold text-on-surface">50 min</p>
                </div>
              </div>
            </div>

            {/* ── Availability Slots ───────────────────────────────────── */}
            <div className="space-y-3">
              <h2 className="text-body-md font-bold text-on-surface">Choose a Time</h2>
              {availableSlots.length === 0 ? (
                <div className="text-center py-10 bg-surface-container-lowest rounded-xl border border-outline-variant/20">
                  <span className="material-symbols-outlined text-4xl text-on-surface-variant">event_busy</span>
                  <p className="text-body-md text-on-surface-variant mt-2">No available slots in the next 7 days</p>
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {availableSlots.map(slot => (
                    <SlotButton key={slot.scheduledAt} slot={slot} selected={selected} onSelect={setSelected} />
                  ))}
                </div>
              )}
            </div>

            {/* ── Error / Success messages ─────────────────────────────── */}
            {error && (
              <div className="bg-error-container text-on-error-container px-4 py-3 rounded-xl text-label-md font-medium animate-fade-in">
                {error}
              </div>
            )}
            {success && (
              <div className="bg-surface-sage text-secondary px-4 py-3 rounded-xl text-label-md font-medium animate-fade-in flex items-center gap-2">
                <span className="material-symbols-outlined text-base" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                {success}
              </div>
            )}

            {/* ── Book CTA ────────────────────────────────────────────── */}
            <button
              id="counselor-book-session"
              onClick={handleBook}
              disabled={!selected || isBooking}
              className="w-full h-14 bg-primary text-on-primary rounded-full text-body-md font-bold shadow-sm hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-3"
            >
              {isBooking ? (
                <><span className="material-symbols-outlined animate-spin">progress_activity</span> Booking…</>
              ) : selected ? (
                <><span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>event_available</span>
                  Confirm Session — {new Date(selected.scheduledAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</>
              ) : (
                'Select a time slot above'
              )}
            </button>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
