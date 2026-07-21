const mongoose = require('mongoose');

/**
 * GroupSession schema — plan §4 "group_sessions" collection (Module 11).
 */
const groupSessionSchema = new mongoose.Schema(
  {
    title:        { type: String, required: true, trim: true, maxlength: 150 },
    description:  { type: String, default: '' },
    counselorId:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    scheduledAt:  { type: Date, required: true },
    duration:     { type: Number, default: 60 },            // minutes
    maxCapacity:  { type: Number, default: 10, min: 2, max: 30 },
    topic:        { type: String, default: '' },
    status:       { type: String, enum: ['open', 'full', 'completed', 'cancelled'], default: 'open' },

    participants: [
      {
        userId:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        joinedAt: { type: Date, default: Date.now },
        _id: false,
      },
    ],
  },
  { timestamps: true }
);

groupSessionSchema.index({ scheduledAt: 1, status: 1 });
groupSessionSchema.index({ counselorId: 1 });
groupSessionSchema.virtual('participantCount').get(function () {
  return this.participants.length;
});

module.exports = mongoose.model('GroupSession', groupSessionSchema);
