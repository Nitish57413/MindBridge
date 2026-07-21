const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');

const { env } = require('./config/env');
const { connectDB } = require('./config/db');
const { connectRedis, isRedisAvailable } = require('./config/redis');
const { initSocketIO } = require('./sockets/index');
const { errorHandler } = require('./middleware/errorHandler');

const healthRouter        = require('./routes/health');
const authRouter          = require('./routes/auth');
const checkinRouter       = require('./routes/checkins');
const riskRouter          = require('./routes/risk');
const roomRouter          = require('./routes/rooms');
const counselorRouter     = require('./routes/counselors');
const appointmentRouter   = require('./routes/appointments');
const escalationRouter    = require('./routes/escalations');
const resourceRouter      = require('./routes/resources');
const reportRouter        = require('./routes/reports');
const adminRouter         = require('./routes/admin');
const notificationRouter  = require('./routes/notifications');
const groupSessionRouter  = require('./routes/groupSessions');

// ── Express App ───────────────────────────────────────────────────────────
const app = express();

app.use(helmet());
app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
app.use(cookieParser());  // required for refresh-token cookie

if (env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true }));

// Global rate limiter — auth routes have their own stricter limiter
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.NODE_ENV === 'development' ? 10000 : 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, error: 'Too many requests, please try again later.' },
  })
);

// ── Routes ────────────────────────────────────────────────────────────────
app.use('/api/health',          healthRouter);
app.use('/api/auth',            authRouter);
app.use('/api/checkins',        checkinRouter);
app.use('/api/risk',            riskRouter);
app.use('/api/rooms',           roomRouter);
app.use('/api/counselors',      counselorRouter);
app.use('/api/appointments',    appointmentRouter);
app.use('/api/escalations',     escalationRouter);
app.use('/api/resources',       resourceRouter);
app.use('/api/reports',         reportRouter);
app.use('/api/admin',           adminRouter);
app.use('/api/notifications',   notificationRouter);
app.use('/api/group-sessions',  groupSessionRouter);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ success: false, error: 'Route not found' });
});

// Global error handler (must be last)
app.use(errorHandler);

// ── HTTP Server ───────────────────────────────────────────────────────────
const httpServer = http.createServer(app);

async function start() {
  await connectDB();
  await connectRedis();

  // Socket.io always starts — uses Redis adapter if available, in-memory otherwise
  initSocketIO(httpServer);

  // BullMQ workers require Redis
  if (isRedisAvailable() && env.NODE_ENV !== 'test') {
    require('./jobs/riskScoringWorker');
    console.info('⚙️   BullMQ workers ready');
  }

  httpServer.listen(env.PORT, () => {
    console.info(`🚀  MindBridge API  →  http://localhost:${env.PORT}`);
    console.info(`📡  Socket.io ready  →  ws://localhost:${env.PORT}`);
    console.info(`🌍  Environment: ${env.NODE_ENV}`);
  });
}

async function shutdown(signal) {
  console.info(`\n${signal} — shutting down...`);
  httpServer.close(() => process.exit(0));
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));

if (require.main === module) {
  start().catch((err) => {
    console.error('Failed to start:', err);
    process.exit(1);
  });
}

module.exports = { app, httpServer };
