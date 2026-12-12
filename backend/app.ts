import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { DbUnavailableError } from './config/db.js';
import publicRoutes from './routes/publicRoutes.js';
import authRoutes from './routes/authRoutes.js';
import inventoryRoutes from './routes/inventoryRoutes.js';
import surplusRoutes from './routes/surplusRoutes.js';
import donationRoutes from './routes/donationRoutes.js';
import centreRoutes from './routes/centreRoutes.js';
import adminRoutes from './routes/adminRoutes.js';

export function createApiApp() {
  const app = express();

  const configuredFrontendOrigins = (process.env.FRONTEND_URL || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean);

  const allowedOrigins = Array.from(
    new Set([
      ...configuredFrontendOrigins,
      ...(process.env.APP_URL ? [process.env.APP_URL.trim().replace(/\/$/, '')] : []),
      ...(process.env.NODE_ENV !== 'production'
        ? ['http://localhost:3000', 'http://localhost:5173', 'http://127.0.0.1:3000']
        : []),
    ])
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow same-origin/server-to-server requests (no Origin header) or explicitly allowlisted FRONTEND_URL origins
        if (!origin) {
          callback(null, true);
          return;
        }
        const normalizedOrigin = origin.replace(/\/$/, '');
        if (allowedOrigins.includes(normalizedOrigin)) {
          callback(null, true);
          return;
        }
        callback(
          Object.assign(
            new Error(`CORS blocked for origin: ${origin}. Configure FRONTEND_URL to allow this origin.`),
            { statusCode: 403 }
          )
        );
      },
      credentials: false,
      allowedHeaders: ['Content-Type', 'Authorization'],
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    })
  );

  app.use(express.json({ limit: '1mb' }));

  app.use('/api', publicRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api', inventoryRoutes);
  app.use('/api', surplusRoutes);
  app.use('/api', donationRoutes);
  app.use('/api', centreRoutes);
  app.use('/api', adminRoutes);

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof DbUnavailableError) {
      res.status(503).json({
        error: err.message,
        code: err.code,
        missingEnv: err.missingEnv,
      });
      return;
    }

    const customErr = err as { statusCode?: number; sqlMessage?: string; message?: string; code?: string };
    if (customErr.statusCode && customErr.statusCode >= 400 && customErr.statusCode < 500) {
      res.status(customErr.statusCode).json({ error: customErr.message || 'Request failed.' });
      return;
    }

    if (customErr.code === 'ER_SIGNAL_EXCEPTION' || customErr.sqlMessage) {
      res.status(400).json({
        error: customErr.sqlMessage || customErr.message || 'Database constraint violation.',
      });
      return;
    }

    console.error('Unhandled API Error:', err);
    res.status(500).json({
      error: 'Internal server error while executing database operation.',
    });
  });

  return app;
}
