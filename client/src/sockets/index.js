import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

const commonOptions = {
  autoConnect: false,
  reconnectionAttempts: 5,
  reconnectionDelay: 2000,
};

export const peerRoomsSocket    = io(`${SOCKET_URL}/peer-rooms`,     commonOptions);
export const counselorChatSocket = io(`${SOCKET_URL}/counselor-chat`, commonOptions);
export const notificationsSocket = io(`${SOCKET_URL}/notifications`,  commonOptions);

/**
 * Connect all sockets with the user's access token (call after login).
 * Token is passed via handshake auth — verified server-side in Module 1 middleware.
 */
export function connectAllSockets(token) {
  const auth = token ? { token } : {};
  [peerRoomsSocket, counselorChatSocket, notificationsSocket].forEach((s) => {
    s.auth = auth;
    if (!s.connected) s.connect();
  });
}

/**
 * Disconnect all sockets (call on logout).
 */
export function disconnectAllSockets() {
  [peerRoomsSocket, counselorChatSocket, notificationsSocket].forEach((s) => s.disconnect());
}

// Update the auth token on all connected sockets (call after token refresh)
export function updateSocketToken(token) {
  [peerRoomsSocket, counselorChatSocket, notificationsSocket].forEach((s) => {
    s.auth = { token };
  });
}

if (import.meta.env.DEV) {
  peerRoomsSocket.on('connect',     () => console.info('[Socket] ✅ /peer-rooms connected'));
  peerRoomsSocket.on('server:hello', (d) => console.info('[Socket] 👋 /peer-rooms:', d));
  peerRoomsSocket.on('disconnect',  (r) => console.warn('[Socket] ❌ /peer-rooms:', r));
  notificationsSocket.on('connect', () => console.info('[Socket] ✅ /notifications connected'));
}
