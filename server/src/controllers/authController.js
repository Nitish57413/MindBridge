const bcrypt = require('bcryptjs');


const User = require('../models/User');
const {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  getRefreshCookieOptions,
} = require('../utils/jwt');
const { generateTokenPair, hashToken } = require('../utils/crypto');
const { sendVerificationEmail, sendPasswordResetEmail } = require('../utils/email');
const { createError } = require('../middleware/errorHandler');

const SALT_ROUNDS = 12;
const ALLOWED_REGISTER_ROLES = ['user', 'peer_supporter'];

// ── Helpers ───────────────────────────────────────────────────────────────

function attachRefreshCookie(res, token) {
  res.cookie('refreshToken', token, getRefreshCookieOptions());
}

function clearRefreshCookie(res) {
  res.clearCookie('refreshToken', { path: '/api/auth' });
}

function sanitizeUser(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    isVerified: user.isVerified,
    status: user.status,
    anonymousAlias: user.anonymousAlias,
    createdAt: user.createdAt,
  };
}

// ── 1. POST /api/auth/register ────────────────────────────────────────────
async function register(req, res, next) {
  try {
    const { name, email, password, role = 'user' } = req.body;

    // Validate required fields
    if (!name || !email || !password) {
      return next(createError('Name, email, and password are required', 400));
    }
    if (password.length < 8) {
      return next(createError('Password must be at least 8 characters', 400));
    }
    if (!ALLOWED_REGISTER_ROLES.includes(role)) {
      return next(createError('Invalid role — only user or peer_supporter allowed at registration', 400));
    }

    // Check email uniqueness
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return next(createError('you have already have an account.', 409));
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    // Generate email verification token
    const { rawToken: verifyToken, tokenHash: verifyTokenHash } = generateTokenPair();
    const verifyExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    // Create user
    const user = await User.create({
      name,
      email,
      passwordHash,
      role,
      emailVerificationToken: verifyTokenHash,
      emailVerificationExpires: verifyExpires,
    });

    // Send verification email (non-blocking — failures don't break registration)
    sendVerificationEmail(user.email, verifyToken).catch((err) =>
      console.error('Email send failed:', err)
    );

    // Generate tokens
    const accessToken = generateAccessToken(user._id, user.role);
    const refreshToken = generateRefreshToken(user._id);

    // Hash and store refresh token
    user.refreshTokenHash = hashToken(refreshToken);
    await user.save();

    attachRefreshCookie(res, refreshToken);

    return res.status(201).json({
      success: true,
      message: 'Account created — please check your email to verify your account.',
      accessToken,
      user: sanitizeUser(user),
    });
  } catch (err) {
    next(err);
  }
}

// ── 2. POST /api/auth/login ───────────────────────────────────────────────
async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return next(createError('Email and password are required', 400));
    }

    // Fetch user including passwordHash and refreshTokenHash
    const user = await User.findOne({ email: email.toLowerCase() }).select(
      '+passwordHash +refreshTokenHash'
    );

    if (!user) {
      return next(createError('Invalid email or password', 401));
    }
    if (user.status === 'suspended' || user.status === 'banned') {
      return next(createError(`Account ${user.status} — please contact support`, 403));
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return next(createError('Invalid email or password', 401));
    }

    const accessToken = generateAccessToken(user._id, user.role);
    const refreshToken = generateRefreshToken(user._id);

    user.refreshTokenHash = hashToken(refreshToken);
    await user.save();

    attachRefreshCookie(res, refreshToken);

    return res.status(200).json({
      success: true,
      accessToken,
      user: sanitizeUser(user),
    });
  } catch (err) {
    next(err);
  }
}

// ── 3. POST /api/auth/refresh ─────────────────────────────────────────────
async function refresh(req, res, next) {
  try {
    const token = req.cookies?.refreshToken;
    if (!token) {
      return next(createError('Refresh token missing', 401));
    }

    let payload;
    try {
      payload = verifyRefreshToken(token);
    } catch {
      return next(createError('Invalid or expired refresh token', 401));
    }

    const user = await User.findById(payload.sub).select('+refreshTokenHash');
    if (!user || user.refreshTokenHash !== hashToken(token)) {
      return next(createError('Refresh token revoked', 401));
    }

    const accessToken = generateAccessToken(user._id, user.role);
    return res.status(200).json({ success: true, accessToken });
  } catch (err) {
    next(err);
  }
}

// ── 4. POST /api/auth/logout ──────────────────────────────────────────────
async function logout(req, res, next) {
  try {
    const token = req.cookies?.refreshToken;
    if (token) {
      // Revoke stored token (best effort)
      try {
        const payload = verifyRefreshToken(token);
        await User.findByIdAndUpdate(payload.sub, { refreshTokenHash: null });
      } catch { /* token already invalid — ignore */ }
    }
    clearRefreshCookie(res);
    return res.status(200).json({ success: true, message: 'Logged out successfully' });
  } catch (err) {
    next(err);
  }
}

// ── 5. POST /api/auth/verify-email ────────────────────────────────────────
async function verifyEmail(req, res, next) {
  try {
    const { token } = req.body;
    if (!token) return next(createError('Verification token required', 400));

    const tokenHash = hashToken(token);
    const user = await User.findOne({
      emailVerificationToken: tokenHash,
      emailVerificationExpires: { $gt: new Date() },
    }).select('+emailVerificationToken +emailVerificationExpires');

    if (!user) {
      return next(createError('Invalid or expired verification link', 400));
    }

    user.isVerified = true;
    user.emailVerificationToken = undefined;
    user.emailVerificationExpires = undefined;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Email verified successfully. You can now log in.',
    });
  } catch (err) {
    next(err);
  }
}

// ── 6. POST /api/auth/forgot-password ────────────────────────────────────
async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body;
    if (!email) return next(createError('Email is required', 400));

    // Always return 200 to prevent email enumeration
    const user = await User.findOne({ email: email.toLowerCase() });
    if (user) {
      const { rawToken, tokenHash } = generateTokenPair();
      user.passwordResetToken = tokenHash;
      user.passwordResetExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
      await user.save();
      sendPasswordResetEmail(user.email, rawToken).catch(console.error);
    }

    return res.status(200).json({
      success: true,
      message: 'If an account with that email exists, a reset link has been sent.',
    });
  } catch (err) {
    next(err);
  }
}

// ── 7. POST /api/auth/reset-password ─────────────────────────────────────
async function resetPassword(req, res, next) {
  try {
    const { token, password } = req.body;
    if (!token || !password) {
      return next(createError('Token and new password are required', 400));
    }
    if (password.length < 8) {
      return next(createError('Password must be at least 8 characters', 400));
    }

    const tokenHash = hashToken(token);
    const user = await User.findOne({
      passwordResetToken: tokenHash,
      passwordResetExpires: { $gt: new Date() },
    }).select('+passwordResetToken +passwordResetExpires');

    if (!user) {
      return next(createError('Invalid or expired reset link', 400));
    }

    user.passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    user.refreshTokenHash = null; // invalidate all sessions
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Password reset successfully. Please log in with your new password.',
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { register, login, refresh, logout, verifyEmail, forgotPassword, resetPassword };
