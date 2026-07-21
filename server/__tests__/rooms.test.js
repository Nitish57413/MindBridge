const request = require('supertest');

process.env.NODE_ENV = 'test';
process.env.PORT = '5005';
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
  getIO: jest.fn().mockReturnValue({ of: jest.fn().mockReturnValue({ to: jest.fn().mockReturnValue({ emit: jest.fn() }), emit: jest.fn() }) }),
}));
jest.mock('bullmq', () => ({
  Queue:  jest.fn().mockImplementation(() => ({ add: jest.fn().mockResolvedValue({ id: 'j1' }) })),
  Worker: jest.fn().mockImplementation(() => ({ on: jest.fn() })),
}));
jest.mock('../src/middleware/auth', () => ({
  requireAuth: (req, _res, next) => {
    req.user = { _id: req.headers['x-user-id'] || 'user123', role: req.headers['x-user-role'] || 'peer_supporter' };
    next();
  },
  requireRole: (...roles) => (req, res, next) => {
    if (!roles.includes(req.user.role)) return res.status(403).json({ success: false, error: 'Forbidden' });
    next();
  },
  requireOwnerOrRole: () => (_req, _res, next) => next(),
}));

// ── Mock ChatRoom ──────────────────────────────────────────────────────────
const makeRoom = (overrides = {}) => ({
  _id: 'room123',
  type: 'peer',
  name: 'Late Night Support',
  topic: 'Sleep & Anxiety',
  isAnonymous: true,
  hostId: 'user123',
  participants: [],
  maxCapacity: 20,
  status: 'active',
  createdAt: new Date(),
  toObject: function () { return this; },
  save: jest.fn().mockResolvedValue(undefined),
  ...overrides,
});

jest.mock('../src/models/ChatRoom', () => ({
  find: jest.fn(),
  findById: jest.fn(),
  countDocuments: jest.fn(),
  create: jest.fn(),
}));
jest.mock('../src/models/Message', () => ({
  find: jest.fn(),
  findById: jest.fn(),
  countDocuments: jest.fn(),
  create: jest.fn(),
}));

const ChatRoom = require('../src/models/ChatRoom');
const Message  = require('../src/models/Message');
const { app }  = require('../src/server');

beforeEach(() => jest.clearAllMocks());

// ── GET /api/rooms ──────────────────────────────────────────────────────────
describe('GET /api/rooms', () => {
  it('returns paginated list of active rooms', async () => {
    const rooms = [makeRoom()];
    ChatRoom.find.mockReturnValue({ sort: () => ({ skip: () => ({ limit: () => ({ lean: jest.fn().mockResolvedValue(rooms) }) }) }) });
    ChatRoom.countDocuments.mockResolvedValue(1);

    const res = await request(app).get('/api/rooms');
    expect(res.statusCode).toBe(200);
    expect(res.body.rooms).toHaveLength(1);
    expect(res.body.rooms[0]).not.toHaveProperty('participants[0].userId');
  });
});

// ── POST /api/rooms ─────────────────────────────────────────────────────────
describe('POST /api/rooms', () => {
  it('peer_supporter can create a room', async () => {
    ChatRoom.create.mockResolvedValue(makeRoom());
    const res = await request(app)
      .post('/api/rooms')
      .set('x-user-role', 'peer_supporter')
      .send({ name: 'Late Night Support', topic: 'Sleep & Anxiety' });
    expect(res.statusCode).toBe(201);
    expect(res.body.room.name).toBe('Late Night Support');
  });

  it('regular user cannot create a room (403)', async () => {
    const res = await request(app)
      .post('/api/rooms')
      .set('x-user-role', 'user')
      .send({ name: 'Test Room' });
    expect(res.statusCode).toBe(403);
  });

  it('returns 400 for missing room name', async () => {
    const res = await request(app)
      .post('/api/rooms')
      .set('x-user-role', 'peer_supporter')
      .send({});
    expect(res.statusCode).toBe(400);
  });
});

// ── GET /api/rooms/:id ──────────────────────────────────────────────────────
describe('GET /api/rooms/:id', () => {
  it('returns room details', async () => {
    ChatRoom.findById.mockResolvedValue(makeRoom());
    const res = await request(app).get('/api/rooms/room123');
    expect(res.statusCode).toBe(200);
    expect(res.body.room._id).toBe('room123');
  });

  it('returns 404 for missing room', async () => {
    ChatRoom.findById.mockResolvedValue(null);
    const res = await request(app).get('/api/rooms/notfound');
    expect(res.statusCode).toBe(404);
  });
});

// ── POST /api/rooms/:id/join ────────────────────────────────────────────────
describe('POST /api/rooms/:id/join', () => {
  it('assigns alias and joins room', async () => {
    const room = makeRoom();
    ChatRoom.findById.mockResolvedValue(room);
    const res = await request(app)
      .post('/api/rooms/room123/join')
      .set('x-user-id', 'newuser456')
      .set('x-user-role', 'user');
    expect(res.statusCode).toBe(200);
    expect(res.body.alias).toBeDefined();
    expect(typeof res.body.alias).toBe('string');
    expect(room.save).toHaveBeenCalled();
  });

  it('returns same alias on re-join', async () => {
    const room = makeRoom({ participants: [{ userId: 'user123', alias: 'Quiet Willow', joinedAt: new Date() }] });
    ChatRoom.findById.mockResolvedValue(room);
    const res = await request(app)
      .post('/api/rooms/room123/join')
      .set('x-user-id', 'user123');
    expect(res.statusCode).toBe(200);
    expect(res.body.alias).toBe('Quiet Willow');
  });

  it('returns 400 for full room', async () => {
    const participants = Array.from({ length: 20 }, (_, i) => ({
      userId: `u${i}`, alias: `User ${i}`, joinedAt: new Date(),
    }));
    ChatRoom.findById.mockResolvedValue(makeRoom({ participants, maxCapacity: 20 }));
    const res = await request(app)
      .post('/api/rooms/room123/join')
      .set('x-user-id', 'newuser999');
    expect(res.statusCode).toBe(400);
  });

  it('returns 400 for closed room', async () => {
    ChatRoom.findById.mockResolvedValue(makeRoom({ status: 'closed' }));
    const res = await request(app).post('/api/rooms/room123/join');
    expect(res.statusCode).toBe(400);
  });
});

// ── POST /api/rooms/:id/leave ───────────────────────────────────────────────
describe('POST /api/rooms/:id/leave', () => {
  it('removes user from participants', async () => {
    const room = makeRoom({ participants: [{ userId: 'user123', alias: 'Quiet Willow', joinedAt: new Date() }] });
    ChatRoom.findById.mockResolvedValue(room);
    const res = await request(app)
      .post('/api/rooms/room123/leave')
      .set('x-user-id', 'user123');
    expect(res.statusCode).toBe(200);
    expect(room.save).toHaveBeenCalled();
  });
});

// ── GET /api/rooms/:id/messages ─────────────────────────────────────────────
describe('GET /api/rooms/:id/messages', () => {
  it('returns messages without senderId', async () => {
    ChatRoom.findById.mockReturnValue({ lean: jest.fn().mockResolvedValue(makeRoom()) });
    const msgs = [{ _id: 'm1', roomId: 'room123', senderId: 'user123', senderAlias: 'Quiet Willow', content: 'Hello', createdAt: new Date(), isDeleted: false }];
    Message.find.mockReturnValue({ sort: () => ({ skip: () => ({ limit: () => ({ lean: jest.fn().mockResolvedValue(msgs) }) }) }) });
    Message.countDocuments.mockResolvedValue(1);

    const res = await request(app).get('/api/rooms/room123/messages');
    expect(res.statusCode).toBe(200);
    expect(res.body.messages[0]).not.toHaveProperty('senderId');
    expect(res.body.messages[0].senderAlias).toBe('Quiet Willow');
  });
});

// ── PUT /api/rooms/:id/close ────────────────────────────────────────────────
describe('PUT /api/rooms/:id/close', () => {
  it('host can close the room', async () => {
    const room = makeRoom({ hostId: 'user123' });
    ChatRoom.findById.mockResolvedValue(room);
    const res = await request(app)
      .put('/api/rooms/room123/close')
      .set('x-user-id', 'user123')
      .set('x-user-role', 'peer_supporter');
    expect(res.statusCode).toBe(200);
    expect(room.save).toHaveBeenCalled();
  });

  it('non-host/non-admin gets 403', async () => {
    const room = makeRoom({ hostId: 'otheruser' });
    ChatRoom.findById.mockResolvedValue(room);
    const res = await request(app)
      .put('/api/rooms/room123/close')
      .set('x-user-id', 'user123')
      .set('x-user-role', 'user');
    expect(res.statusCode).toBe(403);
  });
});

// ── aliasGenerator unit tests ───────────────────────────────────────────────
describe('aliasGenerator', () => {
  const { generateAlias, aliasToIcon, aliasToColor } = require('../src/services/aliasGenerator');

  it('generates a string with two words', () => {
    const alias = generateAlias([]);
    expect(alias.split(' ').length).toBeGreaterThanOrEqual(2);
  });

  it('avoids already-used aliases', () => {
    const used = [];
    const aliases = new Set();
    for (let i = 0; i < 30; i++) {
      const alias = generateAlias(used);
      aliases.add(alias);
      used.push(alias);
    }
    expect(aliases.size).toBe(30);
  });

  it('aliasToIcon returns a string', () => {
    expect(typeof aliasToIcon('Quiet Willow')).toBe('string');
  });

  it('aliasToColor returns a string', () => {
    expect(typeof aliasToColor('Quiet Willow')).toBe('string');
  });
});
