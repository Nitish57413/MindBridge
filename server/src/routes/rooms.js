const { Router } = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const {
  listRooms, createRoom, getRoom, joinRoom,
  leaveRoom, getMessages, closeRoom,
} = require('../controllers/roomController');

const router = Router();
router.use(requireAuth);

// 1. GET  /api/rooms              — list open peer rooms
// 2. POST /api/rooms              — peer_supporter or counselor creates a room
// 3. GET  /api/rooms/:id          — room detail
// 4. POST /api/rooms/:id/join     — any authenticated user joins
// 5. POST /api/rooms/:id/leave    — leave room
// 6. GET  /api/rooms/:id/messages — message history (paginated)
// 7. PUT  /api/rooms/:id/close    — host or admin closes room

router.get('/',                   listRooms);
router.post('/',                  requireRole('peer_supporter', 'counselor', 'admin'), createRoom);
router.get('/:id',                getRoom);
router.post('/:id/join',          joinRoom);
router.post('/:id/leave',         leaveRoom);
router.get('/:id/messages',       getMessages);
router.put('/:id/close',          closeRoom);

module.exports = router;
