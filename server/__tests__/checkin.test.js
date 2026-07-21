const request = require('supertest');

// Set env BEFORE any module loads
process.env.NODE_ENV = 'test';
process.env.PORT = '5003';
process.env.MONGO_URI = 'mongodb://localhost:27017/test';
process.env.REDIS_URL = 'redis://localhost:6379';
process.env.JWT_ACCESS_SECRET = 'test_access_secret_minimum_32_chars_long!';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_minimum_32_chars_long!';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.CLIENT_ORIGIN = 'http://localhost:5173';

// Mock DB / Redis / sockets
jest.mock('../src/config/db', () => ({ connectDB: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../src/config/redis', () => ({
  connectRedis: jest.fn().mockResolvedValue(undefined),
  getRedisPublisher: jest.fn().mockReturnValue({ on: jest.fn() }),
  getRedisSubscriber: jest.fn().mockReturnValue({ on: jest.fn() }),
  getRedisClient: jest.fn().mockReturnValue({ on: jest.fn() }),
}));
jest.mock('../src/sockets/index', () => ({ initSocketIO: jest.fn(), getIO: jest.fn() }));

// Mock BullMQ — prevent queue from needing real Redis
jest.mock('bullmq', () => ({
  Queue:  jest.fn().mockImplementation(() => ({ add: jest.fn().mockResolvedValue({ id: 'job1' }) })),
  Worker: jest.fn().mockImplementation(() => ({ on: jest.fn() })),
}));

// Mock Checkin model
const makeCheckin = (overrides = {}) => ({
  _id: 'checkin123',
  userId: 'user123',
  moodScore: 7,
  tags: ['calm', 'focused'],
  journalText: null,
  sleepHours: 7,
  energyLevel: 8,
  isDeleted: false,
  editWindowExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
  createdAt: new Date(),
  updatedAt: new Date(),
  toObject: function () { return this; },
  save: jest.fn().mockResolvedValue(undefined),
  ...overrides,
});

jest.mock('../src/models/Checkin', () => ({
  create: jest.fn(),
  find: jest.fn(),
  findOne: jest.fn(),
  countDocuments: jest.fn(),
}));

const Checkin = require('../src/models/Checkin');

// Mock requireAuth middleware — injects req.user = { _id: 'user123', role: 'user' }
jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, _res, next) => {
    req.user = { _id: 'user123', role: 'user' };
    next();
  },
  requireRole: () => (_req, _res, next) => next(),
  requireOwnerOrRole: () => (_req, _res, next) => next(),
}));

const { app } = require('../src/server');

beforeEach(() => jest.clearAllMocks());

// ── POST /api/checkins ─────────────────────────────────────────────────────
describe('POST /api/checkins', () => {
  it('creates a check-in and returns 201', async () => {
    Checkin.create.mockResolvedValue(makeCheckin());

    const res = await request(app).post('/api/checkins').send({
      moodScore: 7,
      tags: ['calm', 'focused'],
      sleepHours: 7,
      energyLevel: 8,
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.checkin.moodScore).toBe(7);
  });

  it('rejects moodScore out of range with 400', async () => {
    const res = await request(app).post('/api/checkins').send({ moodScore: 15 });
    expect(res.statusCode).toBe(400);
  });

  it('rejects missing moodScore with 400', async () => {
    const res = await request(app).post('/api/checkins').send({ tags: ['calm'] });
    expect(res.statusCode).toBe(400);
  });
});

// ── GET /api/checkins/me ───────────────────────────────────────────────────
describe('GET /api/checkins/me', () => {
  it('returns paginated check-ins', async () => {
    Checkin.find.mockReturnValue({
      sort: () => ({ skip: () => ({ limit: () => ({ lean: jest.fn().mockResolvedValue([makeCheckin()]) }) }) }),
    });
    Checkin.countDocuments.mockResolvedValue(1);

    const res = await request(app).get('/api/checkins/me');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.checkins)).toBe(true);
    expect(res.body.pagination.total).toBe(1);
  });
});

// ── GET /api/checkins/streak/me ────────────────────────────────────────────
describe('GET /api/checkins/streak/me', () => {
  it('returns streak stats', async () => {
    Checkin.find.mockReturnValue({
      lean: jest.fn().mockResolvedValue([
        { createdAt: new Date() },
      ]),
    });

    const res = await request(app).get('/api/checkins/streak/me');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(typeof res.body.currentStreak).toBe('number');
    expect(Array.isArray(res.body.last7)).toBe(true);
  });
});

// ── GET /api/checkins/:id ──────────────────────────────────────────────────
describe('GET /api/checkins/:id', () => {
  it('returns a single check-in', async () => {
    Checkin.findOne.mockReturnValue({ lean: jest.fn().mockResolvedValue(makeCheckin()) });

    const res = await request(app).get('/api/checkins/checkin123');
    expect(res.statusCode).toBe(200);
    expect(res.body.checkin._id).toBe('checkin123');
  });

  it('returns 404 for missing check-in', async () => {
    Checkin.findOne.mockReturnValue({ lean: jest.fn().mockResolvedValue(null) });

    const res = await request(app).get('/api/checkins/notfound');
    expect(res.statusCode).toBe(404);
  });
});

// ── PUT /api/checkins/:id ──────────────────────────────────────────────────
describe('PUT /api/checkins/:id', () => {
  it('updates a check-in within edit window', async () => {
    const c = makeCheckin();
    Checkin.findOne.mockResolvedValue(c);

    const res = await request(app).put('/api/checkins/checkin123').send({ moodScore: 9 });
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('rejects update outside edit window with 403', async () => {
    const c = makeCheckin({ editWindowExpires: new Date(Date.now() - 1000) });
    Checkin.findOne.mockResolvedValue(c);

    const res = await request(app).put('/api/checkins/checkin123').send({ moodScore: 9 });
    expect(res.statusCode).toBe(403);
  });
});

// ── DELETE /api/checkins/:id ───────────────────────────────────────────────
describe('DELETE /api/checkins/:id', () => {
  it('soft-deletes a check-in', async () => {
    Checkin.findOne.mockResolvedValue(makeCheckin());

    const res = await request(app).delete('/api/checkins/checkin123');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('returns 404 for missing check-in', async () => {
    Checkin.findOne.mockResolvedValue(null);

    const res = await request(app).delete('/api/checkins/notfound');
    expect(res.statusCode).toBe(404);
  });
});
