const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.PORT = '5006';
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

const mockCounselor = {
  _id: 'c1', name: 'Dr. Sarah Chen', role: 'counselor', status: 'active',
  counselorProfile: { specialties: ['Anxiety', 'Grief'], licenseNumber: 'LCSW-123' },
  toObject: function() { return this; },
};

const mockAppt = {
  _id: 'a1', userId: 'user123', counselorId: 'c1',
  scheduledAt: new Date(Date.now() + 86400000), // tomorrow
  type: '1on1', duration: 50, status: 'booked', notes: null,
  save: jest.fn().mockResolvedValue(undefined),
};

jest.mock('../src/models/User', () => ({
  find:         jest.fn(),
  findOne:      jest.fn(),
  countDocuments: jest.fn(),
}));
jest.mock('../src/models/Appointment', () => ({
  find:         jest.fn(),
  findOne:      jest.fn(),
  countDocuments: jest.fn(),
  create:       jest.fn(),
}));

const User        = require('../src/models/User');
const Appointment = require('../src/models/Appointment');
const { app }     = require('../src/server');

beforeEach(() => jest.clearAllMocks());

// ── GET /api/counselors ─────────────────────────────────────────────────────
describe('GET /api/counselors', () => {
  it('returns paginated counselor list', async () => {
    User.find.mockReturnValue({ skip: () => ({ limit: () => ({ lean: jest.fn().mockResolvedValue([mockCounselor]) }) }) });
    User.countDocuments.mockResolvedValue(1);

    const res = await request(app).get('/api/counselors');
    expect(res.statusCode).toBe(200);
    expect(res.body.counselors).toHaveLength(1);
    expect(res.body.counselors[0]).not.toHaveProperty('passwordHash');
    expect(res.body.counselors[0].name).toBe('Dr. Sarah Chen');
  });
});

// ── GET /api/counselors/:id/availability ──────────────────────────────────
describe('GET /api/counselors/:id/availability', () => {
  it('returns available slots', async () => {
    const counselorData = {
      ...mockCounselor,
      counselorProfile: {
        specialties: ['Anxiety'],
        availability: [{ day: 'Monday', slots: ['09:00', '10:00'] }],
      },
    };
    // controller calls User.findOne({...}).lean()
    User.findOne.mockReturnValue({ lean: jest.fn().mockResolvedValue(counselorData) });
    Appointment.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([]) });

    const res = await request(app).get('/api/counselors/c1/availability');
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.slots)).toBe(true);
  });

  it('returns 404 for non-counselor user', async () => {
    User.findOne.mockReturnValue({ lean: jest.fn().mockResolvedValue(null) });
    const res = await request(app).get('/api/counselors/notfound/availability');
    expect(res.statusCode).toBe(404);
  });
});

// ── POST /api/counselors/match ─────────────────────────────────────────────
describe('POST /api/counselors/match', () => {
  it('returns best matched counselor', async () => {
    User.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([mockCounselor]) });
    Appointment.countDocuments.mockResolvedValue(2);

    const res = await request(app)
      .post('/api/counselors/match')
      .send({ specialties: ['Anxiety'] });
    expect(res.statusCode).toBe(200);
    expect(res.body.counselor._id).toBe('c1');
  });

  it('returns 404 when no counselors available', async () => {
    User.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([]) });
    const res = await request(app).post('/api/counselors/match').send({});
    expect(res.statusCode).toBe(404);
  });
});

// ── POST /api/appointments ─────────────────────────────────────────────────
describe('POST /api/appointments', () => {
  it('creates a booking successfully', async () => {
    User.findOne.mockReturnValue({ lean: jest.fn().mockResolvedValue(mockCounselor) });
    Appointment.findOne.mockResolvedValue(null); // no conflict
    Appointment.create.mockResolvedValue(mockAppt);

    const res = await request(app)
      .post('/api/appointments')
      .send({
        counselorId: 'c1',
        scheduledAt: new Date(Date.now() + 86400000).toISOString(),
      });
    expect(res.statusCode).toBe(201);
    expect(res.body.appointment.status).toBe('booked');
  });

  it('returns 409 on conflict', async () => {
    User.findOne.mockReturnValue({ lean: jest.fn().mockResolvedValue(mockCounselor) });
    Appointment.findOne.mockResolvedValue(mockAppt); // conflict!

    const res = await request(app)
      .post('/api/appointments')
      .send({
        counselorId: 'c1',
        scheduledAt: new Date(Date.now() + 86400000).toISOString(),
      });
    expect(res.statusCode).toBe(409);
  });

  it('returns 400 for past scheduledAt', async () => {
    const res = await request(app)
      .post('/api/appointments')
      .send({ counselorId: 'c1', scheduledAt: new Date(Date.now() - 86400000).toISOString() });
    expect(res.statusCode).toBe(400);
  });

  it('returns 400 for missing fields', async () => {
    const res = await request(app)
      .post('/api/appointments')
      .send({ counselorId: 'c1' });
    expect(res.statusCode).toBe(400);
  });
});

// ── PUT /api/appointments/:id ────────────────────────────────────────────────
describe('PUT /api/appointments/:id', () => {
  it('reschedules a booked appointment', async () => {
    Appointment.findOne.mockResolvedValue(mockAppt);

    const res = await request(app)
      .put('/api/appointments/a1')
      .send({ scheduledAt: new Date(Date.now() + 2 * 86400000).toISOString() });
    expect(res.statusCode).toBe(200);
    expect(mockAppt.save).toHaveBeenCalled();
  });

  it('returns 404 for missing appointment', async () => {
    Appointment.findOne.mockResolvedValue(null);
    const res = await request(app)
      .put('/api/appointments/notfound')
      .send({ scheduledAt: new Date(Date.now() + 86400000).toISOString() });
    expect(res.statusCode).toBe(404);
  });
});

// ── DELETE /api/appointments/:id ─────────────────────────────────────────────
describe('DELETE /api/appointments/:id', () => {
  it('cancels a booked appointment', async () => {
    Appointment.findOne.mockResolvedValue({ ...mockAppt, status: 'booked', save: jest.fn().mockResolvedValue(undefined) });
    const res = await request(app)
      .delete('/api/appointments/a1')
      .send({ reason: 'Conflict' });
    expect(res.statusCode).toBe(200);
  });
});
