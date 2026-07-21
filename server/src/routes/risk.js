const { Router } = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const {
  compute,
  getMyLatest,
  getUserHistory,
  updateThresholds,
  reviewScore,
} = require('../controllers/riskController');

const router = Router();

// All routes require auth
router.use(requireAuth);

// 1. POST /api/risk/compute          — internal (worker) trigger; also usable by counselor/admin
// 2. GET  /api/risk/me/latest        — own latest score
// 3. GET  /api/risk/user/:userId/history — counselor or admin only
// 4. PUT  /api/risk/config/thresholds    — admin only
// 5. POST /api/risk/:id/review           — counselor marks reviewed

// ⚠️ Specific routes BEFORE :id to prevent collisions
router.get('/me/latest',                          getMyLatest);
router.get('/user/:userId/history',               requireRole('counselor', 'admin'), getUserHistory);
router.put('/config/thresholds',                  requireRole('admin'),              updateThresholds);
router.post('/compute',                           requireRole('counselor', 'admin'), compute);
router.post('/:id/review',                        requireRole('counselor'),          reviewScore);

module.exports = router;
