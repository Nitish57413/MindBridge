const mongoose = require('mongoose');

/**
 * ChatRoom schema — plan §4 "chatrooms" collection exactly.
 */
const chatRoomSchema = new mongoose.Schema(
  {
    type:     { type: String, enum: ['peer', 'counselor', 'group_therapy'], required: true },
    name:     { type: String, required: true, trim: true, maxlength: 80 },
    topic:    { type: String, trim: true, maxlength: 200, default: '' },
    isAnonymous: { type: Boolean, default: true },
    hostId:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    participants: [
      {
        userId:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        alias:    { type: String, required: true },  // what peers see
        joinedAt: { type: Date, default: Date.now },
        _id: false,
      },
    ],

    maxCapacity: { type: Number, default: 20, min: 2, max: 50 },
    status:      { type: String, enum: ['active', 'closed'], default: 'active' },
  },
  { timestamps: true }
);

// Hot query indexes
chatRoomSchema.index({ status: 1, type: 1, createdAt: -1 });
chatRoomSchema.index({ hostId: 1 });
chatRoomSchema.index({ 'participants.userId': 1 });

module.exports = mongoose.model('ChatRoom', chatRoomSchema);
