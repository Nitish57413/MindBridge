const Escalation = require('../models/Escalation');
const User       = require('../models/User');
const { createError } = require('../middleware/errorHandler');
const { getIO }  = require('../sockets/index');

// ── 1. GET /api/escalations — counselor/admin list ────────────────────────
async function listEscalations(req, res, next) {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const filter = {};

    // Counselors only see escalations assigned to them
    if (req.user.role === 'counselor') {
      filter.assignedCounselorId = req.user._id;
    }
    if (status) filter.status = status;

    const skip = (Math.max(1, Number(page)) - 1) * Math.min(50, Number(limit));
    const [escalations, total] = await Promise.all([
      Escalation.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      Escalation.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      escalations,
      pagination: { page: Number(page), limit: Number(limit), total },
    });
  } catch (err) { next(err); }
}

// ── 2. GET /api/escalations/:id — detail ─────────────────────────────────
async function getEscalation(req, res, next) {
  try {
    const esc = await Escalation.findById(req.params.id).lean();
    if (!esc) return next(createError('Escalation not found', 404));

    // Counselors may only view their own assigned escalations
    if (req.user.role === 'counselor' &&
        String(esc.assignedCounselorId) !== String(req.user._id)) {
      return next(createError('Access denied', 403));
    }

    return res.json({ success: true, escalation: esc });
  } catch (err) { next(err); }
}

// ── 3. PUT /api/escalations/:id/acknowledge ───────────────────────────────
async function acknowledgeEscalation(req, res, next) {
  try {
    const esc = await Escalation.findById(req.params.id);
    if (!esc) return next(createError('Escalation not found', 404));
    if (esc.status !== 'open') return next(createError('Only open escalations can be acknowledged', 400));

    esc.status = 'acknowledged';
    esc.assignedCounselorId = req.user._id;
    esc.resolvedAt = null;
    await esc.save();

    // Notify the user that their escalation was acknowledged
    try {
      const io = getIO();
      if (io) {
        io.of('/notifications').to(`user:${esc.userId}`).emit('escalation:acknowledged', {
          escalationId: esc._id,
          counselorId:  req.user._id,
          timestamp:    new Date().toISOString(),
        });
      }
    } catch { /* non-fatal */ }

    return res.json({ success: true, escalation: esc });
  } catch (err) { next(err); }
}

// ── 4. PUT /api/escalations/:id/resolve ──────────────────────────────────
async function resolveEscalation(req, res, next) {
  try {
    const { note } = req.body;
    const esc = await Escalation.findById(req.params.id);
    if (!esc) return next(createError('Escalation not found', 404));
    if (esc.status === 'resolved') return next(createError('Already resolved', 400));

    esc.status     = 'resolved';
    esc.resolvedAt = new Date();
    if (note) esc.note = note;
    await esc.save();

    // Notify user
    try {
      const io = getIO();
      if (io) {
        io.of('/notifications').to(`user:${esc.userId}`).emit('escalation:resolved', {
          escalationId: esc._id,
          timestamp:    new Date().toISOString(),
          note:         note || null,
        });
      }
    } catch { /* non-fatal */ }

    return res.json({ success: true, escalation: esc });
  } catch (err) { next(err); }
}

// ── 5. GET /api/escalations/me — user views own escalations ──────────────
async function myEscalations(req, res, next) {
  try {
    const escalations = await Escalation.find({ userId: req.user._id })
      .sort({ createdAt: -1 }).lean();
    return res.json({ success: true, escalations });
  } catch (err) { next(err); }
}

module.exports = {
  listEscalations, getEscalation,
  acknowledgeEscalation, resolveEscalation,
  myEscalations,
};
