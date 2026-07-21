const User       = require('../models/User');
const Checkin    = require('../models/Checkin');
const Escalation = require('../models/Escalation');
const Appointment= require('../models/Appointment');
const ChatRoom   = require('../models/ChatRoom');
const { createError } = require('../middleware/errorHandler');

/**
 * GET /api/admin/analytics — comprehensive platform stats (admin only).
 * Returns aggregated metrics for the admin dashboard.
 */
async function getAnalytics(req, res, next) {
  try {
    const { from, to } = req.query;
    const dateFilter = {};
    if (from) dateFilter.$gte = new Date(from);
    if (to)   dateFilter.$lte = new Date(to);
    const timeFilter = Object.keys(dateFilter).length ? { createdAt: dateFilter } : {};

    // Run all aggregations in parallel
    const [
      totalUsers,
      usersByRole,
      totalCheckins,
      checkinsThisWeek,
      openEscalations,
      escalationsByLevel,
      totalAppointments,
      completedAppointments,
      activeRooms,
      avgMoodResult,
    ] = await Promise.all([
      // Total users
      User.countDocuments({}),

      // Users by role
      User.aggregate([
        { $group: { _id: '$role', count: { $sum: 1 } } },
      ]),

      // Total check-ins
      Checkin.countDocuments({ isDeleted: false, ...timeFilter }),

      // Check-ins in last 7 days
      Checkin.countDocuments({
        isDeleted: false,
        createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
      }),

      // Open escalations
      Escalation.countDocuments({ status: 'open' }),

      // Escalations by risk level
      Escalation.aggregate([
        { $group: { _id: '$riskLevel', count: { $sum: 1 } } },
      ]),

      // Total appointments
      Appointment.countDocuments({}),

      // Completed appointments
      Appointment.countDocuments({ status: 'completed' }),

      // Active peer rooms
      ChatRoom.countDocuments({ status: 'active', type: 'peer' }),

      // Average mood score (last 30 days)
      Checkin.aggregate([
        {
          $match: {
            isDeleted: false,
            createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
          },
        },
        { $group: { _id: null, avgMood: { $avg: '$moodScore' } } },
      ]),
    ]);

    // Mood trend: daily average for last 14 days
    const moodTrend = await Checkin.aggregate([
      {
        $match: {
          isDeleted: false,
          createdAt: { $gte: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000) },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          avgMood: { $avg: '$moodScore' },
          count:   { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    return res.json({
      success: true,
      analytics: {
        users: {
          total: totalUsers,
          byRole: usersByRole.reduce((acc, r) => ({ ...acc, [r._id]: r.count }), {}),
        },
        checkins: {
          total: totalCheckins,
          thisWeek: checkinsThisWeek,
          avgMood: avgMoodResult[0]?.avgMood?.toFixed(2) || null,
          moodTrend,
        },
        escalations: {
          open: openEscalations,
          byLevel: escalationsByLevel.reduce((acc, r) => ({ ...acc, [r._id]: r.count }), {}),
        },
        appointments: {
          total: totalAppointments,
          completed: completedAppointments,
          completionRate: totalAppointments > 0
            ? ((completedAppointments / totalAppointments) * 100).toFixed(1)
            : '0',
        },
        rooms: { active: activeRooms },
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (err) { next(err); }
}

/**
 * GET /api/admin/users — paginated user list with suspension controls.
 */
async function listUsers(req, res, next) {
  try {
    const { role, status, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (role)   filter.role = role;
    if (status) filter.status = status;

    const skip = (Math.max(1, Number(page)) - 1) * Math.min(50, Number(limit));
    const [users, total] = await Promise.all([
      User.find(filter)
        .select('-passwordHash -refreshToken -verifyToken -resetToken')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      User.countDocuments(filter),
    ]);

    return res.json({ success: true, users, pagination: { page: Number(page), limit: Number(limit), total } });
  } catch (err) { next(err); }
}

/**
 * PUT /api/admin/users/:id/status — suspend / activate a user.
 */
async function setUserStatus(req, res, next) {
  try {
    const { status } = req.body;
    if (!['active', 'suspended', 'deactivated'].includes(status)) {
      return next(createError('status must be one of: active, suspended, deactivated', 400));
    }
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, select: '-passwordHash -refreshToken' }
    ).lean();
    if (!user) return next(createError('User not found', 404));
    return res.json({ success: true, user });
  } catch (err) { next(err); }
}

module.exports = { getAnalytics, listUsers, setUserStatus };
