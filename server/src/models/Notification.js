const mongoose = require('mongoose');

/**
 * Notification schema — plan §4 "notifications" collection (Module 10).
 */
const notificationSchema = new mongoose.Schema(
  {
    userId:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type:    {
      type: String,
      enum: [
        'risk_alert', 'escalation_acknowledged', 'escalation_resolved',
        'appointment_reminder', 'appointment_confirmed', 'appointment_cancelled',
        'message_flagged', 'room_closed', 'system',
      ],
      required: true,
    },
    title:   { type: String, required: true },
    body:    { type: String, required: true },
    data:    { type: mongoose.Schema.Types.Mixed, default: null }, // extra context (e.g. roomId)
    isRead:  { type: Boolean, default: false },
    readAt:  { type: Date, default: null },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
