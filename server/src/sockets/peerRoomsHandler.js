const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const ChatRoom = require('../models/ChatRoom');
const Message  = require('../models/Message');
const { generateAlias } = require('../services/aliasGenerator');

// ── Rate-limit: max 10 messages/min per socket ────────────────────────────
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX       = 10;
const messageRateMap = new Map(); // socketId → { count, resetAt }

function checkRateLimit(socketId) {
  const now   = Date.now();
  const entry = messageRateMap.get(socketId);
  if (!entry || now > entry.resetAt) {
    messageRateMap.set(socketId, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) return false;
  entry.count++;
  return true;
}

/**
 * JWT socket auth middleware — replaces socketAuthStub for /peer-rooms
 */
function socketJwtAuth(socket, next) {
  try {
    const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(' ')[1];
    if (!token) return next(new Error('AUTH_REQUIRED'));
    const payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
    socket.user = { _id: payload.sub, role: payload.role };
    next();
  } catch {
    next(new Error('AUTH_INVALID'));
  }
}

/**
 * Register all /peer-rooms Socket.io event handlers.
 *
 * Events emitted:
 *   room:join      — user joined (alias only, no userId)
 *   room:leave     — user left (alias only)
 *   message:receive — new message (senderAlias + content, NO senderId)
 *   typing:start   — user started typing (alias)
 *   typing:stop    — user stopped typing (alias)
 *   room:userCount — participant count update
 *   room:closed    — room was closed
 *   error          — operation error
 *
 * ⚠️ CRITICAL PRIVACY RULE (plan §8):
 *   senderId is NEVER included in any emit to room members.
 *   Only senderAlias goes to peers.
 */
function registerPeerRoomsHandlers(peerRoomsNs) {
  peerRoomsNs.use(socketJwtAuth);

  peerRoomsNs.on('connection', (socket) => {
    const userId   = String(socket.user._id);
    const userRole = socket.user.role;
    console.info(`[/peer-rooms] connected: ${socket.id} (user=${userId})`);

    // ── room:join ──────────────────────────────────────────────────────────
    socket.on('room:join', async ({ roomId }, callback) => {
      try {
        const room = await ChatRoom.findById(roomId);
        if (!room || room.status !== 'active') {
          return callback?.({ ok: false, error: 'Room not found or closed' });
        }
        if (room.participants.length >= room.maxCapacity) {
          return callback?.({ ok: false, error: 'Room is full' });
        }

        // Assign alias (idempotent — same alias on re-join)
        let participant = room.participants.find(p => String(p.userId) === userId);
        if (!participant) {
          const alias = generateAlias(room.participants.map(p => p.alias));
          room.participants.push({ userId, alias, joinedAt: new Date() });
          await room.save();
          participant = room.participants.at(-1);
        }

        const alias = participant.alias;
        socket.join(`room:${roomId}`);
        socket.data.rooms = socket.data.rooms || {};
        socket.data.rooms[roomId] = alias; // store alias for this room

        // Notify peers (alias only — no userId)
        socket.to(`room:${roomId}`).emit('room:join', {
          alias,
          roomId,
          timestamp: new Date().toISOString(),
        });

        // Broadcast updated participant count
        peerRoomsNs.to(`room:${roomId}`).emit('room:userCount', {
          roomId,
          count: room.participants.length,
        });

        callback?.({ ok: true, alias, roomId });
        console.info(`[/peer-rooms] ${alias} joined room=${roomId}`);
      } catch (err) {
        console.error('[/peer-rooms] room:join error:', err.message);
        callback?.({ ok: false, error: 'Failed to join room' });
      }
    });

    // ── room:leave ─────────────────────────────────────────────────────────
    socket.on('room:leave', async ({ roomId }, callback) => {
      try {
        const alias = socket.data.rooms?.[roomId];
        const room  = await ChatRoom.findById(roomId);
        if (room) {
          room.participants = room.participants.filter(p => String(p.userId) !== userId);
          await room.save();
          peerRoomsNs.to(`room:${roomId}`).emit('room:userCount', { roomId, count: room.participants.length });
        }

        socket.leave(`room:${roomId}`);
        delete socket.data.rooms?.[roomId];
        messageRateMap.delete(socket.id);

        socket.to(`room:${roomId}`).emit('room:leave', {
          alias: alias || 'Someone',
          roomId,
          timestamp: new Date().toISOString(),
        });

        callback?.({ ok: true });
      } catch (err) {
        console.error('[/peer-rooms] room:leave error:', err.message);
        callback?.({ ok: false, error: 'Failed to leave room' });
      }
    });

    // ── message:send ──────────────────────────────────────────────────────
    socket.on('message:send', async ({ roomId, content }, callback) => {
      try {
        if (!content?.trim()) return callback?.({ ok: false, error: 'Empty message' });
        if (content.length > 1000) return callback?.({ ok: false, error: 'Message too long (max 1000 chars)' });

        // Rate limiting (plan §8)
        if (!checkRateLimit(socket.id)) {
          return callback?.({ ok: false, error: 'Sending too fast. Please slow down.' });
        }

        const room = await ChatRoom.findById(roomId).lean();
        if (!room || room.status !== 'active') {
          return callback?.({ ok: false, error: 'Room not found or closed' });
        }

        const participant = room.participants.find(p => String(p.userId) === userId);
        if (!participant) {
          return callback?.({ ok: false, error: 'You must join the room first' });
        }

        const alias = participant.alias;

        const msg = await Message.create({
          roomId,
          senderId: userId,       // ← server-side only
          senderAlias: alias,
          content: content.trim(),
        });

        // ⚠️ NEVER include senderId in the broadcast payload
        const payload = {
          _id:         msg._id,
          roomId:      msg.roomId,
          senderAlias: msg.senderAlias,
          content:     msg.content,
          createdAt:   msg.createdAt,
          isMine:      false, // overridden client-side by alias comparison
        };

        // Broadcast to ALL room members (including sender) — they'll distinguish by alias
        peerRoomsNs.to(`room:${roomId}`).emit('message:receive', payload);

        callback?.({ ok: true, messageId: msg._id });
      } catch (err) {
        console.error('[/peer-rooms] message:send error:', err.message);
        callback?.({ ok: false, error: 'Failed to send message' });
      }
    });

    // ── message:flag ──────────────────────────────────────────────────────
    socket.on('message:flag', async ({ messageId, reason }, callback) => {
      try {
        const msg = await Message.findById(messageId);
        if (!msg) return callback?.({ ok: false, error: 'Message not found' });

        msg.flagged    = true;
        msg.flagReason = reason || 'No reason provided';
        msg.flaggedBy  = userId;
        await msg.save();

        // Notify admins/moderators (counselor-chat namespace acts as moderation channel)
        try {
          const { getIO } = require('./index');
          getIO()?.of('/counselor-chat').emit('message:flagged', {
            messageId,
            roomId: msg.roomId,
            senderAlias: msg.senderAlias,
            reason: msg.flagReason,
          });
        } catch { /* ignore if io not initialised */ }

        callback?.({ ok: true });
      } catch (err) {
        console.error('[/peer-rooms] message:flag error:', err.message);
        callback?.({ ok: false, error: 'Failed to flag message' });
      }
    });

    // ── typing:start ──────────────────────────────────────────────────────
    socket.on('typing:start', ({ roomId }) => {
      const alias = socket.data.rooms?.[roomId];
      if (alias) {
        socket.to(`room:${roomId}`).emit('typing:start', { alias, roomId });
      }
    });

    // ── typing:stop ───────────────────────────────────────────────────────
    socket.on('typing:stop', ({ roomId }) => {
      const alias = socket.data.rooms?.[roomId];
      if (alias) {
        socket.to(`room:${roomId}`).emit('typing:stop', { alias, roomId });
      }
    });

    // ── disconnect ────────────────────────────────────────────────────────
    socket.on('disconnect', async (reason) => {
      console.info(`[/peer-rooms] disconnected: ${socket.id} (user=${userId}) — ${reason}`);
      messageRateMap.delete(socket.id);

      // Remove from all rooms joined in this session
      const rooms = socket.data.rooms || {};
      for (const [roomId, alias] of Object.entries(rooms)) {
        try {
          const room = await ChatRoom.findById(roomId);
          if (room) {
            room.participants = room.participants.filter(p => String(p.userId) !== userId);
            await room.save();
            peerRoomsNs.to(`room:${roomId}`).emit('room:leave', { alias, roomId, timestamp: new Date().toISOString() });
            peerRoomsNs.to(`room:${roomId}`).emit('room:userCount', { roomId, count: room.participants.length });
          }
        } catch { /* ignore */ }
      }
    });
  });
}

module.exports = { registerPeerRoomsHandlers };
