import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './config/env';
import authRoutes from './routes/auth';
import instagramOAuthRoutes from './routes/instagram-oauth';
import accountRoutes from './routes/accounts';
import feedRoutes from './routes/feed';
import postRoutes from './routes/posts';
import viralityRoutes from './routes/virality';
import analyticsRoutes from './routes/analytics';
import uploadRoutes from './routes/upload';
import scheduledRoutes from './routes/scheduled';
import {
  syncPostMetricsQueue,
  syncAccountMetricsQueue,
  publishScheduledQueue,
  dataRetentionQueue,
} from './lib/queue';

// Register workers so they start listening
import './jobs/sync-post-metrics';
import './jobs/sync-account-metrics';
import './jobs/publish-scheduled';
import './jobs/data-retention';

const app = express();

// Middleware
app.use(
  cors({
    origin: env.FRONTEND_URL,
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Routes
app.use('/auth', authRoutes);
app.use('/auth', instagramOAuthRoutes);
app.use('/api/accounts', accountRoutes);
app.use('/api/feed', feedRoutes);
app.use('/api/posts', postRoutes);
app.use('/api/virality', viralityRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/scheduled', scheduledRoutes);

// Start server only when running directly (not when imported by tests)
if (require.main === module) {
  app.listen(env.PORT, () => {
    console.log(`Server running on port ${env.PORT}`);
  });

  // Schedule recurring jobs
  syncPostMetricsQueue.add('sync-all', {}, { repeat: { every: 30 * 60 * 1000 } });
  syncAccountMetricsQueue.add('sync-all', {}, { repeat: { every: 24 * 60 * 60 * 1000 } });
  publishScheduledQueue.add('check', {}, { repeat: { every: 60 * 1000 } });
  dataRetentionQueue.add('cleanup', {}, { repeat: { every: 24 * 60 * 60 * 1000 } });
}

export default app;
