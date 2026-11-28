import { Router } from 'express';
import { getDatabase } from '../db/connection.js';
import { seedDatabase } from '../db/seed.js';

export const demoRouter = Router();

demoRouter.post('/reset', (req, res) => {
  try {
    const db = getDatabase();
    db.exec(`
      DELETE FROM focus_sessions;
      DELETE FROM plan_sessions;
      DELETE FROM plans;
      DELETE FROM notices;
      DELETE FROM tasks;
      DELETE FROM events;
      DELETE FROM profiles;
    `);

    seedDatabase();

    res.json({
      data: {
        success: true,
        message: 'Demo database safely reset and re-seeded with Case A and Case B campus data.',
      },
    });
  } catch (err: any) {
    res.status(500).json({ error: { code: 'RESET_FAILED', message: err.message } });
  }
});
