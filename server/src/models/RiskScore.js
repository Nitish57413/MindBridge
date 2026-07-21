const mongoose = require('mongoose');

/**
 * RiskScore schema — matches project-plan.md §4 exactly.
 *
 * ⚠️ Deviation: `thresholds` stored in a separate Settings singleton,
 *   not in this collection (see RiskConfig model).
 */
const riskScoreSchema = new mongoose.Schema(
  {
    userId:    { type: mongoose.Schema.Types.ObjectId, ref: 'User',    required: true },
    checkinId: { type: mongoose.Schema.Types.ObjectId, ref: 'Checkin', required: true },

    // ── Plan schema fields ─────────────────────────────────────────────────
    score:     { type: Number, required: true, min: 0, max: 100 },
    riskLevel: {
      type: String,
      required: true,
      enum: ['low', 'moderate', 'high', 'critical'],
    },
    factors: [
      {
        factor: { type: String, required: true },
        weight: { type: Number, required: true },
        value:  { type: Number, required: true }, // raw input that was weighted
      },
    ],
    modelVersion: { type: String, default: '1.0.0' },
    computedAt:   { type: Date, default: Date.now },
    reviewedByCounselorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewNote:   { type: String, default: null },
    reviewedAt:   { type: Date, default: null },
  },
  { timestamps: true }
);

// Hot query indexes (plan §12)
riskScoreSchema.index({ userId: 1, computedAt: -1 });
riskScoreSchema.index({ checkinId: 1 }, { unique: true });
riskScoreSchema.index({ riskLevel: 1, computedAt: -1 });

module.exports = mongoose.model('RiskScore', riskScoreSchema);
