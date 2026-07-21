const { Router } = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { getAnalytics, listUsers, setUserStatus } = require('../controllers/adminController');

const router = Router();
router.use(requireAuth, requireRole('admin'));

router.get('/analytics',         getAnalytics);
router.get('/users',             listUsers);
router.put('/users/:id/status',  setUserStatus);

module.exports = router;
