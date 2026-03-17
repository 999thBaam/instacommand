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

// Start server only when running directly (not when imported by tests)
if (require.main === module) {
  app.listen(env.PORT, () => {
    console.log(`Server running on port ${env.PORT}`);
  });
}

export default app;
