/**
 * Counselor-Chat Socket.io Handler — /counselor-chat namespace
 *
 * Events (client → server):
 *   chat:send       { roomId, text }       — send a message
 *   chat:typing     { roomId }             — typing indicator
 *   chat:read       { roomId }             — mark messages as read
 *
 * Events (server → client):
 *   chat:message    { roomId, senderId, senderName, text, createdAt }
 *   chat:typing     { roomId, senderId, isTyping }
 *   chat:read       { roomId, readBy }
 */

const RATE_LIMIT_WINDOW = 60_000; // 1 minute
const RATE_LIMIT_MAX    = 20;     // 20 messages per minute

// Simple in-memory rate limiter per socket
const rateLimitMap = new Map();

function checkRateLimit(socketId) {
  const now = Date.now();
  const entry = rateLimitMap.get(socketId) || { count: 0, windowStart: now };

  if (now - entry.windowStart > RATE_LIMIT_WINDOW) {
    // Reset window
    entry.count = 0;
    entry.windowStart = now;
  }

  entry.count += 1;
  rateLimitMap.set(socketId, entry);

  return entry.count <= RATE_LIMIT_MAX;
}

/**
 * Register counselor-chat event handlers on the /counselor-chat namespace.
 * @param {import('socket.io').Namespace} namespace
 */
function registerCounselorChatHandlers(namespace) {
  namespace.on('connection', (socket) => {
    const userId   = socket.user?._id?.toString();
    const userRole = socket.user?.role;

    console.info(`[Socket /counselor-chat] connected: ${socket.id} (user=${userId} role=${userRole})`);

    // Each user joins a private room so targeted messages can be delivered
    if (userId) socket.join(`user:${userId}`);

    // ── chat:send ────────────────────────────────────────────────────────────
    socket.on('chat:send', ({ roomId, text, recipientId }) => {
      if (!roomId || !text?.trim()) return;

      // Rate limit
      if (!checkRateLimit(socket.id)) {
        socket.emit('chat:error', { code: 'RATE_LIMIT', message: 'Too many messages. Please slow down.' });
        return;
      }

      const message = {
        roomId,
        senderId:   userId,
        senderRole: userRole,
        text:       text.trim(),
        createdAt:  new Date().toISOString(),
      };

      // Deliver to all clients in the room (both user and counselor)
      namespace.to(roomId).emit('chat:message', message);

      // Also deliver to the specific recipient's private room (if provided)
      if (recipientId) {
        namespace.to(`user:${recipientId}`).emit('chat:message', message);
      }
    });

    // ── chat:join ────────────────────────────────────────────────────────────
    // User and counselor both call this to join the shared chat room
    socket.on('chat:join', ({ roomId }) => {
      if (!roomId) return;
      socket.join(roomId);
      socket.to(roomId).emit('chat:presence', { userId, status: 'online' });
      socket.emit('chat:joined', { roomId });
      console.info(`[Socket /counselor-chat] ${userId} joined room ${roomId}`);
    });

    // ── chat:leave ───────────────────────────────────────────────────────────
    socket.on('chat:leave', ({ roomId }) => {
      socket.leave(roomId);
      socket.to(roomId).emit('chat:presence', { userId, status: 'away' });
    });

    // ── chat:typing ──────────────────────────────────────────────────────────
    socket.on('chat:typing', ({ roomId, isTyping }) => {
      socket.to(roomId).emit('chat:typing', { roomId, senderId: userId, isTyping: !!isTyping });
    });

    // ── chat:read ────────────────────────────────────────────────────────────
    socket.on('chat:read', ({ roomId }) => {
      socket.to(roomId).emit('chat:read', { roomId, readBy: userId });
    });

    // ── disconnect ───────────────────────────────────────────────────────────
    socket.on('disconnect', (reason) => {
      rateLimitMap.delete(socket.id);
      console.info(`[Socket /counselor-chat] disconnected: ${socket.id} — ${reason}`);
    });
  });
}

module.exports = { registerCounselorChatHandlers };
