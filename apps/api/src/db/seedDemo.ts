import crypto from 'node:crypto';
import { getDatabase } from './connection.js';
import { hashPassword } from '../auth/passwords.js';

export const DEMO_USER_EMAIL = 'demo@campus.edu';
export const DEMO_USER_NAME = 'Aarav Sharma';
export const DEMO_PROFILE_ID = 'student-default-profile';

/**
 * Ensures that the standard demo student account exists in the database.
 * If missing, inserts the profile, user credentials, and sample academic schedule.
 */
export async function ensureDemoUser(): Promise<{
  id: string;
  email: string;
  displayName: string;
  role: string;
  profileId: string;
  setupPassword?: string;
}> {
  const db = getDatabase();
  const existingUser = db.prepare('SELECT id, email, displayName, role, profileId FROM users WHERE email = ?').get(DEMO_USER_EMAIL) as any;

  if (existingUser) {
    return existingUser;
  }

  const now = new Date().toISOString();
  const userId = 'usr_demo_aarav_sharma';

  // Ensure demo profile exists
  const existingProfile = db.prepare('SELECT id FROM profiles WHERE id = ?').get(DEMO_PROFILE_ID);
  if (!existingProfile) {
    const defaultAvailability = JSON.stringify(
      Array.from({ length: 7 }, (_, dayOfWeek) => ({
        dayOfWeek,
        enabled: true,
        windows: [
          { startHour: 9, startMinute: 0, endHour: 13, endMinute: 0 },
          { startHour: 14, startMinute: 0, endHour: 20, endMinute: 0 },
        ],
      }))
    );

    db.prepare(`
      INSERT INTO profiles (
        id, displayName, timezone, availabilityJson, minChunkMinutes, maxChunkMinutes,
        breakMinutes, maxDailyFocusedMinutes, quietHoursStart, quietHoursEnd, createdAt, updatedAt
      ) VALUES (?, ?, 'Asia/Kolkata', ?, 30, 60, 10, 180, '23:00', '07:00', ?, ?)
    `).run(DEMO_PROFILE_ID, DEMO_USER_NAME, defaultAvailability, now, now);
  }

  // Generate a one-time local password. The public demo button signs into the
  // isolated sandbox directly, so there is no shared password in source/docs.
  const setupPassword = crypto.randomBytes(24).toString('base64url');
  const { hash, salt } = await hashPassword(setupPassword);
  db.prepare(`
    INSERT INTO users (
      id, email, passwordHash, passwordSalt, displayName, role, isVerified, profileId, createdAt, updatedAt, lastLoginAt
    ) VALUES (?, ?, ?, ?, ?, 'demo', 1, ?, ?, ?, ?)
  `).run(userId, DEMO_USER_EMAIL, hash, salt, DEMO_USER_NAME, DEMO_PROFILE_ID, now, now, now);

  return {
    id: userId,
    email: DEMO_USER_EMAIL,
    displayName: DEMO_USER_NAME,
    role: 'demo',
    profileId: DEMO_PROFILE_ID,
    setupPassword,
  };
}

/**
 * CLI runner for npm run seed:demo
 */
export async function seedDemoDatabase(): Promise<void> {
  const { runMigrations } = await import('./migrations.js');
  runMigrations();

  const user = await ensureDemoUser();
  console.log('====================================================');
  console.log(' Campus Diary — Demo Account Seeded');
  console.log('====================================================');
  console.log(` Email:        ${user.email}`);
  if (user.setupPassword) {
    console.log(` Password:     ${user.setupPassword}`);
    console.log(' Save this one-time credential now; it will not be shown again.');
  } else {
    console.log(' This account already exists; its password is not displayed.');
    console.log(' Use the Demo Sandbox button to enter the isolated sample workspace.');
  }
  console.log(` Student:      ${user.displayName} (Computer Science, Sem 6)`);
  console.log(` Profile ID:   ${user.profileId}`);
  console.log('====================================================');
}

if (process.argv[1]?.endsWith('seedDemo.ts') || process.argv[1]?.endsWith('seedDemo.js')) {
  seedDemoDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Failed to seed demo account:', err);
      process.exit(1);
    });
}
