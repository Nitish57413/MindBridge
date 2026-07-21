import { Routes, Route } from 'react-router-dom';
import ProtectedRoute   from './ProtectedRoute';
import PublicOnlyRoute  from './PublicOnlyRoute';

// ── Auth pages ────────────────────────────────────────────────────────────
import Login          from '../pages/auth/Login';
import Register       from '../pages/auth/Register';
import ForgotPassword from '../pages/auth/ForgotPassword';
import ResetPassword  from '../pages/auth/ResetPassword';
import VerifyEmail    from '../pages/auth/VerifyEmail';

// ── Core pages ────────────────────────────────────────────────────────────
import Home             from '../pages/Home';
import CheckIn          from '../pages/CheckIn';
import CheckInHistory   from '../pages/CheckInHistory';
import CheckInDetail    from '../pages/CheckInDetail';
import Resources        from '../pages/Resources';
import ResourceDetail   from '../pages/ResourceDetail';
import PeerRooms        from '../pages/PeerRooms';
import PeerRoom         from '../pages/PeerRoom';
import Counselors       from '../pages/Counselors';
import CounselorProfile from '../pages/CounselorProfile';
import CounselorChat    from '../pages/CounselorChat';
import MyAppointments   from '../pages/MyAppointments';
import Notifications    from '../pages/Notifications';
import GroupSessions    from '../pages/GroupSessions';
import AdminDashboard   from '../pages/AdminDashboard';

// ── Counselor-role pages ──────────────────────────────────────────────────
import CounselorClients  from '../pages/CounselorClients';
import CounselorSchedule from '../pages/CounselorSchedule';

export default function AppRoutes() {
  return (
    <Routes>
      {/* ── Public / auth ─────────────────────────────────────────────── */}
      <Route path="/login"                 element={<PublicOnlyRoute><Login /></PublicOnlyRoute>} />
      <Route path="/register"              element={<PublicOnlyRoute><Register /></PublicOnlyRoute>} />
      <Route path="/forgot-password"       element={<PublicOnlyRoute><ForgotPassword /></PublicOnlyRoute>} />
      <Route path="/reset-password/:token" element={<ResetPassword />} />
      <Route path="/verify-email/:token"   element={<VerifyEmail />} />

      {/* ── Home ──────────────────────────────────────────────────────── */}
      <Route path="/" element={<ProtectedRoute><Home /></ProtectedRoute>} />

      {/* ── Module 2 — Mood / Journal ─────────────────────────────────── */}
      <Route path="/checkin"         element={<ProtectedRoute><CheckIn /></ProtectedRoute>} />
      <Route path="/checkin/history" element={<ProtectedRoute><CheckInHistory /></ProtectedRoute>} />
      <Route path="/checkin/:id"     element={<ProtectedRoute><CheckInDetail /></ProtectedRoute>} />

      {/* ── Module 4 — Peer Chat Rooms ────────────────────────────────── */}
      <Route path="/rooms"     element={<ProtectedRoute><PeerRooms /></ProtectedRoute>} />
      <Route path="/rooms/:id" element={<ProtectedRoute><PeerRoom /></ProtectedRoute>} />

      {/* ── Module 5 — Counselor Matching & Scheduling ────────────────── */}
      <Route path="/counselors"     element={<ProtectedRoute><Counselors /></ProtectedRoute>} />
      <Route path="/counselors/:id" element={<ProtectedRoute><CounselorProfile /></ProtectedRoute>} />
      <Route path="/appointments"   element={<ProtectedRoute><MyAppointments /></ProtectedRoute>} />

      {/* ── Module 6 — Counselor Chat ─────────────────────────────────── */}
      <Route path="/chat" element={<ProtectedRoute><CounselorChat /></ProtectedRoute>} />

      {/* ── Module 7 — Resource Library ───────────────────────────────── */}
      <Route path="/resources"     element={<ProtectedRoute><Resources /></ProtectedRoute>} />
      <Route path="/resources/:id" element={<ProtectedRoute><ResourceDetail /></ProtectedRoute>} />

      {/* ── Module 10 — Notifications ─────────────────────────────────── */}
      <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />

      {/* ── Module 11 — Group Therapy Booking ─────────────────────────── */}
      <Route path="/group-sessions" element={<ProtectedRoute><GroupSessions /></ProtectedRoute>} />

      {/* ── Module 9 — Admin Dashboard ────────────────────────────────── */}
      <Route path="/admin"            element={<ProtectedRoute roles={['admin']}><AdminDashboard /></ProtectedRoute>} />
      <Route path="/admin/analytics"  element={<ProtectedRoute roles={['admin']}><AdminDashboard /></ProtectedRoute>} />
      <Route path="/admin/users"      element={<ProtectedRoute roles={['admin']}><AdminDashboard /></ProtectedRoute>} />
      <Route path="/admin/moderation" element={<ProtectedRoute roles={['admin']}><AdminDashboard /></ProtectedRoute>} />

      {/* ── Counselor-only routes ──────────────────────────────────────── */}
      <Route path="/clients"  element={<ProtectedRoute roles={['counselor']}><CounselorClients /></ProtectedRoute>} />
      <Route path="/schedule" element={<ProtectedRoute roles={['counselor']}><CounselorSchedule /></ProtectedRoute>} />

      {/* ── Misc ──────────────────────────────────────────────────────── */}
      <Route path="/unauthorized" element={
        <div className="flex flex-col items-center justify-center min-h-screen bg-background gap-4 p-8">
          <span className="material-symbols-outlined text-5xl text-critical-amber">lock</span>
          <h1 className="text-headline-md font-bold text-on-surface">Access denied</h1>
          <p className="text-body-md text-on-surface-variant">You don't have permission to view this page.</p>
        </div>
      } />
      <Route path="*" element={
        <div className="flex flex-col items-center justify-center min-h-screen bg-background gap-4 p-8">
          <span className="material-symbols-outlined text-5xl text-on-surface-variant">search_off</span>
          <h1 className="text-headline-md font-bold text-on-surface">Page not found</h1>
          <p className="text-body-md text-on-surface-variant">The page you're looking for doesn't exist.</p>
        </div>
      } />
    </Routes>
  );
}
