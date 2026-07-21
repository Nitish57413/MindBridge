const { Router } = require('express');

const router = Router();

/**
 * GET /api/health
 * Public — no auth required.
 */
router.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    status: 'ok',
    service: 'mindbridge-api',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV ?? 'unknown',
  });
});

module.exports = router;
