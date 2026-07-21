const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.PORT = '5004';
process.env.MONGO_URI = 'mongodb://localhost:27017/test';
process.env.REDIS_URL = 'redis://localhost:6379';
process.env.JWT_ACCESS_SECRET = 'test_access_secret_minimum_32_chars_long!';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_minimum_32_chars_long!';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.CLIENT_ORIGIN = 'http://localhost:5173';

jest.mock('../src/config/db',    () => ({ connectDB: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../src/config/redis', () => ({
  connectRedis:       jest.fn().mockResolvedValue(undefined),
  getRedisPublisher:  jest.fn().mockReturnValue({ on: jest.fn() }),
  getRedisSubscriber: jest.fn().mockReturnValue({ on: jest.fn() }),
  getRedisClient:     jest.fn().mockReturnValue({ on: jest.fn() }),
}));
jest.mock('../src/sockets/index', () => ({ initSocketIO: jest.fn(), getIO: jest.fn().mockReturnValue(null) }));
jest.mock('bullmq', () => ({
  Queue:  jest.fn().mockImplementation(() => ({ add: jest.fn().mockResolvedValue({ id: 'job1' }) })),
  Worker: jest.fn().mockImplementation(() => ({ on: jest.fn() })),
}));

// RBAC middleware mock — injects role from test header
jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, _res, next) => {
    req.user = { _id: req.headers['x-user-id'] || 'user123', role: req.headers['x-user-role'] || 'user' };
    next();
  },
  requireRole: (...roles) => (req, res, next) => {
    if (!roles.includes(req.user.role)) return res.status(403).json({ success: false, error: 'Forbidden' });
    next();
  },
  requireOwnerOrRole: () => (req, _res, next) => next(),
}));

const makeScore = (overrides = {}) => ({
  _id: 'score123',
  userId: 'user123',
  checkinId: 'checkin123',
  score: 72,
  riskLevel: 'high',
  factors: [{ factor: 'moodDecline', weight: 0.35, value: 60 }],
  modelVersion: '1.0.0',
  computedAt: new Date(),
  reviewedByCounselorId: null,
  toObject: function() { return this; },
  save: jest.fn().mockResolvedValue(undefined),
  ...overrides,
});

jest.mock('../src/models/RiskScore', () => ({
  findOne:         jest.fn(),
  find:            jest.fn(),
  countDocuments:  jest.fn(),
  findById:        jest.fn(),
  findOneAndUpdate:jest.fn(),
}));
jest.mock('../src/models/RiskConfig', () => ({
  findOne: jest.fn().mockResolvedValue(null),
  findOneAndUpdate: jest.fn(),
}));
jest.mock('../src/models/Checkin', () => ({
  findById: jest.fn(),
  find:     jest.fn(),
}));

const RiskScore  = require('../src/models/RiskScore');
const RiskConfig = require('../src/models/RiskConfig');
const Checkin    = require('../src/models/Checkin');
const { app }    = require('../src/server');

beforeEach(() => jest.clearAllMocks());

// ── GET /api/risk/me/latest ────────────────────────────────────────────────
describe('GET /api/risk/me/latest', () => {
  it('returns latest risk score for authenticated user', async () => {
    RiskScore.findOne.mockReturnValue({ sort: () => ({ lean: jest.fn().mockResolvedValue(makeScore()) }) });
    const res = await request(app).get('/api/risk/me/latest');
    expect(res.statusCode).toBe(200);
    expect(res.body.riskScore.score).toBe(72);
  });

  it('returns null when no risk score exists yet', async () => {
    RiskScore.findOne.mockReturnValue({ sort: () => ({ lean: jest.fn().mockResolvedValue(null) }) });
    const res = await request(app).get('/api/risk/me/latest');
    expect(res.statusCode).toBe(200);
    expect(res.body.riskScore).toBeNull();
  });
});

// ── GET /api/risk/user/:userId/history ─────────────────────────────────────
describe('GET /api/risk/user/:userId/history', () => {
  it('counselor can view user history', async () => {
    RiskScore.find.mockReturnValue({
      sort: () => ({ skip: () => ({ limit: () => ({ lean: jest.fn().mockResolvedValue([makeScore()]) }) }) }),
    });
    RiskScore.countDocuments.mockResolvedValue(1);

    const res = await request(app)
      .get('/api/risk/user/user123/history')
      .set('x-user-role', 'counselor');
    expect(res.statusCode).toBe(200);
    expect(res.body.riskScores).toHaveLength(1);
  });

  it('returns 403 for regular user', async () => {
    const res = await request(app)
      .get('/api/risk/user/user123/history')
      .set('x-user-role', 'user');
    expect(res.statusCode).toBe(403);
  });
});

// ── PUT /api/risk/config/thresholds ────────────────────────────────────────
describe('PUT /api/risk/config/thresholds', () => {
  it('admin can update thresholds', async () => {
    RiskConfig.findOneAndUpdate.mockResolvedValue({ thresholds: { moderate: 40, high: 70, critical: 90 } });
    const res = await request(app)
      .put('/api/risk/config/thresholds')
      .set('x-user-role', 'admin')
      .send({ thresholds: { moderate: 40, high: 70, critical: 90 } });
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('rejects invalid threshold order with 400', async () => {
    const res = await request(app)
      .put('/api/risk/config/thresholds')
      .set('x-user-role', 'admin')
      .send({ thresholds: { moderate: 80, high: 50, critical: 90 } });
    expect(res.statusCode).toBe(400);
  });

  it('returns 403 for non-admin', async () => {
    const res = await request(app)
      .put('/api/risk/config/thresholds')
      .set('x-user-role', 'counselor')
      .send({ thresholds: { moderate: 40, high: 70, critical: 90 } });
    expect(res.statusCode).toBe(403);
  });
});

// ── POST /api/risk/:id/review ──────────────────────────────────────────────
describe('POST /api/risk/:id/review', () => {
  it('counselor can add review note', async () => {
    RiskScore.findById.mockResolvedValue(makeScore());
    const res = await request(app)
      .post('/api/risk/score123/review')
      .set('x-user-role', 'counselor')
      .send({ note: 'User contacted and seems stable.' });
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('returns 403 for regular user', async () => {
    const res = await request(app)
      .post('/api/risk/score123/review')
      .set('x-user-role', 'user')
      .send({ note: 'some note' });
    expect(res.statusCode).toBe(403);
  });

  it('returns 404 for missing score', async () => {
    RiskScore.findById.mockResolvedValue(null);
    const res = await request(app)
      .post('/api/risk/notfound/review')
      .set('x-user-role', 'counselor')
      .send({ note: 'test' });
    expect(res.statusCode).toBe(404);
  });
});

// ── Risk Engine Unit Tests ─────────────────────────────────────────────────
describe('riskEngine.computeRiskScore', () => {
  const { computeRiskScore, scoreToLevel } = require('../src/services/riskEngine');

  it('high mood + good sleep = low risk', () => {
    const { score } = computeRiskScore(
      { moodScore: 9, sleepHours: 7, energyLevel: 8, journalText: null },
      [],
      null
    );
    expect(score).toBeLessThan(40);
  });

  it('very low mood + keywords = high/critical risk', () => {
    const { score } = computeRiskScore(
      { moodScore: 1, sleepHours: 3, energyLevel: 1, journalText: 'I want to kill myself, feel hopeless' },
      [],
      null
    );
    expect(score).toBeGreaterThan(60);
  });

  it('scoreToLevel maps correctly', () => {
    const t = { moderate: 40, high: 70, critical: 90 };
    expect(scoreToLevel(20, t)).toBe('low');
    expect(scoreToLevel(50, t)).toBe('moderate');
    expect(scoreToLevel(75, t)).toBe('high');
    expect(scoreToLevel(95, t)).toBe('critical');
  });
});
