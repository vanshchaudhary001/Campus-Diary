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
      sourceItemId TEXT,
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

    CREATE TABLE IF NOT EXISTS focus_sessions (
      id TEXT PRIMARY KEY,
      profileId TEXT NOT NULL,
      taskId TEXT NOT NULL,
      taskTitle TEXT NOT NULL,
      minutesSpent INTEGER NOT NULL,
      completedAt TEXT NOT NULL,
      notes TEXT,
      FOREIGN KEY (profileId) REFERENCES profiles(id) ON DELETE CASCADE,
      FOREIGN KEY (taskId) REFERENCES tasks(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      passwordHash TEXT NOT NULL,
      passwordSalt TEXT NOT NULL,
      displayName TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'student',
      isVerified INTEGER NOT NULL DEFAULT 1,
      profileId TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      lastLoginAt TEXT,
      FOREIGN KEY (profileId) REFERENCES profiles(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      profileId TEXT NOT NULL,
      tokenHash TEXT NOT NULL UNIQUE,
      expiresAt TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      userAgent TEXT,
      ipAddress TEXT,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_tokenHash ON sessions(tokenHash);
    CREATE INDEX IF NOT EXISTS idx_sessions_expiresAt ON sessions(expiresAt);

    CREATE TABLE IF NOT EXISTS auth_tokens (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      tokenHash TEXT NOT NULL UNIQUE,
      type TEXT NOT NULL,
      expiresAt TEXT NOT NULL,
      usedAt TEXT,
      createdAt TEXT NOT NULL,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_auth_tokens_tokenHash ON auth_tokens(tokenHash);
  `);

  // --- Additive schema evolution (safe on an existing database) ---
  addColumnIfMissing(db, 'notices', 'model', 'TEXT');
  addColumnIfMissing(db, 'notices', 'confirmedAt', 'TEXT');
  addColumnIfMissing(db, 'notices', 'savedJson', 'TEXT');
  addColumnIfMissing(db, 'notices', 'sourceDeletedAt', 'TEXT');
  addColumnIfMissing(db, 'plans', 'appliedAt', 'TEXT');
  addColumnIfMissing(db, 'plans', 'sessionsJson', "TEXT NOT NULL DEFAULT '[]'");
  addColumnIfMissing(db, 'plans', 'summaryJson', "TEXT NOT NULL DEFAULT '{}'");
  addColumnIfMissing(db, 'plans', 'horizonDays', 'INTEGER NOT NULL DEFAULT 7');
  addColumnIfMissing(db, 'events', 'sourceItemId', 'TEXT');
  addColumnIfMissing(db, 'plans', 'diagnosticJson', "TEXT NOT NULL DEFAULT '{}'");
  addColumnIfMissing(db, 'plan_sessions', 'completedAt', 'TEXT');

  console.log('Database migrations executed successfully.');
}

/**
 * Adds a column only when it is missing. CREATE TABLE IF NOT EXISTS does not
 * evolve an existing database, so every additive change goes through here.
 */
function addColumnIfMissing(
  db: ReturnType<typeof getDatabase>,
  table: string,
  column: string,
  definition: string
): void {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!columns.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

if (process.argv[1]?.endsWith('migrations.ts') || process.argv[1]?.endsWith('migrations.js')) {
  runMigrations();
}
