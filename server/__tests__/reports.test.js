const request = require('supertest');

process.env.NODE_ENV  = 'test';
process.env.PORT      = '5009';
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

const makeReport = (overrides = {}) => ({
  _id: 'rep1',
  reportedBy: 'user123',
  contentType: 'message',
  contentId: 'msg1',
  reason: 'Harassment',
  status: 'pending',
  reviewedBy: null,
  reviewNote: null,
  reviewedAt: null,
  save: jest.fn().mockResolvedValue(undefined),
  ...overrides,
});

jest.mock('../src/models/Report', () => ({
  find: jest.fn(),
  findById: jest.fn(),
  countDocuments: jest.fn(),
  create: jest.fn(),
}));
jest.mock('../src/models/Message', () => ({
  findByIdAndUpdate: jest.fn().mockResolvedValue(null),
}));
jest.mock('../src/models/User', () => ({
  findByIdAndUpdate: jest.fn().mockResolvedValue(null),
}));

const Report = require('../src/models/Report');
const { app } = require('../src/server');

beforeEach(() => jest.clearAllMocks());

// ── POST /api/reports ───────────────────────────────────────────────────────
describe('POST /api/reports', () => {
  it('any authenticated user can submit a report', async () => {
    Report.create.mockResolvedValue(makeReport());
    const res = await request(app)
      .post('/api/reports')
      .set('x-user-role', 'user')
      .send({ contentType: 'message', contentId: 'msg1', reason: 'Harassment' });
    expect(res.statusCode).toBe(201);
    expect(res.body.report.reason).toBe('Harassment');
  });

  it('returns 400 if required fields missing', async () => {
    const res = await request(app)
      .post('/api/reports')
      .set('x-user-role', 'user')
      .send({ contentType: 'message' }); // missing contentId + reason
    expect(res.statusCode).toBe(400);
  });

  it('returns 400 if reason is blank', async () => {
    const res = await request(app)
      .post('/api/reports')
      .set('x-user-role', 'user')
      .send({ contentType: 'message', contentId: 'msg1', reason: '   ' });
    expect(res.statusCode).toBe(400);
  });
});

// ── GET /api/reports ────────────────────────────────────────────────────────
describe('GET /api/reports', () => {
  it('admin can list pending reports', async () => {
    Report.find.mockReturnValue({
      sort: () => ({ skip: () => ({ limit: () => ({ lean: jest.fn().mockResolvedValue([makeReport()]) }) }) }),
    });
    Report.countDocuments.mockResolvedValue(1);

    const res = await request(app)
      .get('/api/reports')
      .set('x-user-role', 'admin');
    expect(res.statusCode).toBe(200);
    expect(res.body.reports).toHaveLength(1);
  });

  it('counselor can list reports', async () => {
    Report.find.mockReturnValue({
      sort: () => ({ skip: () => ({ limit: () => ({ lean: jest.fn().mockResolvedValue([]) }) }) }),
    });
    Report.countDocuments.mockResolvedValue(0);

    const res = await request(app)
      .get('/api/reports')
      .set('x-user-role', 'counselor');
    expect(res.statusCode).toBe(200);
  });

  it('regular user gets 403', async () => {
    const res = await request(app)
      .get('/api/reports')
      .set('x-user-role', 'user');
    expect(res.statusCode).toBe(403);
  });
});

// ── PUT /api/reports/:id/review ─────────────────────────────────────────────
describe('PUT /api/reports/:id/review', () => {
  it('admin can dismiss a report', async () => {
    Report.findById.mockResolvedValue(makeReport());
    const res = await request(app)
      .put('/api/reports/rep1/review')
      .set('x-user-role', 'admin')
      .send({ action: 'dismiss', note: 'Not a violation' });
    expect(res.statusCode).toBe(200);
    expect(res.body.report.status).toBe('dismissed');
  });

  it('admin can action a report (flags message)', async () => {
    Report.findById.mockResolvedValue(makeReport({ contentType: 'message' }));
    const res = await request(app)
      .put('/api/reports/rep1/review')
      .set('x-user-role', 'admin')
      .send({ action: 'action', note: 'Clear violation' });
    expect(res.statusCode).toBe(200);
    expect(res.body.report.status).toBe('actioned');
  });

  it('returns 400 if already reviewed', async () => {
    Report.findById.mockResolvedValue(makeReport({ status: 'dismissed' }));
    const res = await request(app)
      .put('/api/reports/rep1/review')
      .set('x-user-role', 'admin')
      .send({ action: 'dismiss' });
    expect(res.statusCode).toBe(400);
  });

  it('returns 400 if action missing', async () => {
    Report.findById.mockResolvedValue(makeReport());
    const res = await request(app)
      .put('/api/reports/rep1/review')
      .set('x-user-role', 'admin')
      .send({});
    expect(res.statusCode).toBe(400);
  });

  it('returns 404 for missing report', async () => {
    Report.findById.mockResolvedValue(null);
    const res = await request(app)
      .put('/api/reports/notfound/review')
      .set('x-user-role', 'admin')
      .send({ action: 'dismiss' });
    expect(res.statusCode).toBe(404);
  });
});
