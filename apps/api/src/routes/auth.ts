import { Router, Request, Response } from 'express';
import crypto from 'node:crypto';
import { getDatabase } from '../db/connection.js';
import { hashPassword, verifyPassword } from '../auth/passwords.js';
import {
  createSession,
  revokeSession,
  extractTokenFromRequest,
  validateSession,
  hashToken,
} from '../auth/sessions.js';
import { ensureDemoUser } from '../db/seedDemo.js';

export const authRouter = Router();

function setSessionCookie(req: Request, res: Response, token: string, rememberMe: boolean = false) {
  const maxAge = (rememberMe ? 30 : 7) * 24 * 60 * 60 * 1000;
  // Set Secure only when requested over HTTPS to prevent modern browsers discarding cookies on localhost
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const cookieFlags = [
    `campuspilot_session=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(maxAge / 1000)}`,
    isHttps ? 'Secure' : '',
  ].filter(Boolean).join('; ');

  res.setHeader('Set-Cookie', cookieFlags);
}

function clearSessionCookie(res: Response) {
  res.setHeader('Set-Cookie', 'campuspilot_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
}

/**
 * POST /api/v1/auth/register
 */
authRouter.post('/register', async (req: Request, res: Response) => {
  try {
    const { email, password, displayName, university, semester } = req.body ?? {};

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return res.status(400).json({ error: { code: 'INVALID_EMAIL', message: 'A valid university email address is required.' } });
    }
    if (!password || typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: { code: 'WEAK_PASSWORD', message: 'Password must be at least 8 characters long.' } });
    }
    if (!displayName || typeof displayName !== 'string' || displayName.trim().length === 0) {
      return res.status(400).json({ error: { code: 'INVALID_NAME', message: 'Display name is required.' } });
    }

    const db = getDatabase();
    const cleanEmail = email.trim().toLowerCase();

    // Check existing
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (existing) {
      return res.status(409).json({ error: { code: 'EMAIL_EXISTS', message: 'An account with this email already exists.' } });
    }

    const userId = 'usr_' + crypto.randomUUID();
    const profileId = 'prof_' + crypto.randomUUID();
    const now = new Date().toISOString();

    // 1. Create Profile with default availability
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
    `).run(profileId, displayName.trim(), defaultAvailability, now, now);

    // 2. Hash password & insert user
    const { hash, salt } = await hashPassword(password);
    db.prepare(`
      INSERT INTO users (
        id, email, passwordHash, passwordSalt, displayName, role, isVerified, profileId, createdAt, updatedAt, lastLoginAt
      ) VALUES (?, ?, ?, ?, ?, 'student', 1, ?, ?, ?, ?)
    `).run(userId, cleanEmail, hash, salt, displayName.trim(), profileId, now, now, now);

    // 3. Create Session
    const userAgent = req.headers['user-agent'];
    const ip = req.ip;
    const { rawToken } = createSession(userId, profileId, false, userAgent, ip);

    setSessionCookie(req, res, rawToken, false);

    return res.status(201).json({
      user: {
        id: userId,
        email: cleanEmail,
        displayName: displayName.trim(),
        role: 'student',
        profileId,
      },
      token: rawToken,
    });
  } catch (err: any) {
    console.error('Registration error:', err);
    return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to create student account.' } });
  }
});

/**
 * POST /api/v1/auth/login
 */
authRouter.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password, rememberMe } = req.body ?? {};

    if (!email || !password) {
      return res.status(400).json({ error: { code: 'MISSING_CREDENTIALS', message: 'Email and password are required.' } });
    }

    const db = getDatabase();
    const cleanEmail = String(email).trim().toLowerCase();

    const user = db.prepare(`
      SELECT id, email, passwordHash, passwordSalt, displayName, role, isVerified, profileId
      FROM users WHERE email = ?
    `).get(cleanEmail) as any;

    if (!user) {
      return res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' } });
    }

    const isValid = await verifyPassword(password, user.passwordHash, user.passwordSalt);
    if (!isValid) {
      return res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' } });
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE users SET lastLoginAt = ? WHERE id = ?').run(now, user.id);

    const { rawToken } = createSession(user.id, user.profileId, Boolean(rememberMe), req.headers['user-agent'], req.ip);
    setSessionCookie(req, res, rawToken, Boolean(rememberMe));

    return res.json({
      user: {
        id: user.id,
        email: user.email,
        displayName: user.displayName,
        role: user.role,
        profileId: user.profileId,
      },
      token: rawToken,
    });
  } catch (err: any) {
    console.error('Login error:', err);
    return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Authentication failed.' } });
  }
});

/**
 * POST /api/v1/auth/logout
 */
authRouter.post('/logout', (req: Request, res: Response) => {
  const token = extractTokenFromRequest(req);
  if (token) {
    revokeSession(token);
  }
  clearSessionCookie(res);
  return res.json({ ok: true, message: 'Successfully signed out.' });
});

/**
 * GET /api/v1/auth/me
 */
authRouter.get('/me', (req: Request, res: Response) => {
  const token = extractTokenFromRequest(req);
  if (!token) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'No active session found.' } });
  }

  const auth = validateSession(token);
  if (!auth) {
    clearSessionCookie(res);
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Session expired or invalid.' } });
  }

  const db = getDatabase();
  const profile = db.prepare('SELECT * FROM profiles WHERE id = ?').get(auth.user.profileId);

  return res.json({
    user: auth.user,
    profile,
  });
});

/**
 * POST /api/v1/auth/demo
 * Instant 1-click sandbox access as Demo Student (Aarav Sharma)
 */
authRouter.post('/demo', async (req: Request, res: Response) => {
  try {
    const demoUser = await ensureDemoUser();
    const { rawToken } = createSession(demoUser.id, demoUser.profileId, true, req.headers['user-agent'], req.ip);
    setSessionCookie(req, res, rawToken, true);

    return res.json({
      user: {
        id: demoUser.id,
        email: demoUser.email,
        displayName: demoUser.displayName,
        role: demoUser.role,
        profileId: demoUser.profileId,
      },
      token: rawToken,
      message: 'Signed in as Demo Student (Aarav Sharma)',
    });
  } catch (err: any) {
    console.error('Demo auth error:', err);
    return res.status(500).json({ error: { code: 'DEMO_ERROR', message: 'Could not initialize demo sandbox.' } });
  }
});

/**
 * POST /api/v1/auth/forgot-password
 */
authRouter.post('/forgot-password', (req: Request, res: Response) => {
  const { email } = req.body ?? {};
  if (!email || typeof email !== 'string') {
    return res.status(400).json({ error: { code: 'INVALID_EMAIL', message: 'Email is required.' } });
  }

  const db = getDatabase();
  const cleanEmail = email.trim().toLowerCase();
  const user = db.prepare('SELECT id, email FROM users WHERE email = ?').get(cleanEmail) as any;

  // We always return success to prevent email enumeration, but generate a reset token if found
  if (user) {
    const resetId = 'rst_' + crypto.randomUUID();
    const rawResetToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = hashToken(rawResetToken);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO auth_tokens (id, userId, tokenHash, type, expiresAt, createdAt)
      VALUES (?, ?, ?, 'password_reset', ?, ?)
    `).run(resetId, user.id, tokenHash, expiresAt, now);

    const response: Record<string, unknown> = {
      ok: true,
      message: 'If an account exists with that email, password reset instructions have been generated.',
    };
    // Local development has no mail transport, so expose the test link only
    // there. Production responses never disclose a password-reset token.
    if (process.env.NODE_ENV !== 'production') {
      response.simulatedResetUrl = `/reset-password?token=${rawResetToken}`;
      response.token = rawResetToken;
    }
    return res.json(response);
  }

  return res.json({
    ok: true,
    message: 'If an account exists with that email, password reset instructions have been generated.',
  });
});

/**
 * POST /api/v1/auth/reset-password
 */
authRouter.post('/reset-password', async (req: Request, res: Response) => {
  try {
    const { token, newPassword } = req.body ?? {};
    if (!token || typeof token !== 'string') {
      return res.status(400).json({ error: { code: 'INVALID_TOKEN', message: 'Reset token is required.' } });
    }
    if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 8) {
      return res.status(400).json({ error: { code: 'WEAK_PASSWORD', message: 'New password must be at least 8 characters long.' } });
    }

    const db = getDatabase();
    const tokenHash = hashToken(token);
    const now = new Date().toISOString();

    const record = db.prepare(`
      SELECT id, userId, expiresAt, usedAt
      FROM auth_tokens
      WHERE tokenHash = ? AND type = 'password_reset'
    `).get(tokenHash) as any;

    if (!record || record.usedAt || record.expiresAt < now) {
      return res.status(400).json({ error: { code: 'EXPIRED_TOKEN', message: 'Reset token is invalid or has expired.' } });
    }

    const { hash, salt } = await hashPassword(newPassword);
    db.prepare(`
      UPDATE users SET passwordHash = ?, passwordSalt = ?, updatedAt = ? WHERE id = ?
    `).run(hash, salt, now, record.userId);

    db.prepare('UPDATE auth_tokens SET usedAt = ? WHERE id = ?').run(now, record.id);
    db.prepare('DELETE FROM sessions WHERE userId = ?').run(record.userId);

    return res.json({ ok: true, message: 'Password updated successfully. You can now sign in with your new password.' });
  } catch (err: any) {
    console.error('Reset password error:', err);
    return res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to reset password.' } });
  }
});
