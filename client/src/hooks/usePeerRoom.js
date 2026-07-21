import { useEffect, useRef, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { peerRoomsSocket, connectAllSockets } from '../sockets/index';
import {
  receiveMessage, addJoinNotice, addLeaveNotice,
  setTyping, updateUserCount, markRoomClosed,
} from '../features/rooms/roomsSlice';
import { selectAccessToken } from '../features/auth/authSlice';

/**
 * usePeerRoom — manages Socket.io /peer-rooms events for one room.
 *
 * Usage:
 *   const { sendMessage, startTyping, stopTyping, flagMessage } = usePeerRoom(roomId);
 *
 * Socket.io events (plan §5.3):
 *   Emitted:  room:join, room:leave, message:send, message:flag, typing:start, typing:stop
 *   Received: room:join, room:leave, message:receive, typing:start, typing:stop, room:userCount, room:closed
 */
export default function usePeerRoom(roomId) {
  const dispatch     = useDispatch();
  const accessToken  = useSelector(selectAccessToken);
  const typingTimerRef = useRef(null);

  useEffect(() => {
    if (!roomId || !accessToken) return;

    // Ensure socket is connected with current token
    connectAllSockets(accessToken);

    // Join the Socket.io room
    peerRoomsSocket.emit('room:join', { roomId }, (ack) => {
      if (!ack?.ok) console.warn('[usePeerRoom] room:join failed:', ack?.error);
    });

    // ── Incoming event listeners ──────────────────────────────────────────
    peerRoomsSocket.on('message:receive', (data) => {
      dispatch(receiveMessage(data));
    });
    peerRoomsSocket.on('room:join', (data) => {
      dispatch(addJoinNotice(data));
    });
    peerRoomsSocket.on('room:leave', (data) => {
      dispatch(addLeaveNotice(data));
      dispatch(setTyping({ alias: data.alias, isTyping: false }));
    });
    peerRoomsSocket.on('typing:start', (data) => {
      dispatch(setTyping({ alias: data.alias, isTyping: true }));
    });
    peerRoomsSocket.on('typing:stop', (data) => {
      dispatch(setTyping({ alias: data.alias, isTyping: false }));
    });
    peerRoomsSocket.on('room:userCount', (data) => {
      dispatch(updateUserCount(data));
    });
    peerRoomsSocket.on('room:closed', (data) => {
      dispatch(markRoomClosed(data));
    });

    return () => {
      // Cleanup listeners
      peerRoomsSocket.off('message:receive');
      peerRoomsSocket.off('room:join');
      peerRoomsSocket.off('room:leave');
      peerRoomsSocket.off('typing:start');
      peerRoomsSocket.off('typing:stop');
      peerRoomsSocket.off('room:userCount');
      peerRoomsSocket.off('room:closed');

      // Leave the room on unmount
      peerRoomsSocket.emit('room:leave', { roomId });
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    };
  }, [roomId, accessToken, dispatch]);

  // ── Outgoing event helpers ─────────────────────────────────────────────

  const sendMessage = useCallback((content) => {
    return new Promise((resolve) => {
      peerRoomsSocket.emit('message:send', { roomId, content }, (ack) => {
        resolve(ack);
      });
    });
  }, [roomId]);

  const startTyping = useCallback(() => {
    peerRoomsSocket.emit('typing:start', { roomId });
    // Auto-stop typing after 3 seconds of no new input
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      peerRoomsSocket.emit('typing:stop', { roomId });
    }, 3000);
  }, [roomId]);

  const stopTyping = useCallback(() => {
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    peerRoomsSocket.emit('typing:stop', { roomId });
  }, [roomId]);

  const flagMessage = useCallback((messageId, reason = 'Inappropriate content') => {
    return new Promise((resolve) => {
      peerRoomsSocket.emit('message:flag', { messageId, reason }, (ack) => {
        resolve(ack);
      });
    });
  }, []);

  return { sendMessage, startTyping, stopTyping, flagMessage };
}
