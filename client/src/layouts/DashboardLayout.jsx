import { useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { logoutThunk, selectUser, selectUserRole } from '../features/auth/authSlice';
import { fetchNotifications, selectUnreadCount } from '../features/notifications/notificationsSlice';
import { disconnectAllSockets } from '../sockets/index';
import api from '../services/api';


const NAV_ITEMS = {
  user: [
    { to: '/',             icon: 'mood',          label: 'Check-in'   },
    { to: '/rooms',        icon: 'groups',        label: 'Peers'      },
    { to: '/counselors',   icon: 'psychology',    label: 'Counselor'  },
    { to: '/group-sessions', icon: 'group_work',  label: 'Groups'     },
  ],
  peer_supporter: [
    { to: '/',           icon: 'mood',          label: 'Check-in'  },
    { to: '/rooms',      icon: 'groups',        label: 'Rooms'     },
    { to: '/resources',  icon: 'library_books', label: 'Resources' },
    { to: '/counselors', icon: 'psychology',    label: 'Counselor' },
  ],
  counselor: [
    { to: '/',          icon: 'dashboard',      label: 'Dashboard' },
    { to: '/clients',   icon: 'people',         label: 'Clients'   },
    { to: '/schedule',  icon: 'calendar_month', label: 'Schedule'  },
    { to: '/chat',      icon: 'chat',           label: 'Chat'      },
  ],
  admin: [
    { to: '/admin',            icon: 'analytics',      label: 'Analytics'  },
    { to: '/admin/moderation', icon: 'gavel',          label: 'Moderation' },
    { to: '/admin/users',      icon: 'manage_accounts',label: 'Users'      },
  ],
};

export default function DashboardLayout({ children }) {
  const location  = useLocation();
  const dispatch  = useDispatch();
  const navigate  = useNavigate();
  const user      = useSelector(selectUser);
  const role      = useSelector(selectUserRole) || 'user';
  const navItems  = NAV_ITEMS[role] || NAV_ITEMS.user;

  const unreadCount = useSelector(selectUnreadCount);

  // Fetch notification count on mount + after login
  useEffect(() => {
    dispatch(fetchNotifications({ limit: 1 }));
  }, [dispatch]);

  async function handleLogout() {
    await dispatch(logoutThunk());
    disconnectAllSockets();
    navigate('/login');
  }

  // Active route matching — /rooms/:id should light up /rooms tab
  function isActive(to) {
    if (to === '/') return location.pathname === '/';
    return location.pathname.startsWith(to);
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* ── Sticky Top Header ───────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 bg-surface shadow-nav px-margin-mobile py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-surface-lavender border-2 border-primary flex items-center justify-center overflow-hidden">
            <span className="material-symbols-outlined text-primary text-lg">person</span>
          </div>
          <div>
            <p className="text-label-md font-semibold text-on-surface leading-none">{user?.name || 'MindBridge'}</p>
            <p className="text-label-sm text-on-surface-variant capitalize">{role.replace('_', ' ')}</p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {/* Notification bell with badge */}
          <Link
            to="/notifications"
            className="relative w-10 h-10 flex items-center justify-center rounded-full hover:bg-surface-container transition-colors"
          >
            <span className="material-symbols-outlined text-on-surface-variant">notifications</span>
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-error text-on-error text-[9px] font-bold rounded-full flex items-center justify-center leading-none">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </Link>

          {/* Appointments shortcut (non-admin, non-counselor) */}
          {(role === 'user' || role === 'peer_supporter') && (
            <Link
              to="/appointments"
              className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-surface-container transition-colors"
              title="My Appointments"
            >
              <span className="material-symbols-outlined text-on-surface-variant">event</span>
            </Link>
          )}

          <button
            onClick={handleLogout}
            className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-surface-container transition-colors"
            title="Sign out"
          >
            <span className="material-symbols-outlined text-on-surface-variant">logout</span>
          </button>
        </div>
      </header>

      {/* ── Main content ─────────────────────────────────────────────────── */}
      <main className="flex-1 pb-24">{children}</main>

      {/* ── Fixed Bottom Navigation ──────────────────────────────────────── */}
      <nav className="fixed bottom-0 w-full z-50 flex justify-around items-center px-4 py-3 bg-surface shadow-nav rounded-t-xl">
        {navItems.map(({ to, icon, label }) => {
          const active = isActive(to);
          return (
            <Link
              key={to}
              to={to}
              className={`flex flex-col items-center justify-center transition-all duration-200 active:scale-90 ${
                active
                  ? 'bg-secondary-container text-on-secondary-container rounded-full px-4 py-1.5'
                  : 'text-on-surface-variant p-2 hover:bg-surface-blue rounded-lg'
              }`}
            >
              <span
                className="material-symbols-outlined text-[22px]"
                style={active ? { fontVariationSettings: "'FILL' 1" } : {}}
              >
                {icon}
              </span>
              <span className="text-label-sm mt-0.5">{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
