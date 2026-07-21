const ChatRoom = require('../models/ChatRoom');
const Message  = require('../models/Message');
const { generateAlias } = require('../services/aliasGenerator');
const { createError }   = require('../middleware/errorHandler');

// ── Sanitise a room before sending to client ───────────────────────────────
// NEVER expose participants.userId to peers (plan §8 constraint)
function sanitizeRoom(room, viewerUserId = null) {
  const obj = room.toObject ? room.toObject() : { ...room };
  return {
    _id:         obj._id,
    type:        obj.type,
    name:        obj.name,
    topic:       obj.topic,
    isAnonymous: obj.isAnonymous,
    hostId:      obj.hostId,
    // Only expose aliases (strip userId)
    participants: obj.participants.map(p => ({ alias: p.alias, joinedAt: p.joinedAt })),
    participantCount: obj.participants.length,
    maxCapacity: obj.maxCapacity,
    status:      obj.status,
    // Viewer's own alias, if in room
    myAlias: viewerUserId
      ? obj.participants.find(p => String(p.userId) === String(viewerUserId))?.alias || null
      : null,
    createdAt: obj.createdAt,
  };
}

// ── 1. GET /api/rooms ─────────────────────────────────────────────────────
async function listRooms(req, res, next) {
  try {
    const { topic, page = 1, limit = 20 } = req.query;
    const filter = { status: 'active', type: 'peer' };
    if (topic) filter.topic = { $regex: topic, $options: 'i' };

    const skip = (Math.max(1, Number(page)) - 1) * Math.min(50, Number(limit));
    const [rooms, total] = await Promise.all([
      ChatRoom.find(filter).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)).lean(),
      ChatRoom.countDocuments(filter),
    ]);

    const safe = rooms.map(r => sanitizeRoom({ ...r, toObject: () => r }));
    return res.json({ success: true, rooms: safe, pagination: { page: Number(page), total } });
  } catch (err) { next(err); }
}

// ── 2. POST /api/rooms ────────────────────────────────────────────────────
async function createRoom(req, res, next) {
  try {
    const { name, topic, maxCapacity = 20 } = req.body;
    if (!name?.trim()) return next(createError('Room name is required', 400));

    const room = await ChatRoom.create({
      type: 'peer',
      name: name.trim(),
      topic: topic?.trim() || '',
      isAnonymous: true,
      hostId: req.user._id,
      participants: [],
      maxCapacity: Math.min(50, Math.max(2, Number(maxCapacity) || 20)),
      status: 'active',
    });

    return res.status(201).json({ success: true, room: sanitizeRoom(room) });
  } catch (err) { next(err); }
}

// ── 3. GET /api/rooms/:id ─────────────────────────────────────────────────
async function getRoom(req, res, next) {
  try {
    const room = await ChatRoom.findById(req.params.id);
    if (!room) return next(createError('Room not found', 404));
    return res.json({ success: true, room: sanitizeRoom(room, req.user._id) });
  } catch (err) { next(err); }
}

// ── 4. POST /api/rooms/:id/join ───────────────────────────────────────────
async function joinRoom(req, res, next) {
  try {
    const room = await ChatRoom.findById(req.params.id);
    if (!room)              return next(createError('Room not found', 404));
    if (room.status !== 'active') return next(createError('Room is closed', 400));

    // Check if already a participant
    const existing = room.participants.find(p => String(p.userId) === String(req.user._id));
    if (existing) {
      return res.json({ success: true, room: sanitizeRoom(room, req.user._id), alias: existing.alias });
    }

    // Capacity check
    if (room.participants.length >= room.maxCapacity) {
      return next(createError('Room is full', 400));
    }

    const usedAliases = room.participants.map(p => p.alias);
    const alias = generateAlias(usedAliases);

    room.participants.push({ userId: req.user._id, alias, joinedAt: new Date() });
    await room.save();

    return res.json({ success: true, room: sanitizeRoom(room, req.user._id), alias });
  } catch (err) { next(err); }
}

// ── 5. POST /api/rooms/:id/leave ──────────────────────────────────────────
async function leaveRoom(req, res, next) {
  try {
    const room = await ChatRoom.findById(req.params.id);
    if (!room) return next(createError('Room not found', 404));

    room.participants = room.participants.filter(p => String(p.userId) !== String(req.user._id));
    await room.save();

    return res.json({ success: true, message: 'Left room' });
  } catch (err) { next(err); }
}

// ── 6. GET /api/rooms/:id/messages ────────────────────────────────────────
async function getMessages(req, res, next) {
  try {
    const room = await ChatRoom.findById(req.params.id).lean();
    if (!room) return next(createError('Room not found', 404));

    const page  = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 50);
    const skip  = (page - 1) * limit;

    const [messages, total] = await Promise.all([
      Message.find({ roomId: req.params.id, isDeleted: false })
        .sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Message.countDocuments({ roomId: req.params.id, isDeleted: false }),
    ]);

    // Strip senderId before returning to client (PRIVACY)
    const safe = messages.map(({ senderId: _s, ...m }) => m);

    return res.json({
      success: true,
      messages: safe.reverse(), // chronological order
      pagination: { page, limit, total, hasMore: skip + limit < total },
    });
  } catch (err) { next(err); }
}

// ── 7. PUT /api/rooms/:id/close ───────────────────────────────────────────
async function closeRoom(req, res, next) {
  try {
    const room = await ChatRoom.findById(req.params.id);
    if (!room) return next(createError('Room not found', 404));

    const isHost  = String(room.hostId) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isHost && !isAdmin) return next(createError('Only the host or admin can close this room', 403));

    room.status = 'closed';
    room.participants = [];
    await room.save();

    // Notify room via Socket.io (best-effort)
    try {
      const { getIO } = require('../sockets/index');
      getIO()?.of('/peer-rooms').to(`room:${req.params.id}`).emit('room:closed', { roomId: req.params.id });
    } catch { /* ignore */ }

    return res.json({ success: true, message: 'Room closed' });
  } catch (err) { next(err); }
}

module.exports = { listRooms, createRoom, getRoom, joinRoom, leaveRoom, getMessages, closeRoom };
