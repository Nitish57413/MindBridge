const { Router } = require('express');
const rateLimit = require('express-rate-limit');
const {
  register,
  login,
  refresh,
  logout,
  verifyEmail,
  forgotPassword,
  resetPassword,
} = require('../controllers/authController');
const cookieParser = require('cookie-parser');

const router = Router();

// Stricter rate limit for auth endpoints — 10 requests / 15 min
// Disabled in test environment to prevent 429s from polluting test results
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test' ? 10000 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many attempts — please try again in 15 minutes.' },
  skipSuccessfulRequests: false,
});

// All auth routes get the strict limiter
router.use(authLimiter);

// 1. POST /api/auth/register
router.post('/register', register);

// 2. POST /api/auth/login
router.post('/login', login);

// 3. POST /api/auth/refresh  (reads httpOnly cookie)
router.post('/refresh', refresh);

// 4. POST /api/auth/logout
router.post('/logout', logout);

// 5. POST /api/auth/verify-email
router.post('/verify-email', verifyEmail);

// 6. POST /api/auth/forgot-password
router.post('/forgot-password', forgotPassword);

// 7. POST /api/auth/reset-password
router.post('/reset-password', resetPassword);

module.exports = router;
