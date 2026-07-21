const Notification = require('../models/Notification');
const { getIO }    = require('../sockets/index');
const { createError } = require('../middleware/errorHandler');

/**
 * Utility: create + push a notification to the user in real time.
 * Used by other controllers (riskWorker, escalationController, etc.)
 */
async function pushNotification({ userId, type, title, body, data = null }) {
  const notif = await Notification.create({ userId, type, title, body, data });
  try {
    const io = getIO();
    if (io) {
      io.of('/notifications').to(`user:${userId}`).emit('notification:new', {
        _id:       notif._id,
        type:      notif.type,
        title:     notif.title,
        body:      notif.body,
        data:      notif.data,
        isRead:    false,
        createdAt: notif.createdAt,
      });
    }
  } catch { /* non-fatal */ }
  return notif;
}

// ── 1. GET /api/notifications — list own ─────────────────────────────────
async function listNotifications(req, res, next) {
  try {
    const { unreadOnly, page = 1, limit = 30 } = req.query;
    const filter = { userId: req.user._id };
    if (unreadOnly === 'true') filter.isRead = false;

    const skip = (Math.max(1, Number(page)) - 1) * Math.min(50, Number(limit));
    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)).lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({ userId: req.user._id, isRead: false }),
    ]);

    return res.json({
      success: true,
      notifications,
      unreadCount,
      pagination: { page: Number(page), limit: Number(limit), total },
    });
  } catch (err) { next(err); }
}

// ── 2. PUT /api/notifications/:id/read — mark single read ────────────────
async function markRead(req, res, next) {
  try {
    const notif = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { isRead: true, readAt: new Date() },
      { new: true }
    ).lean();
    if (!notif) return next(createError('Notification not found', 404));
    return res.json({ success: true, notification: notif });
  } catch (err) { next(err); }
}

// ── 3. PUT /api/notifications/read-all — mark all read ───────────────────
async function markAllRead(req, res, next) {
  try {
    await Notification.updateMany(
      { userId: req.user._id, isRead: false },
      { isRead: true, readAt: new Date() }
    );
    return res.json({ success: true, message: 'All notifications marked as read' });
  } catch (err) { next(err); }
}

// ── 4. DELETE /api/notifications/:id — dismiss ────────────────────────────
async function deleteNotification(req, res, next) {
  try {
    const notif = await Notification.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!notif) return next(createError('Notification not found', 404));
    return res.json({ success: true, message: 'Notification deleted' });
  } catch (err) { next(err); }
}

module.exports = { pushNotification, listNotifications, markRead, markAllRead, deleteNotification };
