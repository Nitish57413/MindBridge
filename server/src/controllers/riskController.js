const Checkin    = require('../models/Checkin');
const RiskScore  = require('../models/RiskScore');
const RiskConfig = require('../models/RiskConfig');
const { computeRiskScore, scoreToLevel } = require('../services/riskEngine');
const { decrypt } = require('../utils/crypto');
const { createError } = require('../middleware/errorHandler');

// ── 1. POST /api/risk/compute ─────────────────────────────────────────────
// Internal trigger — called directly by the BullMQ worker; protected by
// a shared internal secret rather than a user token.
async function compute(req, res, next) {
  try {
    const { checkinId } = req.body;
    if (!checkinId) return next(createError('checkinId is required', 400));

    const checkin = await Checkin.findById(checkinId).lean();
    if (!checkin) return next(createError('Check-in not found', 404));

    // Decrypt journal for engine
    if (checkin.journalText) {
      try { checkin.journalText = decrypt(checkin.journalText); }
      catch { checkin.journalText = null; }
    }

    const since = new Date();
    since.setDate(since.getDate() - 30);
    const recentCheckins = await Checkin.find({
      userId: checkin.userId,
      _id: { $ne: checkinId },
      isDeleted: false,
      createdAt: { $gte: since },
    }).sort({ createdAt: -1 }).limit(30).lean();

    const config   = await RiskConfig.findOne({ key: 'default' }).lean();
    const { score, factors } = computeRiskScore(checkin, recentCheckins, config);
    const riskLevel = scoreToLevel(score, config?.thresholds);

    const riskScore = await RiskScore.findOneAndUpdate(
      { checkinId },
      { userId: checkin.userId, checkinId, score, riskLevel, factors, modelVersion: '1.0.0', computedAt: new Date() },
      { upsert: true, new: true }
    );

    return res.status(200).json({ success: true, riskScore });
  } catch (err) {
    next(err);
  }
}

// ── 2. GET /api/risk/me/latest ────────────────────────────────────────────
async function getMyLatest(req, res, next) {
  try {
    const riskScore = await RiskScore.findOne({ userId: req.user._id })
      .sort({ computedAt: -1 })
      .lean();

    if (!riskScore) {
      return res.status(200).json({ success: true, riskScore: null });
    }

    return res.status(200).json({ success: true, riskScore });
  } catch (err) {
    next(err);
  }
}

// ── 3. GET /api/risk/user/:userId/history ─────────────────────────────────
// Counselor or admin only — see requireRole in routes
async function getUserHistory(req, res, next) {
  try {
    const { userId } = req.params;
    const page  = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, parseInt(req.query.limit) || 20);
    const skip  = (page - 1) * limit;

    const [riskScores, total] = await Promise.all([
      RiskScore.find({ userId })
        .sort({ computedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      RiskScore.countDocuments({ userId }),
    ]);

    return res.status(200).json({
      success: true,
      riskScores,
      pagination: { page, limit, total, pages: Math.ceil(total / limit), hasMore: skip + limit < total },
    });
  } catch (err) {
    next(err);
  }
}

// ── 4. PUT /api/risk/config/thresholds ────────────────────────────────────
// Admin only — tune scoring model
async function updateThresholds(req, res, next) {
  try {
    const { thresholds, weights } = req.body;

    // Validate thresholds: moderate < high < critical
    if (thresholds) {
      const { moderate = 40, high = 70, critical = 90 } = thresholds;
      if (!(moderate < high && high < critical)) {
        return next(createError('Thresholds must satisfy moderate < high < critical', 400));
      }
    }

    const config = await RiskConfig.findOneAndUpdate(
      { key: 'default' },
      {
        ...(thresholds && { thresholds }),
        ...(weights && { weights }),
        updatedByAdminId: req.user._id,
      },
      { upsert: true, new: true }
    );

    return res.status(200).json({ success: true, config });
  } catch (err) {
    next(err);
  }
}

// ── 5. POST /api/risk/:id/review ──────────────────────────────────────────
// Counselor marks a score as reviewed with notes
async function reviewScore(req, res, next) {
  try {
    const { note } = req.body;
    const riskScore = await RiskScore.findById(req.params.id);
    if (!riskScore) return next(createError('Risk score not found', 404));

    riskScore.reviewedByCounselorId = req.user._id;
    riskScore.reviewNote = note || null;
    riskScore.reviewedAt = new Date();
    await riskScore.save();

    return res.status(200).json({ success: true, riskScore });
  } catch (err) {
    next(err);
  }
}

module.exports = { compute, getMyLatest, getUserHistory, updateThresholds, reviewScore };
