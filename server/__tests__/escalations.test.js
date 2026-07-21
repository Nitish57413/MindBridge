const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.PORT = '5007';
process.env.MONGO_URI = 'mongodb://localhost:27017/test';
process.env.REDIS_URL = 'redis://localhost:6379';
process.env.JWT_ACCESS_SECRET = 'test_access_secret_minimum_32_chars_long!';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_minimum_32_chars_long!';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.CLIENT_ORIGIN = 'http://localhost:5173';

jest.mock('../src/config/db',    () => ({ connectDB: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../src/config/redis', () => ({
  connectRedis: jest.fn().mockResolvedValue(undefined),
  getRedisPublisher:  jest.fn().mockReturnValue({ on: jest.fn() }),
  getRedisSubscriber: jest.fn().mockReturnValue({ on: jest.fn() }),
  getRedisClient:     jest.fn().mockReturnValue({ on: jest.fn() }),
}));
jest.mock('../src/sockets/index', () => ({
  initSocketIO: jest.fn(),
  getIO: jest.fn().mockReturnValue({
    of: jest.fn().mockReturnValue({ to: jest.fn().mockReturnValue({ emit: jest.fn() }) }),
  }),
}));
jest.mock('bullmq', () => ({
  Queue:  jest.fn().mockImplementation(() => ({ add: jest.fn().mockResolvedValue({ id: 'j1' }) })),
  Worker: jest.fn().mockImplementation(() => ({ on: jest.fn() })),
}));
jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, _res, next) => {
    req.user = { _id: req.headers['x-user-id'] || 'user123', role: req.headers['x-user-role'] || 'counselor' };
    next();
  },
  requireRole: (...roles) => (req, res, next) => {
    if (!roles.includes(req.user.role)) return res.status(403).json({ success: false, error: 'Forbidden' });
    next();
  },
  requireOwnerOrRole: () => (_req, _res, next) => next(),
}));

const makeEsc = (overrides = {}) => ({
  _id: 'esc1',
  userId: 'user123',
  checkinId: 'chk1',
  riskLevel: 'high',
  status: 'open',
  assignedCounselorId: null,
  note: null,
  resolvedAt: null,
  createdAt: new Date(),
  save: jest.fn().mockResolvedValue(undefined),
  ...overrides,
});

jest.mock('../src/models/Escalation', () => ({
  find: jest.fn(),
  findById: jest.fn(),
  countDocuments: jest.fn(),
}));

const Escalation = require('../src/models/Escalation');
const { app } = require('../src/server');

beforeEach(() => jest.clearAllMocks());

// ── GET /api/escalations ────────────────────────────────────────────────────
describe('GET /api/escalations', () => {
  it('counselor can list escalations', async () => {
    const escs = [makeEsc()];
    Escalation.find.mockReturnValue({
      sort: () => ({ skip: () => ({ limit: () => ({ lean: jest.fn().mockResolvedValue(escs) }) }) }),
    });
    Escalation.countDocuments.mockResolvedValue(1);

    const res = await request(app)
      .get('/api/escalations')
      .set('x-user-role', 'counselor');
    expect(res.statusCode).toBe(200);
    expect(res.body.escalations).toHaveLength(1);
  });

  it('regular user gets 403', async () => {
    const res = await request(app)
      .get('/api/escalations')
      .set('x-user-role', 'user');
    expect(res.statusCode).toBe(403);
  });
});

// ── GET /api/escalations/:id ────────────────────────────────────────────────
describe('GET /api/escalations/:id', () => {
  it('returns escalation detail', async () => {
    Escalation.findById.mockReturnValue({ lean: jest.fn().mockResolvedValue(makeEsc({ assignedCounselorId: 'user123' })) });
    const res = await request(app)
      .get('/api/escalations/esc1')
      .set('x-user-role', 'counselor')
      .set('x-user-id', 'user123');
    expect(res.statusCode).toBe(200);
    expect(res.body.escalation._id).toBe('esc1');
  });

  it('returns 404 for missing escalation', async () => {
    Escalation.findById.mockReturnValue({ lean: jest.fn().mockResolvedValue(null) });
    const res = await request(app)
      .get('/api/escalations/notfound')
      .set('x-user-role', 'counselor');
    expect(res.statusCode).toBe(404);
  });
});

// ── PUT /api/escalations/:id/acknowledge ────────────────────────────────────
describe('PUT /api/escalations/:id/acknowledge', () => {
  it('counselor acknowledges escalation', async () => {
    Escalation.findById.mockResolvedValue(makeEsc());
    const res = await request(app)
      .put('/api/escalations/esc1/acknowledge')
      .set('x-user-role', 'counselor')
      .set('x-user-id', 'counselor1');
    expect(res.statusCode).toBe(200);
    expect(res.body.escalation.status).toBe('acknowledged');
  });

  it('returns 400 if already acknowledged', async () => {
    Escalation.findById.mockResolvedValue(makeEsc({ status: 'acknowledged' }));
    const res = await request(app)
      .put('/api/escalations/esc1/acknowledge')
      .set('x-user-role', 'counselor');
    expect(res.statusCode).toBe(400);
  });

  it('regular user gets 403', async () => {
    const res = await request(app)
      .put('/api/escalations/esc1/acknowledge')
      .set('x-user-role', 'user');
    expect(res.statusCode).toBe(403);
  });
});

// ── PUT /api/escalations/:id/resolve ───────────────────────────────────────
describe('PUT /api/escalations/:id/resolve', () => {
  it('resolves an escalation with a note', async () => {
    Escalation.findById.mockResolvedValue(makeEsc({ status: 'acknowledged' }));
    const res = await request(app)
      .put('/api/escalations/esc1/resolve')
      .set('x-user-role', 'counselor')
      .send({ note: 'Followed up with user, situation stable.' });
    expect(res.statusCode).toBe(200);
    expect(res.body.escalation.status).toBe('resolved');
  });

  it('returns 400 if already resolved', async () => {
    Escalation.findById.mockResolvedValue(makeEsc({ status: 'resolved' }));
    const res = await request(app)
      .put('/api/escalations/esc1/resolve')
      .set('x-user-role', 'counselor')
      .send({});
    expect(res.statusCode).toBe(400);
  });
});

// ── GET /api/escalations/me ─────────────────────────────────────────────────
describe('GET /api/escalations/me', () => {
  it('user can view own escalations', async () => {
    Escalation.find.mockReturnValue({
      sort: () => ({ lean: jest.fn().mockResolvedValue([makeEsc()]) }),
    });
    const res = await request(app)
      .get('/api/escalations/me')
      .set('x-user-role', 'user')
      .set('x-user-id', 'user123');
    expect(res.statusCode).toBe(200);
    expect(res.body.escalations).toHaveLength(1);
  });
});
