const { Router } = require('express');
const { requireAuth } = require('../middleware/auth');
const {
  listNotifications, markRead, markAllRead, deleteNotification,
} = require('../controllers/notificationController');

const router = Router();
router.use(requireAuth);

router.get('/',              listNotifications);
router.put('/read-all',      markAllRead);
router.put('/:id/read',      markRead);
router.delete('/:id',        deleteNotification);

module.exports = router;
