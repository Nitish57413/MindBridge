const { Router } = require('express');
const { requireAuth } = require('../middleware/auth');
const {
  create,
  getMyCheckins,
  getMyStreak,
  getOne,
  update,
  remove,
} = require('../controllers/checkinController');

const router = Router();

// All checkin routes require authentication
router.use(requireAuth);

// ⚠️ Streak route MUST come before /:id to avoid "streak" being captured as a param
// 1. POST   /api/checkins          — create check-in
// 2. GET    /api/checkins/me       — own history (paginated)
// 3. GET    /api/checkins/streak/me — streak stats
// 4. GET    /api/checkins/:id      — single check-in
// 5. PUT    /api/checkins/:id      — edit (within 24h window)
// 6. DELETE /api/checkins/:id      — soft-delete

router.post('/',          create);
router.get('/me',         getMyCheckins);
router.get('/streak/me',  getMyStreak);
router.get('/:id',        getOne);
router.put('/:id',        update);
router.delete('/:id',     remove);

module.exports = router;
