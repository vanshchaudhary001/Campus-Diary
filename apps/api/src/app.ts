import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { taskRouter } from './routes/tasks.js';
import { eventRouter } from './routes/events.js';
import { noticeRouter } from './routes/notices.js';
import { planRouter } from './routes/plans.js';
import { conflictRouter } from './routes/conflicts.js';
import { dashboardRouter } from './routes/dashboard.js';
import { copilotRouter } from './routes/copilot.js';
import { healthRouter } from './routes/health.js';
import { demoRouter } from './routes/demo.js';
import { analyticsRouter } from './routes/analytics.js';
import { notificationRouter } from './routes/notifications.js';
import { focusRouter } from './routes/focus.js';
import { preferencesRouter } from './routes/preferences.js';
import { authRouter } from './routes/auth.js';
import { authMiddleware, requireAuth } from './auth/authMiddleware.js';

export function createApp() {
  const app = express();

  // Local-first: allow the Vite dev server and the app's own origin, nothing else.
  const allowedOrigins = new Set(
    (process.env.ALLOWED_ORIGINS ?? 'http://localhost:4000,http://127.0.0.1:4000,http://localhost:5173,http://127.0.0.1:5173')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean)
  );

  app.use(
    cors({
      origin(origin, callback) {
        // Same-origin/non-browser requests have no Origin header.
        if (
          !origin ||
          allowedOrigins.has(origin) ||
          (process.env.VERCEL && origin.endsWith('.vercel.app')) ||
          origin.startsWith('https://campus-diary')
        )
          return callback(null, true);
        return callback(null, false);
      },
    })
  );

  app.disable('x-powered-by');

  // Minimal security headers (no extra dependency required).
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  // Request id for correlating client errors with server logs.
  app.use((req, res, next) => {
    (req as any).requestId = crypto.randomUUID().slice(0, 8);
    res.setHeader('X-Request-Id', (req as any).requestId);
    next();
  });

  // Resolve authenticated session user and profile context
  app.use(authMiddleware);

  // Generous enough for an 8 MB image sent as base64, bounded regardless.
  app.use(express.json({ limit: '16mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // Simple in-memory rate limit for the providers that can cost money.
  const aiHits = new Map<string, { count: number; resetAt: number }>();
  const AI_LIMIT = Number(process.env.AI_RATE_LIMIT_PER_HOUR) || 40;

  app.use(['/api/v1/notices/extract', '/api/v1/copilot', '/api/v1/plans/advise'], (req, res, next) => {
    const key = req.ip ?? 'local';
    const now = Date.now();
    const entry = aiHits.get(key);

    if (!entry || entry.resetAt < now) {
      aiHits.set(key, { count: 1, resetAt: now + 60 * 60 * 1000 });
      return next();
    }

    if (entry.count >= AI_LIMIT) {
      return res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: `Too many AI requests from this client. Limit is ${AI_LIMIT} per hour — try again later or use the offline demo sample.`,
        },
      });
    }

    entry.count += 1;
    next();
  });

  // API Routes
  app.use('/api/health', healthRouter);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/tasks', requireAuth, taskRouter);
  app.use('/api/v1/events', requireAuth, eventRouter);
  app.use('/api/v1/notices', requireAuth, noticeRouter);
  app.use('/api/v1/plans', requireAuth, planRouter);
  app.use('/api/v1/conflicts', requireAuth, conflictRouter);
  app.use('/api/v1/dashboard', requireAuth, dashboardRouter);
  app.use('/api/v1/copilot', requireAuth, copilotRouter);
  app.use('/api/v1/demo', requireAuth, demoRouter);
  app.use('/api/v1/analytics', requireAuth, analyticsRouter);
  app.use('/api/v1/notifications', requireAuth, notificationRouter);
  app.use('/api/v1/focus', requireAuth, focusRouter);
  app.use('/api/v1/preferences', requireAuth, preferencesRouter);

  // Serve static web app if built
  const webDistPath = path.resolve(process.cwd(), 'apps/web/dist');
  if (fs.existsSync(webDistPath)) {
    app.use(express.static(webDistPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(webDistPath, 'index.html'));
    });
  }

  // Fallback 404
  app.use((req, res) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: `Route ${req.method} ${req.path} not found`,
        requestId: (req as any).requestId,
      },
    });
  });

  // Central error handler: never leak stack traces to the client.
  app.use((err: any, req: any, res: any, _next: any) => {
    const requestId = req.requestId;
    console.error(`[${requestId}] Unhandled error:`, err?.message ?? err);

    if (err?.type === 'entity.too.large') {
      return res.status(413).json({
        error: {
          code: 'PAYLOAD_TOO_LARGE',
          message: 'That request was too large. Images are limited to 8 MB.',
          requestId,
        },
      });
    }

    if (err instanceof SyntaxError && 'body' in err) {
      return res.status(400).json({
        error: { code: 'MALFORMED_JSON', message: 'The request body was not valid JSON.', requestId },
      });
    }

    res.status(500).json({
      error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on the server.', requestId },
    });
  });

  return app;
}
