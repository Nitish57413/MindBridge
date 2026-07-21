const { verifyAccessToken } = require('../utils/jwt');
const { createError } = require('./errorHandler');
const User = require('../models/User');

/**
 * requireAuth — verifies the JWT access token from the Authorization header.
 * Attaches req.user = { _id, role } on success.
 * Usage: router.get('/protected', requireAuth, handler)
 */
async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      return next(createError('No access token provided', 401));
    }

    const token = header.split(' ')[1];
    const payload = verifyAccessToken(token);

    // Attach minimal user info to request
    req.user = { _id: payload.sub, role: payload.role };
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(createError('Access token expired', 401));
    }
    return next(createError('Invalid access token', 401));
  }
}

/**
 * requireRole(...roles) — checks req.user.role is in the allowed list.
 * Must come AFTER requireAuth.
 * Usage: router.delete('/admin-only', requireAuth, requireRole('admin'), handler)
 */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(createError('Authentication required', 401));
    }
    if (!roles.includes(req.user.role)) {
      return next(
        createError(
          `Access denied — requires role: ${roles.join(' or ')}`,
          403
        )
      );
    }
    next();
  };
}

/**
 * requireOwnerOrRole — allows access if user owns the resource OR has a privileged role.
 * targetUserIdFn(req) should return the resource owner's userId string.
 * Usage: requireOwnerOrRole((req) => req.params.userId, 'admin', 'counselor')
 */
function requireOwnerOrRole(targetUserIdFn, ...roles) {
  return (req, res, next) => {
    if (!req.user) return next(createError('Authentication required', 401));

    const targetId = targetUserIdFn(req);
    const isOwner = String(req.user._id) === String(targetId);
    const hasRole = roles.includes(req.user.role);

    if (!isOwner && !hasRole) {
      return next(createError('Access denied', 403));
    }
    next();
  };
}

module.exports = { requireAuth, requireRole, requireOwnerOrRole };
