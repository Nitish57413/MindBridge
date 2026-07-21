const mongoose = require('mongoose');

/**
 * Escalation schema — plan §4 "escalations" collection exactly.
 */
const escalationSchema = new mongoose.Schema(
  {
    userId:              { type: mongoose.Schema.Types.ObjectId, ref: 'User',      required: true },
    riskScoreId:         { type: mongoose.Schema.Types.ObjectId, ref: 'RiskScore', required: true },
    triggeredBy:         { type: String, enum: ['system', 'self_report', 'peer_flag'], required: true },
    assignedCounselorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    status:              { type: String, enum: ['pending', 'active', 'resolved'], default: 'pending' },
    priority:            { type: String, enum: ['low', 'moderate', 'high', 'critical'], default: 'high' },
    timeline: [
      {
        status:    { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
        note:      { type: String, default: null },
      },
    ],
  },
  { timestamps: true }
);

// Hot query indexes (plan §12)
escalationSchema.index({ status: 1, priority: -1, createdAt: -1 });
escalationSchema.index({ userId: 1 });
escalationSchema.index({ assignedCounselorId: 1, status: 1 });

module.exports = mongoose.model('Escalation', escalationSchema);
