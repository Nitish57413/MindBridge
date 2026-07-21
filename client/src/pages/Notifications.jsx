import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  fetchNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  dismissNotification,
  selectNotifications,
  selectUnreadCount,
  selectNotifLoading,
} from '../features/notifications/notificationsSlice';
import DashboardLayout from '../layouts/DashboardLayout';
import notificationService from '../services/notificationService';

const TYPE_CONFIG = {
  risk_alert:              { icon: 'warning',         color: 'critical-amber', label: 'Risk Alert'        },
  escalation_acknowledged: { icon: 'support_agent',   color: 'primary',        label: 'Escalation Update' },
  escalation_resolved:     { icon: 'check_circle',    color: 'secondary',      label: 'Resolved'          },
  appointment_reminder:    { icon: 'event',           color: 'primary',        label: 'Reminder'          },
  appointment_confirmed:   { icon: 'event_available', color: 'secondary',      label: 'Appointment'       },
  appointment_cancelled:   { icon: 'event_busy',      color: 'error',          label: 'Cancelled'         },
  system:                  { icon: 'info',            color: 'outline',        label: 'System'            },
};

function timeAgo(iso) {
  const diff = Math.floor((Date.now() - new Date(iso)) / 1000);
  if (diff < 60)    return 'just now';
  if (diff < 3600)  return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export default function Notifications() {
  const dispatch    = useDispatch();
  const items       = useSelector(selectNotifications);
  const unreadCount = useSelector(selectUnreadCount);
  const isLoading   = useSelector(selectNotifLoading);

  useEffect(() => {
    dispatch(fetchNotifications());
  }, [dispatch]);

  function handleMarkRead(id) {
    dispatch(markNotificationRead(id));
    // Fire-and-forget API call (slice does optimistic update)
    notificationService.markRead(id).catch(() => {});
  }

  function handleMarkAllRead() {
    dispatch(markAllNotificationsRead());
    notificationService.markAllRead().catch(() => {});
  }

  function handleDismiss(id) {
    dispatch(dismissNotification(id));
    notificationService.remove(id).catch(() => {});
  }

  return (
    <DashboardLayout>
      <div className="px-margin-mobile pt-4 pb-8 max-w-2xl mx-auto space-y-6 animate-slide-up">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-headline-lg-mobile font-bold text-on-surface">Notifications</h1>
            {unreadCount > 0 && (
              <p className="text-label-md text-on-surface-variant mt-0.5">
                {unreadCount} unread
              </p>
            )}
          </div>
          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllRead}
              className="text-label-md text-primary font-semibold hover:underline"
            >
              Mark all read
            </button>
          )}
        </div>

        {/* List */}
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => <div key={i} className="h-20 bg-surface-container rounded-xl animate-pulse" />)}
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-16 space-y-3">
            <span className="material-symbols-outlined text-5xl text-on-surface-variant">notifications_off</span>
            <h3 className="text-headline-md font-semibold text-on-surface">All caught up!</h3>
            <p className="text-body-md text-on-surface-variant">No notifications yet.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map(n => {
              const cfg = TYPE_CONFIG[n.type] || TYPE_CONFIG.system;
              return (
                <div
                  key={n._id}
                  onClick={() => !n.isRead && handleMarkRead(n._id)}
                  className={`flex items-start gap-4 p-4 rounded-xl border transition-all cursor-pointer group ${
                    n.isRead
                      ? 'bg-surface-container-lowest border-outline-variant/20 opacity-80'
                      : 'bg-surface border-primary/10 shadow-sm hover:shadow-card'
                  }`}
                >
                  {/* Icon */}
                  <div className={`w-10 h-10 rounded-full flex-shrink-0 flex items-center justify-center bg-${cfg.color}/10`}>
                    <span
                      className={`material-symbols-outlined text-${cfg.color} text-[20px]`}
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      {cfg.icon}
                    </span>
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className={`text-label-md font-bold truncate ${n.isRead ? 'text-on-surface-variant' : 'text-on-surface'}`}>
                          {n.title}
                        </p>
                        <p className="text-label-sm text-on-surface-variant line-clamp-2 mt-0.5">{n.body}</p>
                      </div>
                      {!n.isRead && (
                        <div className="w-2 h-2 rounded-full bg-primary flex-shrink-0 mt-1.5" />
                      )}
                    </div>
                    <p className="text-label-sm text-outline mt-1">{timeAgo(n.createdAt)}</p>
                  </div>

                  {/* Dismiss */}
                  <button
                    onClick={e => { e.stopPropagation(); handleDismiss(n._id); }}
                    className="opacity-0 group-hover:opacity-100 transition-opacity p-1 text-outline hover:text-error flex-shrink-0"
                  >
                    <span className="material-symbols-outlined text-base">close</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
