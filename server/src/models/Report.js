const mongoose = require('mongoose');

/**
 * Report schema — plan §4 "reports" collection (Moderation Module 8).
 */
const reportSchema = new mongoose.Schema(
  {
    reportedBy:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    contentType: { type: String, enum: ['message', 'checkin', 'room', 'user'], required: true },
    contentId:   { type: mongoose.Schema.Types.ObjectId, required: true },
    reason:      { type: String, required: true, maxlength: 500 },
    status:      { type: String, enum: ['pending', 'reviewed', 'dismissed', 'actioned'], default: 'pending' },
    reviewedBy:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewNote:  { type: String, default: null },
    reviewedAt:  { type: Date, default: null },
  },
  { timestamps: true }
);

reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ contentType: 1, contentId: 1 });

module.exports = mongoose.model('Report', reportSchema);
