const mongoose = require('mongoose');

/**
 * Appointment schema — plan §4 "appointments" collection exactly.
 */
const appointmentSchema = new mongoose.Schema(
  {
    userId:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    counselorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type:        { type: String, enum: ['1on1', 'group'], default: '1on1' },
    sessionId:   { type: String, default: null },           // external video session ID (future)
    scheduledAt: { type: Date, required: true },
    duration:    { type: Number, default: 50 },             // minutes
    status:      { type: String, enum: ['booked', 'completed', 'cancelled', 'no_show'], default: 'booked' },
    notes:       { type: String, default: null },           // counselor-only notes
    cancelReason:{ type: String, default: null },
  },
  { timestamps: true }
);

appointmentSchema.index({ userId: 1, scheduledAt: -1 });
appointmentSchema.index({ counselorId: 1, scheduledAt: 1, status: 1 });
appointmentSchema.index({ scheduledAt: 1 });

module.exports = mongoose.model('Appointment', appointmentSchema);
