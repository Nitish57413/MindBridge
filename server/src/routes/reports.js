const { Router } = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const { submitReport, listReports, reviewReport } = require('../controllers/reportController');

const router = Router();
router.use(requireAuth);

// Any authenticated user can submit a report
router.post('/',              submitReport);

// Admin manages the moderation queue
router.get('/',               requireRole('admin', 'counselor'), listReports);
router.put('/:id/review',     requireRole('admin', 'counselor'), reviewReport);

module.exports = router;
