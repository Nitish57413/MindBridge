import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { notificationsSocket, counselorChatSocket, connectAllSockets } from '../sockets/index';
import { setLiveRiskScore } from '../features/risk/riskSlice';
import { pushNotification } from '../features/notifications/notificationsSlice';
import { selectAccessToken, selectIsAuthenticated } from '../features/auth/authSlice';

/**
 * SocketManager — mounts once at app root.
 * Connects all Socket.io namespaces after login and wires up listeners.
 * Disconnects on logout/token loss.
 */
export default function SocketManager() {
  const dispatch        = useDispatch();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const accessToken     = useSelector(selectAccessToken);

  useEffect(() => {
    if (!isAuthenticated || !accessToken) return;

    connectAllSockets(accessToken);

    // ── /notifications listeners ─────────────────────────────────────────
    // Real-time risk score from BullMQ worker → riskSlice
    notificationsSocket.on('risk:result', (data) => {
      dispatch(setLiveRiskScore(data));
    });

    // New notification → push into notificationsSlice (updates badge + list)
    notificationsSocket.on('notification:new', (data) => {
      dispatch(pushNotification(data));
    });

    // Escalation status updates (counselor acknowledged / resolved)
    notificationsSocket.on('escalation:acknowledged', (data) => {
      dispatch(pushNotification({
        _id:       `esc-ack-${Date.now()}`,
        type:      'escalation_acknowledged',
        title:     'Escalation Acknowledged',
        body:      data.note || 'A counselor has acknowledged your escalation.',
        isRead:    false,
        createdAt: new Date().toISOString(),
      }));
    });

    notificationsSocket.on('escalation:resolved', (data) => {
      dispatch(pushNotification({
        _id:       `esc-res-${Date.now()}`,
        type:      'escalation_resolved',
        title:     'Escalation Resolved',
        body:      data.note || 'Your escalation has been resolved.',
        isRead:    false,
        createdAt: new Date().toISOString(),
      }));
    });

    // ── /counselor-chat listeners ────────────────────────────────────────
    // Messages are handled locally in CounselorChat.jsx via the socket directly.
    // SocketManager only maintains the connection lifecycle.

    return () => {
      notificationsSocket.off('risk:result');
      notificationsSocket.off('notification:new');
      notificationsSocket.off('escalation:acknowledged');
      notificationsSocket.off('escalation:resolved');
    };
  }, [isAuthenticated, accessToken, dispatch]);

  return null;
}
