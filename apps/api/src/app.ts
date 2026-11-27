import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { taskRouter } from './routes/tasks.js';
import { eventRouter } from './routes/events.js';
import { noticeRouter } from './routes/notices.js';
import { planRouter } from './routes/plans.js';
import { conflictRouter } from './routes/conflicts.js';
import { dashboardRouter } from './routes/dashboard.js';
import { copilotRouter } from './routes/copilot.js';
import { healthRouter } from './routes/health.js';
import { demoRouter } from './routes/demo.js';

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // API Routes
  app.use('/api/health', healthRouter);
  app.use('/api/v1/tasks', taskRouter);
  app.use('/api/v1/events', eventRouter);
  app.use('/api/v1/notices', noticeRouter);
  app.use('/api/v1/plans', planRouter);
  app.use('/api/v1/conflicts', conflictRouter);
  app.use('/api/v1/dashboard', dashboardRouter);
  app.use('/api/v1/copilot', copilotRouter);
  app.use('/api/v1/demo', demoRouter);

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
    res.status(404).json({ error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.path} not found` } });
  });

  return app;
}
