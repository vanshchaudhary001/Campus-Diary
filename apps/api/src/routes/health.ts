import { Router } from 'express';
import { getDatabase } from '../db/connection.js';
import { ExtractionService } from '../services/extractionService.js';

export const healthRouter = Router();
const extractionService = new ExtractionService();

healthRouter.get('/', (_req, res) => {
  let dbOk = false;
  try {
    const db = getDatabase();
    db.prepare('SELECT 1').get();
    dbOk = true;
  } catch {
    dbOk = false;
  }

  // Reports configuration state only — never a key, endpoint or secret.
  const ai = extractionService.describeMode();

  res.json({
    status: dbOk ? 'ok' : 'degraded',
    version: '1.0.0',
    service: 'campuspilot-api',
    database: dbOk ? 'connected' : 'error',
    ai: {
      mode: ai.envMode, // 'live' | 'demo'
      liveConfigured: ai.liveConfigured,
      model: ai.model,
      provider: ai.provider,
    },
    timestamp: new Date().toISOString(),
  });
});
