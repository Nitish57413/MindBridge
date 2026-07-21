const GroupSession = require('../models/GroupSession');
const { createError } = require('../middleware/errorHandler');

// ── 1. GET /api/group-sessions — list open sessions ───────────────────────
async function listSessions(req, res, next) {
  try {
    const { topic, page = 1, limit = 20 } = req.query;
    const filter = { status: { $in: ['open', 'full'] }, scheduledAt: { $gte: new Date() } };
    if (topic) filter.topic = { $regex: topic, $options: 'i' };

    const skip = (Math.max(1, Number(page)) - 1) * Math.min(50, Number(limit));
    const [sessions, total] = await Promise.all([
      GroupSession.find(filter)
        .populate('counselorId', 'name counselorProfile')
        .sort({ scheduledAt: 1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      GroupSession.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      sessions: sessions.map(s => ({ ...s, participantCount: s.participants.length })),
      pagination: { page: Number(page), limit: Number(limit), total },
    });
  } catch (err) { next(err); }
}

// ── 2. POST /api/group-sessions — counselor creates ───────────────────────
async function createSession(req, res, next) {
  try {
    const { title, description, scheduledAt, duration, maxCapacity, topic } = req.body;
    if (!title?.trim())  return next(createError('title is required', 400));
    if (!scheduledAt)    return next(createError('scheduledAt is required', 400));

    const slotDate = new Date(scheduledAt);
    if (isNaN(slotDate) || slotDate <= new Date()) {
      return next(createError('scheduledAt must be a future date', 400));
    }

    const session = await GroupSession.create({
      title: title.trim(),
      description: description || '',
      counselorId: req.user._id,
      scheduledAt: slotDate,
      duration: duration || 60,
      maxCapacity: Math.min(30, Math.max(2, Number(maxCapacity) || 10)),
      topic: topic || '',
    });

    return res.status(201).json({ success: true, session });
  } catch (err) { next(err); }
}

// ── 3. POST /api/group-sessions/:id/book — user books a seat ─────────────
async function bookSession(req, res, next) {
  try {
    const session = await GroupSession.findById(req.params.id);
    if (!session)               return next(createError('Session not found', 404));
    if (session.status === 'completed' || session.status === 'cancelled') {
      return next(createError('Session is no longer available', 400));
    }

    const alreadyBooked = session.participants.some(
      p => String(p.userId) === String(req.user._id)
    );
    if (alreadyBooked) return next(createError('You are already registered', 400));
    if (session.participants.length >= session.maxCapacity) {
      return next(createError('Session is full', 400));
    }

    session.participants.push({ userId: req.user._id, joinedAt: new Date() });
    if (session.participants.length >= session.maxCapacity) session.status = 'full';
    await session.save();

    return res.json({ success: true, session, participantCount: session.participants.length });
  } catch (err) { next(err); }
}

// ── 4. DELETE /api/group-sessions/:id/cancel-booking — cancel seat ────────
async function cancelBooking(req, res, next) {
  try {
    const session = await GroupSession.findById(req.params.id);
    if (!session) return next(createError('Session not found', 404));

    const before = session.participants.length;
    session.participants = session.participants.filter(
      p => String(p.userId) !== String(req.user._id)
    );
    if (session.participants.length === before) {
      return next(createError('You are not registered for this session', 400));
    }

    // Re-open if was full
    if (session.status === 'full') session.status = 'open';
    await session.save();

    return res.json({ success: true, message: 'Booking cancelled' });
  } catch (err) { next(err); }
}

// ── 5. PUT /api/group-sessions/:id/cancel — counselor/admin cancels ───────
async function cancelSession(req, res, next) {
  try {
    const session = await GroupSession.findById(req.params.id);
    if (!session) return next(createError('Session not found', 404));

    const isOwner = String(session.counselorId) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) return next(createError('Not authorized', 403));

    session.status = 'cancelled';
    await session.save();

    return res.json({ success: true, message: 'Session cancelled' });
  } catch (err) { next(err); }
}

module.exports = { listSessions, createSession, bookSession, cancelBooking, cancelSession };
