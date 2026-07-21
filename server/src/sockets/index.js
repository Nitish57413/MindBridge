const { Server: SocketIOServer } = require('socket.io');
const { env } = require('../config/env');
const { isRedisAvailable, getRedisPublisher, getRedisSubscriber } = require('../config/redis');
const { registerPeerRoomsHandlers }    = require('./peerRoomsHandler');
const { registerCounselorChatHandlers } = require('./counselorChatHandler');
const jwt = require('jsonwebtoken');

let io;

/**
 * Initialise Socket.io.
 * Uses Redis adapter for horizontal scaling when Redis is available.
 * Falls back to in-memory adapter (single-server, dev-mode) when Redis is absent.
 *
 * Namespaces:
 *   /peer-rooms       — anonymous peer-support chat
 *   /counselor-chat   — 1:1 secure counselor sessions
 *   /notifications    — real-time in-app alerts
 */
function initSocketIO(httpServer) {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin:      env.CLIENT_ORIGIN,
      methods:     ['GET', 'POST'],
      credentials: true,
    },
    pingTimeout:  60000,
    pingInterval: 25000,
  });

  // Attach Redis adapter only when Redis is connected
  if (isRedisAvailable()) {
    try {
      const { createAdapter } = require('@socket.io/redis-adapter');
      io.adapter(createAdapter(getRedisPublisher(), getRedisSubscriber()));
      console.info('📡  Socket.io using Redis adapter (horizontal scaling enabled)');
    } catch (err) {
      console.warn('⚠️   Redis adapter failed — falling back to in-memory:', err.message);
    }
  } else {
    console.info('📡  Socket.io using in-memory adapter (single server, dev mode)');
  }

  // ── /peer-rooms ────────────────────────────────────────────────────────────
  const peerRooms = io.of('/peer-rooms');
  registerPeerRoomsHandlers(peerRooms);

  // ── /counselor-chat ────────────────────────────────────────────────────────
  const counselorChat = io.of('/counselor-chat');
  counselorChat.use(jwtSocketAuth);
  registerCounselorChatHandlers(counselorChat);

  // ── /notifications ─────────────────────────────────────────────────────────
  const notifications = io.of('/notifications');
  notifications.use(jwtSocketAuth);
  notifications.on('connection', (socket) => {
    const userId = socket.user?._id;
    console.info(`[Socket /notifications] connected: ${socket.id} (user=${userId})`);
    if (userId) socket.join(`user:${userId}`);
    socket.on('disconnect', (reason) =>
      console.info(`[Socket /notifications] disconnected: ${socket.id} — ${reason}`)
    );
  });

  console.info('✅  Socket.io initialised — namespaces: /peer-rooms, /counselor-chat, /notifications');
  return io;
}

function jwtSocketAuth(socket, next) {
  try {
    const token = socket.handshake.auth?.token
      || socket.handshake.headers?.authorization?.split(' ')[1];
    if (!token) return next(new Error('AUTH_REQUIRED'));
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
    socket.user = { _id: payload.sub, role: payload.role };
    next();
  } catch {
    next(new Error('AUTH_INVALID'));
  }
}

function getIO() { return io || null; }

module.exports = { initSocketIO, getIO };
