const request = require('supertest');

// Set env BEFORE any module loads
process.env.NODE_ENV = 'test';
process.env.PORT = '5002';
process.env.MONGO_URI = 'mongodb://localhost:27017/mindbridge_test';
process.env.REDIS_URL = 'redis://localhost:6379';
process.env.JWT_ACCESS_SECRET = 'test_access_secret_minimum_32_chars_long!';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_minimum_32_chars_long!';
process.env.ENCRYPTION_KEY = 'a'.repeat(64);
process.env.CLIENT_ORIGIN = 'http://localhost:5173';

// Mock DB + Redis so tests run without real services
jest.mock('../src/config/db', () => ({
  connectDB: jest.fn().mockResolvedValue(undefined),
  disconnectDB: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../src/config/redis', () => ({
  connectRedis: jest.fn().mockResolvedValue(undefined),
  disconnectRedis: jest.fn().mockResolvedValue(undefined),
  getRedisPublisher: jest.fn().mockReturnValue({ on: jest.fn() }),
  getRedisSubscriber: jest.fn().mockReturnValue({ on: jest.fn() }),
}));
jest.mock('../src/sockets/index', () => ({
  initSocketIO: jest.fn(),
  getIO: jest.fn(),
}));

// Mock User model
const mockUser = {
  _id: 'user123',
  name: 'Test User',
  email: 'test@example.com',
  role: 'user',
  isVerified: false,
  status: 'active',
  anonymousAlias: null,
  createdAt: new Date(),
  comparePassword: jest.fn(),
  save: jest.fn().mockResolvedValue(undefined),
};

jest.mock('../src/models/User', () => ({
  findOne: jest.fn(),
  findById: jest.fn(),
  findByIdAndUpdate: jest.fn(),
  create: jest.fn(),
}));

const User = require('../src/models/User');
const { app } = require('../src/server');

beforeEach(() => jest.clearAllMocks());

// ── POST /api/auth/register ────────────────────────────────────────────────
describe('POST /api/auth/register', () => {
  it('creates a new user and returns 201 with accessToken', async () => {
    User.findOne.mockResolvedValue(null); // no duplicate
    User.create.mockResolvedValue({ ...mockUser, save: jest.fn() });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Test User',
      email: 'test@example.com',
      password: 'securepass123',
      role: 'user',
    });

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(typeof res.body.accessToken).toBe('string');
    expect(res.body.user.email).toBe('test@example.com');
  });

  it('rejects duplicate email with 409', async () => {
    User.findOne.mockResolvedValue(mockUser); // duplicate found

    const res = await request(app).post('/api/auth/register').send({
      name: 'Test',
      email: 'test@example.com',
      password: 'securepass123',
    });

    expect(res.statusCode).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('rejects short password with 400', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Test',
      email: 'a@b.com',
      password: 'short',
    });
    expect(res.statusCode).toBe(400);
  });

  it('rejects admin role at registration with 400', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Test',
      email: 'a@b.com',
      password: 'securepass123',
      role: 'admin',
    });
    expect(res.statusCode).toBe(400);
  });
});

// ── POST /api/auth/login ──────────────────────────────────────────────────
describe('POST /api/auth/login', () => {
  it('returns 200 and accessToken on valid credentials', async () => {
    const user = { ...mockUser, comparePassword: jest.fn().mockResolvedValue(true), save: jest.fn() };
    User.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(user) });

    const res = await request(app).post('/api/auth/login').send({
      email: 'test@example.com',
      password: 'securepass123',
    });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(typeof res.body.accessToken).toBe('string');
  });

  it('returns 401 on wrong password', async () => {
    const user = { ...mockUser, comparePassword: jest.fn().mockResolvedValue(false), save: jest.fn() };
    User.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(user) });

    const res = await request(app).post('/api/auth/login').send({
      email: 'test@example.com',
      password: 'wrongpassword',
    });

    expect(res.statusCode).toBe(401);
  });

  it('returns 401 when user not found', async () => {
    User.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(null) });
    const res = await request(app).post('/api/auth/login').send({
      email: 'notfound@example.com',
      password: 'pass12345',
    });
    expect(res.statusCode).toBe(401);
  });

  it('returns 403 for suspended user', async () => {
    const suspended = { ...mockUser, status: 'suspended', comparePassword: jest.fn(), save: jest.fn() };
    User.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(suspended) });
    const res = await request(app).post('/api/auth/login').send({
      email: 'test@example.com',
      password: 'pass12345',
    });
    expect(res.statusCode).toBe(403);
  });
});

// ── POST /api/auth/logout ─────────────────────────────────────────────────
describe('POST /api/auth/logout', () => {
  it('returns 200 and clears refresh cookie', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

// ── POST /api/auth/forgot-password ───────────────────────────────────────
describe('POST /api/auth/forgot-password', () => {
  it('always returns 200 (prevents email enumeration)', async () => {
    User.findOne.mockResolvedValue(null); // user not found
    const res = await request(app).post('/api/auth/forgot-password').send({
      email: 'nobody@example.com',
    });
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

// ── POST /api/auth/verify-email ───────────────────────────────────────────
describe('POST /api/auth/verify-email', () => {
  it('returns 400 for invalid/missing token', async () => {
    User.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(null) });
    const res = await request(app).post('/api/auth/verify-email').send({ token: 'invalidtoken' });
    expect(res.statusCode).toBe(400);
  });
});

// ── POST /api/auth/reset-password ────────────────────────────────────────
describe('POST /api/auth/reset-password', () => {
  it('returns 400 for invalid token', async () => {
    User.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(null) });
    const res = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: 'invalid', password: 'newpass123' });
    expect(res.statusCode).toBe(400);
  });

  it('returns 400 for short password', async () => {
    const res = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: 'sometoken', password: 'short' });
    expect(res.statusCode).toBe(400);
  });
});

// ── POST /api/auth/refresh ────────────────────────────────────────────────
describe('POST /api/auth/refresh', () => {
  it('returns 401 when no refresh cookie present', async () => {
    const res = await request(app).post('/api/auth/refresh');
    expect(res.statusCode).toBe(401);
  });
});
