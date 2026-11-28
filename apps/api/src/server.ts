import dotenv from 'dotenv';
dotenv.config();

import { createApp } from './app.js';
import { runMigrations } from './db/migrations.js';
import { seedDatabase } from './db/seed.js';
import { ExtractionService } from './services/extractionService.js';

const PORT = Number(process.env.PORT) || 4000;
// Local-first: bind loopback unless the operator explicitly opts into another host.
const HOST = process.env.HOST || '127.0.0.1';

async function bootstrap() {
  try {
    console.log('Initializing database migrations...');
    runMigrations();

    console.log('Verifying seed data...');
    seedDatabase();

    const app = createApp();
    const ai = new ExtractionService().describeMode();

    app.listen(PORT, HOST, () => {
      console.log('===============================================');
      console.log('  Campus Diary server running');
      console.log(`  URL:    http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
      console.log(`  Health: http://localhost:${PORT}/api/health`);
      console.log(
        `  AI:     mode=${ai.envMode} provider=${ai.provider} liveConfigured=${ai.liveConfigured}${
          ai.model ? ` model=${ai.model}` : ''
        }`
      );
      if (!ai.liveConfigured) {
        console.log('          Live AI is NOT configured. Notice extraction uses bundled fixtures only.');
      }
      console.log('===============================================');
    });
  } catch (err) {
    console.error('Fatal startup error:', err instanceof Error ? err.message : err);
    process.exit(1);
  }
}

bootstrap();
