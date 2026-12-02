import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { getDatabaseMode } from './config/database.js';
import authRoutes from './routes/authRoutes.js';
import productRoutes from './routes/productRoutes.js';
import analysisRoutes from './routes/analysisRoutes.js';
import referenceRoutes from './routes/referenceRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.FRONTEND_URL,
      credentials: true,
    })
  );

  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 300,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: 'Too many requests. Please try again later.' },
    })
  );

  // Tighter rate limit for auth & OCR/AI endpoints
  const strictLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Rate limit exceeded for sensitive endpoint.' },
  });

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'SafeScan AI API',
      dbMode: getDatabaseMode(),
      explanationMode: 'deterministic_evidence_engine',
      tavilyEnabled: Boolean(env.TAVILY_API_KEY && env.TAVILY_API_KEY.length > 5),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', strictLimiter, authRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api', analysisRoutes);
  app.use('/api', referenceRoutes);
  app.use('/api/admin', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
