const { Router } = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const {
  listEscalations, getEscalation,
  acknowledgeEscalation, resolveEscalation,
  myEscalations,
} = require('../controllers/escalationController');

const router = Router();
router.use(requireAuth);

// User: view own escalations
router.get('/me',              myEscalations);

// Counselor + Admin: list & manage
router.get('/',                requireRole('counselor', 'admin'), listEscalations);
router.get('/:id',             requireRole('counselor', 'admin'), getEscalation);
router.put('/:id/acknowledge', requireRole('counselor', 'admin'), acknowledgeEscalation);
router.put('/:id/resolve',     requireRole('counselor', 'admin'), resolveEscalation);

module.exports = router;
