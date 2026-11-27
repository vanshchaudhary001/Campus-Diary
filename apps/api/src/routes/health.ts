import { Router } from 'express';
import { getDatabase } from '../db/connection.js';

export const healthRouter = Router();

healthRouter.get('/', (req, res) => {
  let dbOk = false;
  try {
    const db = getDatabase();
    db.prepare('SELECT 1').get();
    dbOk = true;
  } catch {
    dbOk = false;
  }

  res.json({
    status: dbOk ? 'ok' : 'degraded',
    version: '1.0.0',
    service: 'campuspilot-api',
    database: dbOk ? 'connected' : 'error',
    ai: {
      provider: process.env.AI_PROVIDER || 'covexcode',
      model: process.env.COVEXCODE_MODEL || 'deepseek-v4-flash',
      mode: process.env.AI_MODE || 'live',
      endpoint: process.env.COVEXCODE_ENDPOINT || 'https://llm.covexcode.com/v1',
      hasKey: Boolean(process.env.COVEXCODE_API_KEY),
    },
    timestamp: new Date().toISOString(),
  });
});
