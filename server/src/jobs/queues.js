const { Queue } = require('bullmq');
const { getRedisClient } = require('../config/redis');

const IS_TEST = process.env.NODE_ENV === 'test';

/**
 * BullMQ Queues
 * Skipped in test env — tests mock bullmq directly.
 */
const riskScoringQueue = IS_TEST ? null : new Queue('risk-scoring', {
  connection: getRedisClient(),
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: 100,
    removeOnFail: 200,
  },
});

const notificationQueue = IS_TEST ? null : new Queue('notifications', {
  connection: getRedisClient(),
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 1000 },
    removeOnComplete: 50,
  },
});

async function queueRiskScoreJob(checkinId, userId) {
  if (IS_TEST) return null; // no-op in tests
  const job = await riskScoringQueue.add('compute-risk', { checkinId, userId });
  console.info(`[Queue] Risk scoring job ${job.id} queued for checkin ${checkinId}`);
  return job;
}

module.exports = { riskScoringQueue, notificationQueue, queueRiskScoreJob };
