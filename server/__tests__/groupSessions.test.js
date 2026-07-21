const request = require('supertest');

process.env.NODE_ENV  = 'test';
process.env.PORT      = '5012';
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
    req.user = {
      _id: req.headers['x-user-id'] || 'user123',
      role: req.headers['x-user-role'] || 'user',
    };
    next();
  },
  requireRole: (...roles) => (req, res, next) => {
    if (!roles.includes(req.user.role)) return res.status(403).json({ success: false, error: 'Forbidden' });
    next();
  },
  requireOwnerOrRole: () => (_req, _res, next) => next(),
}));

const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

const makeSession = (overrides = {}) => ({
  _id: 'sess1',
  title: 'Anxiety Management Group',
  counselorId: { _id: 'c1', name: 'Dr. Priya' },
  scheduledAt: futureDate,
  duration: 60,
  maxCapacity: 10,
  topic: 'Anxiety',
  status: 'open',
  participants: [],
  participantCount: 0,
  save: jest.fn().mockResolvedValue(undefined),
  ...overrides,
});

jest.mock('../src/models/GroupSession', () => ({
  find: jest.fn(),
  findById: jest.fn(),
  countDocuments: jest.fn(),
  create: jest.fn(),
}));

const GroupSession = require('../src/models/GroupSession');
const { app }      = require('../src/server');

beforeEach(() => jest.clearAllMocks());

// ── GET /api/group-sessions ─────────────────────────────────────────────────
describe('GET /api/group-sessions', () => {
  it('returns list of upcoming sessions', async () => {
    GroupSession.find.mockReturnValue({
      populate: () => ({
        sort: () => ({
          skip: () => ({
            limit: () => ({ lean: jest.fn().mockResolvedValue([makeSession()]) }),
          }),
        }),
      }),
    });
    GroupSession.countDocuments.mockResolvedValue(1);

    const res = await request(app)
      .get('/api/group-sessions')
      .set('x-user-role', 'user');
    expect(res.statusCode).toBe(200);
    expect(res.body.sessions).toHaveLength(1);
    expect(res.body.sessions[0].title).toBe('Anxiety Management Group');
  });
});

// ── POST /api/group-sessions ────────────────────────────────────────────────
describe('POST /api/group-sessions', () => {
  it('counselor can create a session', async () => {
    GroupSession.create.mockResolvedValue(makeSession());
    const res = await request(app)
      .post('/api/group-sessions')
      .set('x-user-role', 'counselor')
      .send({ title: 'Anxiety Management Group', scheduledAt: futureDate, maxCapacity: 10 });
    expect(res.statusCode).toBe(201);
    expect(res.body.session.title).toBe('Anxiety Management Group');
  });

  it('admin can create a session', async () => {
    GroupSession.create.mockResolvedValue(makeSession());
    const res = await request(app)
      .post('/api/group-sessions')
      .set('x-user-role', 'admin')
      .send({ title: 'Anxiety Management Group', scheduledAt: futureDate });
    expect(res.statusCode).toBe(201);
  });

  it('regular user gets 403', async () => {
    const res = await request(app)
      .post('/api/group-sessions')
      .set('x-user-role', 'user')
      .send({ title: 'Test', scheduledAt: futureDate });
    expect(res.statusCode).toBe(403);
  });

  it('returns 400 for missing title', async () => {
    const res = await request(app)
      .post('/api/group-sessions')
      .set('x-user-role', 'counselor')
      .send({ scheduledAt: futureDate });
    expect(res.statusCode).toBe(400);
  });

  it('returns 400 for past scheduledAt', async () => {
    const res = await request(app)
      .post('/api/group-sessions')
      .set('x-user-role', 'counselor')
      .send({ title: 'Test', scheduledAt: new Date(Date.now() - 1000).toISOString() });
    expect(res.statusCode).toBe(400);
  });
});

// ── POST /api/group-sessions/:id/book ──────────────────────────────────────
describe('POST /api/group-sessions/:id/book', () => {
  it('user can book a seat', async () => {
    const session = makeSession({ participants: [] });
    GroupSession.findById.mockResolvedValue(session);

    const res = await request(app)
      .post('/api/group-sessions/sess1/book')
      .set('x-user-id', 'user123')
      .set('x-user-role', 'user');
    expect(res.statusCode).toBe(200);
  });

  it('returns 400 if already booked', async () => {
    const session = makeSession({ participants: [{ userId: 'user123' }] });
    GroupSession.findById.mockResolvedValue(session);

    const res = await request(app)
      .post('/api/group-sessions/sess1/book')
      .set('x-user-id', 'user123')
      .set('x-user-role', 'user');
    expect(res.statusCode).toBe(400);
  });

  it('returns 400 when session is full', async () => {
    const session = makeSession({
      status: 'full',
      participants: Array.from({ length: 10 }, (_, i) => ({ userId: `u${i}` })),
      maxCapacity: 10,
    });
    GroupSession.findById.mockResolvedValue(session);

    const res = await request(app)
      .post('/api/group-sessions/sess1/book')
      .set('x-user-id', 'newuser')
      .set('x-user-role', 'user');
    expect(res.statusCode).toBe(400);
  });

  it('returns 404 for missing session', async () => {
    GroupSession.findById.mockResolvedValue(null);
    const res = await request(app)
      .post('/api/group-sessions/notfound/book')
      .set('x-user-role', 'user');
    expect(res.statusCode).toBe(404);
  });
});

// ── DELETE /api/group-sessions/:id/cancel-booking ──────────────────────────
describe('DELETE /api/group-sessions/:id/cancel-booking', () => {
  it('user can cancel their booking', async () => {
    const session = makeSession({ participants: [{ userId: 'user123' }] });
    GroupSession.findById.mockResolvedValue(session);

    const res = await request(app)
      .delete('/api/group-sessions/sess1/cancel-booking')
      .set('x-user-id', 'user123')
      .set('x-user-role', 'user');
    expect(res.statusCode).toBe(200);
  });

  it('returns 400 if user not registered', async () => {
    const session = makeSession({ participants: [] });
    GroupSession.findById.mockResolvedValue(session);

    const res = await request(app)
      .delete('/api/group-sessions/sess1/cancel-booking')
      .set('x-user-id', 'notregistered')
      .set('x-user-role', 'user');
    expect(res.statusCode).toBe(400);
  });
});

// ── PUT /api/group-sessions/:id/cancel ─────────────────────────────────────
describe('PUT /api/group-sessions/:id/cancel', () => {
  it('session owner (counselor) can cancel', async () => {
    const session = makeSession({ counselorId: 'c1' });
    GroupSession.findById.mockResolvedValue(session);

    const res = await request(app)
      .put('/api/group-sessions/sess1/cancel')
      .set('x-user-id', 'c1')
      .set('x-user-role', 'counselor');
    expect(res.statusCode).toBe(200);
  });

  it('admin can cancel any session', async () => {
    const session = makeSession({ counselorId: 'c1' });
    GroupSession.findById.mockResolvedValue(session);

    const res = await request(app)
      .put('/api/group-sessions/sess1/cancel')
      .set('x-user-id', 'admin1')
      .set('x-user-role', 'admin');
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toMatch(/cancelled/i);
  });

  it('non-owner counselor gets 403', async () => {
    const session = makeSession({ counselorId: 'c1' });
    GroupSession.findById.mockResolvedValue(session);

    const res = await request(app)
      .put('/api/group-sessions/sess1/cancel')
      .set('x-user-id', 'otherc')
      .set('x-user-role', 'counselor');
    expect(res.statusCode).toBe(403);
  });
});
