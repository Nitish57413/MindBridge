const { Worker } = require('bullmq');
const { getRedisClient } = require('../config/redis');
const { decrypt } = require('../utils/crypto');
const { computeRiskScore, scoreToLevel } = require('../services/riskEngine');
const RiskScore  = require('../models/RiskScore');
const RiskConfig = require('../models/RiskConfig');
const Checkin    = require('../models/Checkin');
const Escalation = require('../models/Escalation');

/**
 * Risk-Scoring Worker — Module 3 full implementation.
 * Replaces the stub created in Module 2.
 *
 * Per plan §7:
 *  1. Load check-in + 30-day history
 *  2. Decrypt journalText for keyword/sentiment analysis
 *  3. Compute weighted score using riskEngine.js
 *  4. Save RiskScore document
 *  5. Push result to client via Socket.io /notifications namespace
 *  6. If critical → auto-create escalation + push to counselor queue
 */
const riskScoringWorker = new Worker(
  'risk-scoring',
  async (job) => {
    const { checkinId, userId } = job.data;
    console.info(`[RiskWorker] Processing checkin=${checkinId} user=${userId}`);

    // 1. Load the triggering check-in
    const checkin = await Checkin.findById(checkinId).lean();
    if (!checkin) {
      console.warn(`[RiskWorker] Checkin ${checkinId} not found — skipping`);
      return;
    }

    // 2. Decrypt journal for NLP (never stored decrypted)
    if (checkin.journalText) {
      try { checkin.journalText = decrypt(checkin.journalText); }
      catch { checkin.journalText = null; }
    }

    // 3. Load last 30 days of check-ins for trend analysis
    const since = new Date();
    since.setDate(since.getDate() - 30);
    const recentCheckins = await Checkin.find({
      userId,
      _id: { $ne: checkinId },
      isDeleted: false,
      createdAt: { $gte: since },
    }).sort({ createdAt: -1 }).limit(30).lean();

    // 4. Load admin-configured thresholds (fallback to defaults)
    const config = await RiskConfig.findOne({ key: 'default' }).lean();

    // 5. Compute score
    const { score, factors } = computeRiskScore(checkin, recentCheckins, config);
    const riskLevel = scoreToLevel(score, config?.thresholds);

    console.info(`[RiskWorker] Score: ${score} (${riskLevel}) for user=${userId}`);

    // 6. Upsert RiskScore (one per check-in)
    const riskScore = await RiskScore.findOneAndUpdate(
      { checkinId },
      {
        userId,
        checkinId,
        score,
        riskLevel,
        factors,
        modelVersion: '1.0.0',
        computedAt: new Date(),
      },
      { upsert: true, new: true }
    );

    // 7. Push result to user via Socket.io
    try {
      const { getIO } = require('../sockets/index');
      const io = getIO();
      if (io) {
        io.of('/notifications')
          .to(`user:${userId}`)
          .emit('risk:result', {
            riskScoreId: riskScore._id,
            score,
            riskLevel,
            computedAt: riskScore.computedAt,
          });
      }
    } catch (err) {
      console.warn('[RiskWorker] Socket.io push failed:', err.message);
    }

    // 8. If critical or high → auto-create escalation & notify counselors
    if (riskLevel === 'critical' || riskLevel === 'high') {
      try {
        const existing = await Escalation.findOne({
          userId,
          riskScoreId: riskScore._id,
        });
        if (!existing) {
          const escalation = await Escalation.create({
            userId,
            riskScoreId: riskScore._id,
            triggeredBy: 'system',
            status: 'pending',
            priority: riskLevel === 'critical' ? 'critical' : 'high',
            timeline: [{ status: 'pending', timestamp: new Date(), note: `Auto-created by risk engine (score=${score})` }],
          });

          // Push to counselor namespace so on-duty counselors see it instantly
          const { getIO } = require('../sockets/index');
          const io = getIO();
          if (io) {
            io.of('/counselor-chat').emit('escalation:new', {
              escalationId: escalation._id,
              userId,
              priority: escalation.priority,
              score,
              riskLevel,
            });
          }

          console.info(`[RiskWorker] Escalation created: ${escalation._id} (priority=${escalation.priority})`);
        }
      } catch (err) {
        console.error('[RiskWorker] Escalation creation failed:', err.message);
      }
    }
  },
  {
    connection: getRedisClient(),
    concurrency: 5,
  }
);

riskScoringWorker.on('completed', (job) =>
  console.info(`[RiskWorker] Job ${job.id} done`)
);
riskScoringWorker.on('failed', (job, err) =>
  console.error(`[RiskWorker] Job ${job?.id} failed:`, err.message)
);

module.exports = riskScoringWorker;
