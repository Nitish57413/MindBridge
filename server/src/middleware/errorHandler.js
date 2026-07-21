const { ZodError } = require('zod');
const { env } = require('../config/env');

/**
 * Global Express error handler — returns consistent JSON error shape.
 * Must be registered LAST, after all routes: app.use(errorHandler)
 */
function errorHandler(err, _req, res, _next) {
  // Zod validation errors
  if (err instanceof ZodError) {
    return res.status(422).json({
      success: false,
      error: 'Validation failed',
      details: err.flatten().fieldErrors,
    });
  }

  // Mongoose duplicate key
  if (err.code === 11000) {
    return res.status(409).json({
      success: false,
      error: 'Duplicate entry — a record with this value already exists',
    });
  }

  // Mongoose CastError (invalid ObjectId)
  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      error: 'Invalid ID format',
    });
  }

  const statusCode = err.statusCode ?? 500;
  const message =
    statusCode === 500 && env.NODE_ENV === 'production'
      ? 'An unexpected error occurred'
      : err.message;

  if (statusCode === 500) {
    console.error('❌  Unhandled error:', err);
  }

  return res.status(statusCode).json({
    success: false,
    error: message,
    ...(env.NODE_ENV !== 'production' && { stack: err.stack }),
  });
}

/**
 * Helper to create an Error with an HTTP statusCode attached.
 * Usage: throw createError('Not found', 404)
 */
function createError(message, statusCode = 500) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

module.exports = { errorHandler, createError };
