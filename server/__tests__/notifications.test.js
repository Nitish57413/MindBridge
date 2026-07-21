const request = require('supertest');

process.env.NODE_ENV  = 'test';
process.env.PORT      = '5011';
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
    req.user = { _id: req.headers['x-user-id'] || 'user123', role: req.headers['x-user-role'] || 'user' };
    next();
  },
  requireRole: (...roles) => (req, res, next) => {
    if (!roles.includes(req.user.role)) return res.status(403).json({ success: false, error: 'Forbidden' });
    next();
  },
  requireOwnerOrRole: () => (_req, _res, next) => next(),
}));

const makeNotif = (overrides = {}) => ({
  _id: 'n1',
  userId: 'user123',
  type: 'system',
  title: 'Welcome',
  body: 'Hello!',
  isRead: false,
  createdAt: new Date().toISOString(),
  ...overrides,
});

jest.mock('../src/models/Notification', () => ({
  find: jest.fn(),
  findOneAndUpdate: jest.fn(),
  findOneAndDelete: jest.fn(),
  updateMany: jest.fn(),
  countDocuments: jest.fn(),
  create: jest.fn(),
}));

const Notification = require('../src/models/Notification');
const { app }      = require('../src/server');

beforeEach(() => jest.clearAllMocks());

// ── GET /api/notifications ──────────────────────────────────────────────────
describe('GET /api/notifications', () => {
  it('returns list of notifications with unreadCount', async () => {
    Notification.find.mockReturnValue({
      sort: () => ({ skip: () => ({ limit: () => ({ lean: jest.fn().mockResolvedValue([makeNotif()]) }) }) }),
    });
    Notification.countDocuments
      .mockResolvedValueOnce(5)   // total
      .mockResolvedValueOnce(2);  // unreadCount

    const res = await request(app)
      .get('/api/notifications')
      .set('x-user-id', 'user123');
    expect(res.statusCode).toBe(200);
    expect(res.body.notifications).toHaveLength(1);
    expect(res.body.unreadCount).toBe(2);
  });

  it('can filter unread only', async () => {
    Notification.find.mockReturnValue({
      sort: () => ({ skip: () => ({ limit: () => ({ lean: jest.fn().mockResolvedValue([]) }) }) }),
    });
    Notification.countDocuments.mockResolvedValue(0);

    const res = await request(app)
      .get('/api/notifications?unreadOnly=true')
      .set('x-user-id', 'user123');
    expect(res.statusCode).toBe(200);
  });
});

// ── PUT /api/notifications/read-all ────────────────────────────────────────
describe('PUT /api/notifications/read-all', () => {
  it('marks all notifications as read', async () => {
    Notification.updateMany.mockResolvedValue({ modifiedCount: 3 });
    const res = await request(app)
      .put('/api/notifications/read-all')
      .set('x-user-id', 'user123');
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toMatch(/marked as read/i);
    expect(Notification.updateMany).toHaveBeenCalled();
  });
});

// ── PUT /api/notifications/:id/read ────────────────────────────────────────
describe('PUT /api/notifications/:id/read', () => {
  it('marks a single notification as read', async () => {
    Notification.findOneAndUpdate.mockReturnValue({
      lean: jest.fn().mockResolvedValue(makeNotif({ isRead: true })),
    });
    const res = await request(app)
      .put('/api/notifications/n1/read')
      .set('x-user-id', 'user123');
    expect(res.statusCode).toBe(200);
    expect(res.body.notification.isRead).toBe(true);
  });

  it('returns 404 if not found or belongs to different user', async () => {
    Notification.findOneAndUpdate.mockReturnValue({ lean: jest.fn().mockResolvedValue(null) });
    const res = await request(app)
      .put('/api/notifications/missing/read')
      .set('x-user-id', 'user123');
    expect(res.statusCode).toBe(404);
  });
});

// ── DELETE /api/notifications/:id ──────────────────────────────────────────
describe('DELETE /api/notifications/:id', () => {
  it('deletes a notification owned by the user', async () => {
    Notification.findOneAndDelete.mockResolvedValue(makeNotif());
    const res = await request(app)
      .delete('/api/notifications/n1')
      .set('x-user-id', 'user123');
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toMatch(/deleted/i);
  });

  it('returns 404 for missing / other-user notification', async () => {
    Notification.findOneAndDelete.mockResolvedValue(null);
    const res = await request(app)
      .delete('/api/notifications/missing')
      .set('x-user-id', 'user123');
    expect(res.statusCode).toBe(404);
  });
});
