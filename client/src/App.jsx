import { BrowserRouter } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import AppRoutes from './routes/AppRoutes';
import SocketManager from './components/SocketManager';
import { refreshTokenThunk } from './features/auth/authSlice';

/**
 * On first mount, silently try to restore the session using the
 * httpOnly refresh-token cookie. Shows a loading screen until done.
 */
export default function App() {
  const dispatch  = useDispatch();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    dispatch(refreshTokenThunk()).finally(() => setReady(true));
  }, [dispatch]);

  if (!ready) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-primary-container flex items-center justify-center animate-pulse">
            <span className="material-symbols-outlined text-primary text-3xl" style={{ fontVariationSettings: "'FILL' 1" }}>
              favorite
            </span>
          </div>
          <p className="text-label-md text-on-surface-variant">Loading MindBridge…</p>
        </div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <SocketManager />
      <AppRoutes />
    </BrowserRouter>
  );
}
