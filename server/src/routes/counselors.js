const { Router } = require('express');
const { requireAuth } = require('../middleware/auth');
const {
  listCounselors, getCounselor, getAvailability, matchCounselor,
} = require('../controllers/counselorController');

const router = Router();
router.use(requireAuth);

// NOTE: /match must come before /:id to prevent routing collision
router.get('/',                 listCounselors);
router.post('/match',           matchCounselor);
router.get('/:id',              getCounselor);
router.get('/:id/availability', getAvailability);

module.exports = router;
