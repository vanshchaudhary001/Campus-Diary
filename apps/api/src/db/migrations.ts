import { getDatabase } from './connection.js';

export function runMigrations(): void {
  const db = getDatabase();

  db.exec(`
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      displayName TEXT NOT NULL,
      timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
      availabilityJson TEXT NOT NULL,
      minChunkMinutes INTEGER NOT NULL DEFAULT 30,
      maxChunkMinutes INTEGER NOT NULL DEFAULT 60,
      breakMinutes INTEGER NOT NULL DEFAULT 10,
      maxDailyFocusedMinutes INTEGER NOT NULL DEFAULT 180,
      quietHoursStart TEXT,
      quietHoursEnd TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      profileId TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      courseOrOrganization TEXT,
      category TEXT NOT NULL,
      priority TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'todo',
      dueAt TEXT,
      dueLocalDate TEXT,
      duePrecision TEXT NOT NULL DEFAULT 'unknown',
      estimatedMinutes INTEGER NOT NULL DEFAULT 60,
      completedMinutes INTEGER NOT NULL DEFAULT 0,
      sourceNoticeId TEXT,
      sourceItemId TEXT,
      tagsJson TEXT NOT NULL DEFAULT '[]',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      FOREIGN KEY (profileId) REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_tasks_dueAt ON tasks(dueAt);
    CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
    CREATE INDEX IF NOT EXISTS idx_tasks_profile ON tasks(profileId);

    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      profileId TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      category TEXT NOT NULL,
      startAt TEXT NOT NULL,
      endAt TEXT NOT NULL,
      timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
      location TEXT,
      sourceNoticeId TEXT,
      locked INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'confirmed',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      FOREIGN KEY (profileId) REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_events_startAt ON events(startAt);
    CREATE INDEX IF NOT EXISTS idx_events_endAt ON events(endAt);

    CREATE TABLE IF NOT EXISTS notices (
      id TEXT PRIMARY KEY,
      profileId TEXT NOT NULL,
      inputType TEXT NOT NULL,
      fileLabel TEXT,
      rawText TEXT NOT NULL,
      contentHash TEXT NOT NULL,
      extractionMode TEXT NOT NULL,
      provider TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT 'draft',
      itemsJson TEXT NOT NULL DEFAULT '[]',
      warningsJson TEXT NOT NULL DEFAULT '[]',
      createdAt TEXT NOT NULL,
      FOREIGN KEY (profileId) REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS plans (
      id TEXT PRIMARY KEY,
      profileId TEXT NOT NULL,
      horizonStart TEXT NOT NULL,
      horizonEnd TEXT NOT NULL,
      timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
      inputRevision TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT 'preview',
      generatedAt TEXT NOT NULL,
      diagnosticJson TEXT NOT NULL DEFAULT '{}',
      FOREIGN KEY (profileId) REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS plan_sessions (
      id TEXT PRIMARY KEY,
      planId TEXT NOT NULL,
      taskId TEXT NOT NULL,
      taskTitle TEXT NOT NULL,
      courseOrOrganization TEXT,
      startAt TEXT NOT NULL,
      endAt TEXT NOT NULL,
      minutes INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'planned',
      locked INTEGER NOT NULL DEFAULT 0,
      explanation TEXT NOT NULL,
      FOREIGN KEY (planId) REFERENCES plans(id) ON DELETE CASCADE,
      FOREIGN KEY (taskId) REFERENCES tasks(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_startAt ON plan_sessions(startAt);
  `);

  console.log('Database migrations executed successfully.');
}

if (process.argv[1]?.endsWith('migrations.ts') || process.argv[1]?.endsWith('migrations.js')) {
  runMigrations();
}
