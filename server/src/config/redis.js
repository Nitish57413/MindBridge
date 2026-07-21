const Redis = require('ioredis');
const { env } = require('./env');

let redisClient    = null;
let redisPublisher = null;
let redisSubscriber = null;
let redisAvailable  = false;

function createRedisClient(name) {
  return new Redis(env.REDIS_URL, {
    lazyConnect:        true,
    enableOfflineQueue: false,
    connectTimeout:     3000,
    retryStrategy(times) {
      if (times >= 2) return null; // stop after 2 attempts — don't crash-loop
      return times * 500;
    },
    maxRetriesPerRequest: null,
  });
}

function getRedisClient()     { if (!redisClient)     redisClient     = createRedisClient('default'); return redisClient;     }
function getRedisPublisher()  { if (!redisPublisher)  redisPublisher  = createRedisClient('pub');     return redisPublisher;  }
function getRedisSubscriber() { if (!redisSubscriber) redisSubscriber = createRedisClient('sub');     return redisSubscriber; }

function isRedisAvailable() { return redisAvailable; }

async function tryConnect(client, name) {
  return new Promise((resolve) => {
    client.connect()
      .then(() => {
        redisAvailable = true;
        console.info(`✅  Redis (${name}) connected`);
        resolve(true);
      })
      .catch(() => {
        resolve(false); // non-fatal
      });
  });
}

async function connectRedis() {
  const results = await Promise.all([
    tryConnect(getRedisClient(),     'default'),
    tryConnect(getRedisPublisher(),  'pub'),
    tryConnect(getRedisSubscriber(), 'sub'),
  ]);

  if (results.every(r => r)) {
    redisAvailable = true;
  } else {
    redisAvailable = false;
    // Destroy clients so they don't keep retrying in the background
    [redisClient, redisPublisher, redisSubscriber].forEach(c => {
      try { c?.disconnect(); } catch { /* ignore */ }
    });
    console.warn('⚠️   Redis not available — real-time Socket.io adapter and BullMQ disabled.');
    console.warn('     To enable: install Redis  →  https://redis.io/docs/getting-started/');
  }
}

async function disconnectRedis() {
  if (!redisAvailable) return;
  await Promise.allSettled([
    redisClient?.quit(),
    redisPublisher?.quit(),
    redisSubscriber?.quit(),
  ]);
  console.info('🔌  Redis disconnected');
}

module.exports = {
  getRedisClient,
  getRedisPublisher,
  getRedisSubscriber,
  connectRedis,
  disconnectRedis,
  isRedisAvailable,
};
