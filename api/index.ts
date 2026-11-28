let appInstance: any = null;

async function getApp() {
  if (!appInstance) {
    const { runMigrations } = await import('../apps/api/dist/db/migrations.js');
    const { seedDatabase } = await import('../apps/api/dist/db/seed.js');
    try {
      runMigrations();
      seedDatabase();
    } catch (e) {
      console.error('Serverless DB initialization error:', e);
    }
    const { createApp } = await import('../apps/api/dist/app.js');
    appInstance = createApp();
  }
  return appInstance;
}

export default async function handler(req: any, res: any) {
  const app = await getApp();
  return app(req, res);
}
