const mongoose = require('mongoose');

/**
 * Checkin schema — matches project-plan.md §4 exactly.
 *
 * ⚠️ Deviations (required by soft-delete API and 24h edit window):
 *   - isDeleted / deletedAt  (soft-delete for DELETE endpoint)
 *   - editWindowExpires      (enforces 24h edit window for PUT endpoint)
 */
const checkinSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    // ── Plan schema fields ─────────────────────────────────────────────────
    moodScore:   { type: Number, required: true, min: 1, max: 10 },
    tags:        { type: [String], default: [] },
    journalText: { type: String, default: null }, // stored ENCRYPTED at rest
    sleepHours:  { type: Number, min: 0, max: 24, default: null },
    energyLevel: { type: Number, min: 1, max: 10, default: null },

    // ── Deviations ─────────────────────────────────────────────────────────
    isDeleted:         { type: Boolean, default: false },
    deletedAt:         { type: Date, default: null },
    editWindowExpires: { type: Date }, // set to createdAt + 24h
  },
  { timestamps: true }
);

// Indexes for hot queries (plan §12)
checkinSchema.index({ userId: 1, createdAt: -1 });
checkinSchema.index({ userId: 1, isDeleted: 1 });

module.exports = mongoose.model('Checkin', checkinSchema);
