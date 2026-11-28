import dotenv from 'dotenv';
dotenv.config();

import { createApp } from '../apps/api/dist/app.js';
import { runMigrations } from '../apps/api/dist/db/migrations.js';
import { seedDatabase } from '../apps/api/dist/db/seed.js';

let initialized = false;

function ensureInitialized() {
  if (!initialized) {
    try {
      runMigrations();
      seedDatabase();
    } catch (e) {
      console.error('Serverless database initialization error:', e);
    }
    initialized = true;
  }
}

const app = createApp();

export default function handler(req: any, res: any) {
  ensureInitialized();
  return app(req, res);
}
