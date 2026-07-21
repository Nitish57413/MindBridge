const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

/**
 * User schema — matches project-plan.md §4 exactly.
 *
 * ⚠️ Deviations (required by the 7 Auth APIs, not in the plan schema):
 *   - emailVerificationToken / emailVerificationExpires
 *   - passwordResetToken / passwordResetExpires
 *   - refreshTokenHash  (for session invalidation on logout)
 */
const userSchema = new mongoose.Schema(
  {
    // ── Core (plan schema) ────────────────────────────────────────────────
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['user', 'peer_supporter', 'counselor', 'admin'],
      default: 'user',
    },
    isVerified: { type: Boolean, default: false },
    isAnonymousHandle: { type: Boolean, default: false },
    anonymousAlias: { type: String, default: null },

    // Counselor-only sub-document (plan schema)
    counselorProfile: {
      licenseNumber: String,
      specialties: [String],
      bio: String,
      availability: [
        {
          day: { type: String, enum: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] },
          startTime: String, // "09:00"
          endTime: String,   // "17:00"
        },
      ],
    },

    // Peer supporter sub-document (plan schema)
    peerProfile: {
      trainingCompletedAt: Date,
      badges: [String],
    },

    status: {
      type: String,
      enum: ['active', 'suspended', 'banned'],
      default: 'active',
    },

    // ── Auth-only fields (deviation — required by auth APIs) ───────────────
    emailVerificationToken: { type: String, select: false },
    emailVerificationExpires: { type: Date, select: false },
    passwordResetToken: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
    refreshTokenHash: { type: String, select: false },
  },
  { timestamps: true }
);

// Indexes for hot queries (plan §12)
// Note: email index is already created by unique:true — no explicit index needed
userSchema.index({ role: 1 });
userSchema.index({ status: 1 });

// Instance method: compare plain password against stored hash
userSchema.methods.comparePassword = async function (plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash);
};

// Transform: never expose passwordHash in JSON responses
userSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.passwordHash;
    delete ret.emailVerificationToken;
    delete ret.emailVerificationExpires;
    delete ret.passwordResetToken;
    delete ret.passwordResetExpires;
    delete ret.refreshTokenHash;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);
