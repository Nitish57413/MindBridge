const request = require('supertest');

process.env.NODE_ENV  = 'test';
process.env.PORT      = '5008';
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
    req.user = { _id: req.headers['x-user-id'] || 'user123', role: req.headers['x-user-role'] || 'admin' };
    next();
  },
  requireRole: (...roles) => (req, res, next) => {
    if (!roles.includes(req.user.role)) return res.status(403).json({ success: false, error: 'Forbidden' });
    next();
  },
  requireOwnerOrRole: () => (_req, _res, next) => next(),
}));

const mockResource = {
  _id: 'res1',
  title: 'Mindfulness Basics',
  type: 'article',
  category: ['Anxiety'],
  isPublished: true,
  isFeatured: true,
  viewCount: 0,
  save: jest.fn().mockResolvedValue(undefined),
};

jest.mock('../src/models/Resource', () => ({
  find: jest.fn(),
  findOne: jest.fn(),
  findById: jest.fn(),
  findByIdAndUpdate: jest.fn(),
  findByIdAndDelete: jest.fn(),
  countDocuments: jest.fn(),
  create: jest.fn(),
}));

const Resource = require('../src/models/Resource');
const { app }  = require('../src/server');

beforeEach(() => jest.clearAllMocks());

// ── GET /api/resources ──────────────────────────────────────────────────────
describe('GET /api/resources', () => {
  it('returns paginated resource list (public, no auth needed)', async () => {
    Resource.find.mockReturnValue({
      sort: () => ({ skip: () => ({ limit: () => ({ lean: jest.fn().mockResolvedValue([mockResource]) }) }) }),
    });
    Resource.countDocuments.mockResolvedValue(1);

    const res = await request(app).get('/api/resources');
    expect(res.statusCode).toBe(200);
    expect(res.body.resources).toHaveLength(1);
    expect(res.body.resources[0].title).toBe('Mindfulness Basics');
  });

  it('filters by type', async () => {
    Resource.find.mockReturnValue({
      sort: () => ({ skip: () => ({ limit: () => ({ lean: jest.fn().mockResolvedValue([mockResource]) }) }) }),
    });
    Resource.countDocuments.mockResolvedValue(1);

    const res = await request(app).get('/api/resources?type=article');
    expect(res.statusCode).toBe(200);
  });

  it('filters by featured=true', async () => {
    Resource.find.mockReturnValue({
      sort: () => ({ skip: () => ({ limit: () => ({ lean: jest.fn().mockResolvedValue([mockResource]) }) }) }),
    });
    Resource.countDocuments.mockResolvedValue(1);
    const res = await request(app).get('/api/resources?featured=true');
    expect(res.statusCode).toBe(200);
  });
});

// ── GET /api/resources/:id ──────────────────────────────────────────────────
describe('GET /api/resources/:id', () => {
  it('returns a single resource', async () => {
    Resource.findOne.mockReturnValue({ lean: jest.fn().mockResolvedValue(mockResource) });
    Resource.findByIdAndUpdate.mockResolvedValue(null); // fire-and-forget

    const res = await request(app).get('/api/resources/res1');
    expect(res.statusCode).toBe(200);
    expect(res.body.resource._id).toBe('res1');
  });

  it('returns 404 for missing resource', async () => {
    Resource.findOne.mockReturnValue({ lean: jest.fn().mockResolvedValue(null) });
    const res = await request(app).get('/api/resources/notfound');
    expect(res.statusCode).toBe(404);
  });
});

// ── POST /api/resources ─────────────────────────────────────────────────────
describe('POST /api/resources', () => {
  it('admin can create a resource', async () => {
    Resource.create.mockResolvedValue(mockResource);
    const res = await request(app)
      .post('/api/resources')
      .set('x-user-role', 'admin')
      .send({ title: 'Mindfulness Basics', type: 'article', category: ['Anxiety'] });
    expect(res.statusCode).toBe(201);
    expect(res.body.resource.title).toBe('Mindfulness Basics');
  });

  it('returns 400 for missing title', async () => {
    const res = await request(app)
      .post('/api/resources')
      .set('x-user-role', 'admin')
      .send({ type: 'article' });
    expect(res.statusCode).toBe(400);
  });

  it('returns 400 for missing type', async () => {
    const res = await request(app)
      .post('/api/resources')
      .set('x-user-role', 'admin')
      .send({ title: 'Test' });
    expect(res.statusCode).toBe(400);
  });

  it('returns 403 for non-admin user', async () => {
    const res = await request(app)
      .post('/api/resources')
      .set('x-user-role', 'user')
      .send({ title: 'Test', type: 'article' });
    expect(res.statusCode).toBe(403);
  });
});

// ── PUT /api/resources/:id ──────────────────────────────────────────────────
describe('PUT /api/resources/:id', () => {
  it('admin can update a resource', async () => {
    const resource = { ...mockResource, save: jest.fn().mockResolvedValue(undefined) };
    Resource.findById.mockResolvedValue(resource);

    const res = await request(app)
      .put('/api/resources/res1')
      .set('x-user-role', 'admin')
      .send({ isFeatured: true });
    expect(res.statusCode).toBe(200);
    expect(resource.save).toHaveBeenCalled();
  });

  it('returns 404 for missing resource', async () => {
    Resource.findById.mockResolvedValue(null);
    const res = await request(app)
      .put('/api/resources/notfound')
      .set('x-user-role', 'admin')
      .send({ title: 'Updated' });
    expect(res.statusCode).toBe(404);
  });
});

// ── DELETE /api/resources/:id ───────────────────────────────────────────────
describe('DELETE /api/resources/:id', () => {
  it('admin can delete a resource', async () => {
    Resource.findByIdAndDelete.mockResolvedValue(mockResource);
    const res = await request(app)
      .delete('/api/resources/res1')
      .set('x-user-role', 'admin');
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toMatch(/deleted/i);
  });

  it('returns 404 when resource not found', async () => {
    Resource.findByIdAndDelete.mockResolvedValue(null);
    const res = await request(app)
      .delete('/api/resources/notfound')
      .set('x-user-role', 'admin');
    expect(res.statusCode).toBe(404);
  });
});
