const Report  = require('../models/Report');
const Message = require('../models/Message');
const User    = require('../models/User');
const { createError } = require('../middleware/errorHandler');

// ── 1. POST /api/reports — any user can submit a report ──────────────────
async function submitReport(req, res, next) {
  try {
    const { contentType, contentId, reason } = req.body;
    if (!contentType || !contentId || !reason?.trim()) {
      return next(createError('contentType, contentId, and reason are required', 400));
    }

    const report = await Report.create({
      reportedBy:  req.user._id,
      contentType,
      contentId,
      reason: reason.trim(),
    });

    return res.status(201).json({ success: true, report });
  } catch (err) { next(err); }
}

// ── 2. GET /api/reports — admin lists all pending ─────────────────────────
async function listReports(req, res, next) {
  try {
    const { status = 'pending', page = 1, limit = 20 } = req.query;
    const skip = (Math.max(1, Number(page)) - 1) * Math.min(50, Number(limit));
    const filter = { status };

    const [reports, total] = await Promise.all([
      Report.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      Report.countDocuments(filter),
    ]);

    return res.json({ success: true, reports, pagination: { page: Number(page), limit: Number(limit), total } });
  } catch (err) { next(err); }
}

// ── 3. PUT /api/reports/:id/review — admin/counselor reviews ─────────────
async function reviewReport(req, res, next) {
  try {
    const { action, note } = req.body;  // action: 'dismiss' | 'action'
    if (!action) return next(createError('action is required (dismiss | action)', 400));

    const report = await Report.findById(req.params.id);
    if (!report) return next(createError('Report not found', 404));
    if (report.status !== 'pending') return next(createError('Report already reviewed', 400));

    report.status     = action === 'action' ? 'actioned' : 'dismissed';
    report.reviewedBy = req.user._id;
    report.reviewNote = note || null;
    report.reviewedAt = new Date();
    await report.save();

    // If actioned on a message — flag the message
    if (report.contentType === 'message' && action === 'action') {
      await Message.findByIdAndUpdate(report.contentId, { flagged: true, flagReason: note || 'Moderation actioned' });
    }

    // If actioned on a user — suspend account
    if (report.contentType === 'user' && action === 'action') {
      await User.findByIdAndUpdate(report.contentId, { status: 'suspended' });
    }

    return res.json({ success: true, report });
  } catch (err) { next(err); }
}

module.exports = { submitReport, listReports, reviewReport };
