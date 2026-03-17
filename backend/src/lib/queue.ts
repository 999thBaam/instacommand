import { Queue } from 'bullmq';
import { redis } from './redis';
const connection = { connection: redis as any };
export const syncPostMetricsQueue = new Queue('sync-post-metrics', connection);
export const syncAccountMetricsQueue = new Queue('sync-account-metrics', connection);
export const publishScheduledQueue = new Queue('publish-scheduled', connection);
export const dataRetentionQueue = new Queue('data-retention', connection);
export { Worker, QueueEvents } from 'bullmq';
