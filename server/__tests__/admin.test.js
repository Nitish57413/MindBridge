const request = require('supertest');

process.env.NODE_ENV  = 'test';
process.env.PORT      = '5010';
process.env.MONGO_URI = 'mongodb://localhost:27017/test';
process.env.REDIS_URL = 'redis://localhost:6379';
process.env.JWT_ACCESS_SECRET  = 'test_access_secret_minimum_32_chars_long!';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_minimum_32_chars_long!';
process.env.ENCRYPTION_KEY  = 'a'.repeat(64);
process.env.CLIENT_ORIGIN   = 'http://localhost:5173';

jest.mock('../src/config/db',    () => ({ connectDB: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../src/config/redis', () => ({
  connectRedis: jest.fn().mockResolvedValue(undefined),
  getRedisPublisher:  jest.fn().mockReturnValue({ on: jest.fn() }),
  getRedisSubscriber: jest.fn().mockReturnValue({ on: jest.fn() }),
  getRedisClient:     jest.fn().mockReturnValue({ on: jest.fn() }),
}));
jest.mock('../src/sockets/index', () => ({
  initSocketIO: jest.fn(),
  getIO: jest.fn().mockReturnValue(null),
}));
jest.mock('bullmq', () => ({
  Queue:  jest.fn().mockImplementation(() => ({ add: jest.fn().mockResolvedValue({ id: 'j1' }) })),
  Worker: jest.fn().mockImplementation(() => ({ on: jest.fn() })),
}));
jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, _res, next) => {
    req.user = { _id: req.headers['x-user-id'] || 'admin1', role: req.headers['x-user-role'] || 'admin' };
    next();
  },
  requireRole: (...roles) => (req, res, next) => {
    if (!roles.includes(req.user.role)) return res.status(403).json({ success: false, error: 'Forbidden' });
    next();
  },
  requireOwnerOrRole: () => (_req, _res, next) => next(),
}));

const analyticsPayload = {
  users:         { total: 50, byRole: { user: 40, counselor: 8, admin: 2 } },
  checkins:      { total: 200, thisWeek: 35, avgMood: '7.20', moodTrend: [] },
  escalations:   { open: 3, byLevel: { high: 2, critical: 1 } },
  appointments:  { total: 100, completed: 85, completionRate: '85.0' },
  rooms:         { active: 6 },
  generatedAt:   new Date().toISOString(),
};

// Mock all models used by adminController
jest.mock('../src/models/User', () => ({
  find: jest.fn(),
  findByIdAndUpdate: jest.fn(),
  countDocuments: jest.fn(),
  aggregate: jest.fn(),
  select: jest.fn(),
}));
jest.mock('../src/models/Checkin', () => ({
  countDocuments: jest.fn(),
  aggregate: jest.fn(),
}));
jest.mock('../src/models/Escalation', () => ({
  countDocuments: jest.fn(),
  aggregate: jest.fn(),
}));
jest.mock('../src/models/Appointment', () => ({
  countDocuments: jest.fn(),
}));
jest.mock('../src/models/ChatRoom', () => ({
  countDocuments: jest.fn(),
}));

const User        = require('../src/models/User');
const Checkin     = require('../src/models/Checkin');
const Escalation  = require('../src/models/Escalation');
const Appointment = require('../src/models/Appointment');
const ChatRoom    = require('../src/models/ChatRoom');
const { app }     = require('../src/server');

function setupAnalyticsMocks() {
  User.countDocuments.mockResolvedValue(50);
  User.aggregate.mockResolvedValue([{ _id: 'user', count: 40 }]);
  Checkin.countDocuments.mockResolvedValue(200);
  Checkin.aggregate.mockResolvedValue([{ _id: null, avgMood: 7.2 }]);
  Escalation.countDocuments.mockResolvedValue(3);
  Escalation.aggregate.mockResolvedValue([{ _id: 'high', count: 2 }]);
  Appointment.countDocuments.mockResolvedValue(100);
  ChatRoom.countDocuments.mockResolvedValue(6);
}

beforeEach(() => jest.clearAllMocks());

// ── GET /api/admin/analytics ────────────────────────────────────────────────
describe('GET /api/admin/analytics', () => {
  it('admin gets platform analytics', async () => {
    setupAnalyticsMocks();
    // Second Checkin.aggregate call (moodTrend)
    Checkin.aggregate
      .mockResolvedValueOnce([{ _id: null, avgMood: 7.2 }])  // avgMood
      .mockResolvedValueOnce([]);                              // moodTrend

    const res = await request(app)
      .get('/api/admin/analytics')
      .set('x-user-role', 'admin');
    expect(res.statusCode).toBe(200);
    expect(res.body.analytics).toBeDefined();
    expect(res.body.analytics.users.total).toBe(50);
    expect(res.body.analytics.rooms.active).toBe(6);
  });

  it('returns 403 for non-admin', async () => {
    const res = await request(app)
      .get('/api/admin/analytics')
      .set('x-user-role', 'counselor');
    expect(res.statusCode).toBe(403);
  });
});

// ── GET /api/admin/users ────────────────────────────────────────────────────
describe('GET /api/admin/users', () => {
  it('admin can list all users', async () => {
    const mockUsers = [
      { _id: 'u1', name: 'Alice', role: 'user', status: 'active' },
      { _id: 'u2', name: 'Bob',   role: 'counselor', status: 'active' },
    ];
    User.find.mockReturnValue({
      select: () => ({
        sort: () => ({
          skip: () => ({
            limit: () => ({ lean: jest.fn().mockResolvedValue(mockUsers) }),
          }),
        }),
      }),
    });
    User.countDocuments.mockResolvedValue(2);

    const res = await request(app)
      .get('/api/admin/users')
      .set('x-user-role', 'admin');
    expect(res.statusCode).toBe(200);
    expect(res.body.users).toHaveLength(2);
  });

  it('returns 403 for non-admin', async () => {
    const res = await request(app)
      .get('/api/admin/users')
      .set('x-user-role', 'user');
    expect(res.statusCode).toBe(403);
  });
});

// ── PUT /api/admin/users/:id/status ─────────────────────────────────────────
describe('PUT /api/admin/users/:id/status', () => {
  it('admin can suspend a user', async () => {
    User.findByIdAndUpdate.mockReturnValue({
      lean: jest.fn().mockResolvedValue({ _id: 'u1', name: 'Alice', status: 'suspended' }),
    });

    const res = await request(app)
      .put('/api/admin/users/u1/status')
      .set('x-user-role', 'admin')
      .send({ status: 'suspended' });
    expect(res.statusCode).toBe(200);
    expect(res.body.user.status).toBe('suspended');
  });

  it('admin can reactivate a user', async () => {
    User.findByIdAndUpdate.mockReturnValue({
      lean: jest.fn().mockResolvedValue({ _id: 'u1', name: 'Alice', status: 'active' }),
    });

    const res = await request(app)
      .put('/api/admin/users/u1/status')
      .set('x-user-role', 'admin')
      .send({ status: 'active' });
    expect(res.statusCode).toBe(200);
    expect(res.body.user.status).toBe('active');
  });

  it('returns 400 for invalid status value', async () => {
    const res = await request(app)
      .put('/api/admin/users/u1/status')
      .set('x-user-role', 'admin')
      .send({ status: 'banned' }); // not in allowed enum
    expect(res.statusCode).toBe(400);
  });

  it('returns 404 for missing user', async () => {
    User.findByIdAndUpdate.mockReturnValue({ lean: jest.fn().mockResolvedValue(null) });
    const res = await request(app)
      .put('/api/admin/users/notfound/status')
      .set('x-user-role', 'admin')
      .send({ status: 'suspended' });
    expect(res.statusCode).toBe(404);
  });

  it('returns 403 for non-admin', async () => {
    const res = await request(app)
      .put('/api/admin/users/u1/status')
      .set('x-user-role', 'counselor')
      .send({ status: 'suspended' });
    expect(res.statusCode).toBe(403);
  });
});
