const { Router } = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const {
  listSessions, createSession, bookSession,
  cancelBooking, cancelSession,
} = require('../controllers/groupSessionController');

const router = Router();
router.use(requireAuth);

router.get('/',                         listSessions);
router.post('/',                        requireRole('counselor', 'admin'), createSession);
router.post('/:id/book',                bookSession);
router.delete('/:id/cancel-booking',    cancelBooking);
router.put('/:id/cancel',               requireRole('counselor', 'admin'), cancelSession);

module.exports = router;
