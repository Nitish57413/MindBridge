const mongoose = require('mongoose');
const { env } = require('./env');

const MAX_RETRIES = 5;
const RETRY_DELAY_MS = 5000;

async function connectDB(retries = MAX_RETRIES) {
  try {
    await mongoose.connect(env.MONGO_URI, {
      serverSelectionTimeoutMS: 10000,
    });
    console.info(`✅  MongoDB connected: ${mongoose.connection.host}`);

    mongoose.connection.on('disconnected', () => {
      console.warn('⚠️  MongoDB disconnected — attempting reconnect...');
    });

    mongoose.connection.on('error', (err) => {
      console.error('❌  MongoDB error:', err);
    });
  } catch (err) {
    if (retries > 0) {
      console.warn(
        `⏳  MongoDB connection failed. Retrying in ${RETRY_DELAY_MS / 1000}s... (${retries} retries left)`
      );
      await new Promise((res) => setTimeout(res, RETRY_DELAY_MS));
      return connectDB(retries - 1);
    }
    console.error('❌  MongoDB connection failed after all retries:', err);
    process.exit(1);
  }
}

async function disconnectDB() {
  await mongoose.disconnect();
  console.info('🔌  MongoDB disconnected gracefully');
}

module.exports = { connectDB, disconnectDB };
