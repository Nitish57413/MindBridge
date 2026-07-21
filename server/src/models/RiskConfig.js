const mongoose = require('mongoose');

/**
 * RiskConfig — admin-tunable risk thresholds.
 * Singleton collection (always exactly one document with key='default').
 *
 * ⚠️ Deviation: not in plan schema, but required by API #10 (PUT /api/risk/config/thresholds).
 */
const riskConfigSchema = new mongoose.Schema({
  key: { type: String, default: 'default', unique: true },

  // Thresholds (plan §7 — admin configurable)
  thresholds: {
    moderate: { type: Number, default: 40 },
    high:     { type: Number, default: 70 },
    critical: { type: Number, default: 90 },
  },

  // Scoring weights (admin-tunable)
  weights: {
    moodDecline:   { type: Number, default: 35 }, // % contribution
    missedCheckins:{ type: Number, default: 20 },
    keywordFlags:  { type: Number, default: 25 },
    energyLevel:   { type: Number, default: 10 },
    sleepQuality:  { type: Number, default: 10 },
  },

  updatedByAdminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true });

module.exports = mongoose.model('RiskConfig', riskConfigSchema);
