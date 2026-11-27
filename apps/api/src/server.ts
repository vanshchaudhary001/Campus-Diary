import dotenv from 'dotenv';
dotenv.config();

import { createApp } from './app.js';
import { runMigrations } from './db/migrations.js';
import { seedDatabase } from './db/seed.js';

const PORT = process.env.PORT || 4000;

async function bootstrap() {
  try {
    console.log('Initializing database migrations...');
    runMigrations();

    console.log('Verifying seed data...');
    seedDatabase();

    const app = createApp();

    app.listen(PORT, () => {
      console.log(`===============================================`);
      console.log(`  CampusPilot AI Backend Server Running`);
      console.log(`  URL: http://localhost:${PORT}`);
      console.log(`  Health: http://localhost:${PORT}/api/health`);
      console.log(`  AI Provider: ${process.env.AI_PROVIDER || 'covexcode'} (${process.env.COVEXCODE_MODEL || 'deepseek-v4-flash'})`);
      console.log(`===============================================`);
    });
  } catch (err) {
    console.error('Fatal startup error:', err);
    process.exit(1);
  }
}

bootstrap();
