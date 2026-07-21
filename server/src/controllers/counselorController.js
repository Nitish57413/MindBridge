const User        = require('../models/User');
const Appointment = require('../models/Appointment');
const { createError } = require('../middleware/errorHandler');

// Helper — strip sensitive counselor data before sending
function sanitizeCounselor(u) {
  const obj = u.toObject ? u.toObject() : u;
  return {
    _id:              obj._id,
    name:             obj.name,
    role:             obj.role,
    counselorProfile: obj.counselorProfile || {},
    // Don't expose email, passwordHash, etc.
  };
}

// ── 1. GET /api/counselors ────────────────────────────────────────────────
// List counselors with optional specialty filter
async function listCounselors(req, res, next) {
  try {
    const { specialty, page = 1, limit = 20 } = req.query;
    const filter = { role: 'counselor', status: 'active' };
    if (specialty) {
      filter['counselorProfile.specialties'] = { $in: [specialty] };
    }

    const skip = (Math.max(1, Number(page)) - 1) * Math.min(50, Number(limit));
    const [counselors, total] = await Promise.all([
      User.find(filter).skip(skip).limit(Number(limit)).lean(),
      User.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      counselors: counselors.map(c => sanitizeCounselor({ ...c, toObject: () => c })),
      pagination: { page: Number(page), limit: Number(limit), total, pages: Math.ceil(total / Number(limit)) },
    });
  } catch (err) { next(err); }
}

// ── 2. GET /api/counselors/:id ────────────────────────────────────────────
async function getCounselor(req, res, next) {
  try {
    const counselor = await User.findOne({ _id: req.params.id, role: 'counselor', status: 'active' }).lean();
    if (!counselor) return next(createError('Counselor not found', 404));
    return res.json({ success: true, counselor: sanitizeCounselor({ ...counselor, toObject: () => counselor }) });
  } catch (err) { next(err); }
}

// ── 3. GET /api/counselors/:id/availability ────────────────────────────────
// Returns available time slots sourced from availableSlots[] on the counselor document
async function getAvailability(req, res, next) {
  try {
    const counselor = await User.findOne({ _id: req.params.id, role: 'counselor' }).lean();
    if (!counselor) return next(createError('Counselor not found', 404));

    // Fetch booked slots for next 7 days
    const from = new Date();
    const to   = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const booked = await Appointment.find({
      counselorId: req.params.id,
      scheduledAt: { $gte: from, $lte: to },
      status: 'booked',
    }).lean();

    const bookedTimes = new Set(booked.map(a => new Date(a.scheduledAt).toISOString()));

    // Support both seed schema (availableSlots: [{scheduledAt, isBooked}])
    // and plan schema (availability: [{day, slots:["09:00",...]}])
    const rawSlots = counselor.counselorProfile?.availableSlots || [];
    let slots;

    if (rawSlots.length > 0 && rawSlots[0].scheduledAt) {
      // Seed-style: explicit datetime slots
      slots = rawSlots
        .filter(s => new Date(s.scheduledAt) >= from && new Date(s.scheduledAt) <= to)
        .map(s => ({
          scheduledAt: new Date(s.scheduledAt).toISOString(),
          available:   !s.isBooked && !bookedTimes.has(new Date(s.scheduledAt).toISOString()),
        }));
    } else {
      // Plan-style: day/time availability
      const availability = counselor.counselorProfile?.availability || [];
      slots = [];
      for (let d = 0; d < 7; d++) {
        const date = new Date(from);
        date.setDate(date.getDate() + d);
        const dayName = date.toLocaleDateString('en-US', { weekday: 'long' });
        const dayAvail = availability.find(a => a.day === dayName);
        if (!dayAvail) continue;
        for (const time of (dayAvail.slots || [])) {
          const [h, m] = time.split(':').map(Number);
          const slotDate = new Date(date);
          slotDate.setHours(h, m, 0, 0);
          if (slotDate <= from) continue;
          const iso = slotDate.toISOString();
          slots.push({ scheduledAt: iso, available: !bookedTimes.has(iso) });
        }
      }
    }

    return res.json({ success: true, counselorId: req.params.id, slots });
  } catch (err) { next(err); }
}

// ── 3. POST /api/counselors/match ──────────────────────────────────────────
// Auto-match: specialty match → lowest appointment load → next available
async function matchCounselor(req, res, next) {
  try {
    const { specialties = [] } = req.body;

    // Find counselors matching requested specialties (or all if none specified)
    const filter = { role: 'counselor', status: 'active' };
    if (specialties.length > 0) {
      filter['counselorProfile.specialties'] = { $in: specialties };
    }
    const candidates = await User.find(filter).lean();
    if (candidates.length === 0) return next(createError('No counselors available for the requested specialty', 404));

    // Load count (lower = less busy)
    const loadCounts = await Promise.all(
      candidates.map(async (c) => {
        const count = await Appointment.countDocuments({ counselorId: c._id, status: 'booked' });
        return { counselor: c, load: count };
      })
    );

    // Sort: specialty exact match first, then lowest load
    loadCounts.sort((a, b) => a.load - b.load);
    const best = loadCounts[0].counselor;

    return res.json({ success: true, counselor: sanitizeCounselor({ ...best, toObject: () => best }) });
  } catch (err) { next(err); }
}

// ── 4. POST /api/appointments ─────────────────────────────────────────────
async function bookAppointment(req, res, next) {
  try {
    const { counselorId, scheduledAt, type = '1on1', duration = 50 } = req.body;
    if (!counselorId || !scheduledAt) return next(createError('counselorId and scheduledAt are required', 400));

    const slotDate = new Date(scheduledAt);
    if (isNaN(slotDate) || slotDate <= new Date()) return next(createError('scheduledAt must be a future date', 400));

    // Check counselor exists
    const counselor = await User.findOne({ _id: counselorId, role: 'counselor' }).lean();
    if (!counselor) return next(createError('Counselor not found', 404));

    // Check for conflict (within 60-min window of scheduled slot)
    const windowStart = new Date(slotDate.getTime() - 60 * 60 * 1000);
    const windowEnd   = new Date(slotDate.getTime() + 60 * 60 * 1000);
    const conflict = await Appointment.findOne({
      counselorId,
      scheduledAt: { $gte: windowStart, $lte: windowEnd },
      status: 'booked',
    });
    if (conflict) return next(createError('That time slot is already booked', 409));

    const appt = await Appointment.create({
      userId: req.user._id,
      counselorId,
      scheduledAt: slotDate,
      type,
      duration,
    });

    return res.status(201).json({ success: true, appointment: appt });
  } catch (err) { next(err); }
}

// ── 5. PUT /api/appointments/:id ──────────────────────────────────────────
async function rescheduleAppointment(req, res, next) {
  try {
    const appt = await Appointment.findOne({ _id: req.params.id, userId: req.user._id });
    if (!appt) return next(createError('Appointment not found', 404));
    if (appt.status !== 'booked') return next(createError('Only booked appointments can be rescheduled', 400));

    const { scheduledAt } = req.body;
    if (!scheduledAt) return next(createError('scheduledAt is required', 400));

    const slotDate = new Date(scheduledAt);
    if (isNaN(slotDate) || slotDate <= new Date()) return next(createError('scheduledAt must be a future date', 400));

    appt.scheduledAt = slotDate;
    await appt.save();

    return res.json({ success: true, appointment: appt });
  } catch (err) { next(err); }
}

// ── 6. DELETE /api/appointments/:id ───────────────────────────────────────
async function cancelAppointment(req, res, next) {
  try {
    const appt = await Appointment.findOne({ _id: req.params.id, userId: req.user._id });
    if (!appt) return next(createError('Appointment not found', 404));
    if (appt.status === 'cancelled') return next(createError('Already cancelled', 400));

    appt.status = 'cancelled';
    appt.cancelReason = req.body.reason || null;
    await appt.save();

    return res.json({ success: true, message: 'Appointment cancelled' });
  } catch (err) { next(err); }
}

// GET /api/appointments/me — role-aware: users see their own, counselors see their assigned sessions
async function listMyAppointments(req, res, next) {
  try {
    const { status, limit = 50, page = 1 } = req.query;
    const skip = (Math.max(1, Number(page)) - 1) * Math.min(100, Number(limit));

    // Build filter based on role
    const isCounselor = req.user.role === 'counselor' || req.user.role === 'admin';
    const filter = isCounselor
      ? { counselorId: req.user._id }
      : { userId: req.user._id };

    if (status) filter.status = status;

    const appts = await Appointment.find(filter)
      .sort({ scheduledAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .populate('counselorId', 'name counselorProfile')
      .populate('userId',      'name email')
      .lean();

    const total = await Appointment.countDocuments(filter);

    return res.json({
      success: true,
      appointments: appts,
      pagination: { page: Number(page), limit: Number(limit), total },
    });
  } catch (err) { next(err); }
}


module.exports = {
  listCounselors, getCounselor, getAvailability, matchCounselor,
  bookAppointment, rescheduleAppointment, cancelAppointment,
  listMyAppointments,
};
