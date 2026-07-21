const mongoose = require('mongoose');

/**
 * Message schema — plan §4 "messages" collection exactly.
 *
 * ⚠️ CRITICAL PRIVACY RULE (plan §8 + §11.constraints):
 *   senderId is stored SERVER-SIDE ONLY for moderation.
 *   It MUST NEVER be included in Socket.io payloads to peer clients.
 *   Only senderAlias is safe to emit to room members.
 */
const messageSchema = new mongoose.Schema(
  {
    roomId:      { type: mongoose.Schema.Types.ObjectId, ref: 'ChatRoom', required: true },
    senderId:    { type: mongoose.Schema.Types.ObjectId, ref: 'User',     required: true }, // server-only
    senderAlias: { type: String, required: true },   // safe for peers
    content:     { type: String, required: true, maxlength: 1000 },
    flagged:     { type: Boolean, default: false },
    flagReason:  { type: String, default: null },
    flaggedBy:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }, // moderator
    isDeleted:   { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Hot query indexes
messageSchema.index({ roomId: 1, createdAt: -1 });
messageSchema.index({ flagged: 1, createdAt: -1 });

module.exports = mongoose.model('Message', messageSchema);
