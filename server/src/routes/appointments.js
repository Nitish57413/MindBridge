const { Router } = require('express');
const { requireAuth } = require('../middleware/auth');
const {
  bookAppointment, rescheduleAppointment,
  cancelAppointment, listMyAppointments,
} = require('../controllers/counselorController');

const router = Router();
router.use(requireAuth);

// 4. GET    /api/appointments/me  — list own appointments
// 5. POST   /api/appointments     — book appointment
// 6. PUT    /api/appointments/:id — reschedule
// 7. DELETE /api/appointments/:id — cancel
//    NOTE: /me must come before /:id
router.get('/me',    listMyAppointments);
router.post('/',     bookAppointment);
router.put('/:id',   rescheduleAppointment);
router.delete('/:id',cancelAppointment);

module.exports = router;
