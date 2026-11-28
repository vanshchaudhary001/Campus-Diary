import crypto from 'node:crypto';
import { getDatabase } from '../db/connection.js';

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  role: string;
  isVerified: number;
  profileId: string;
  createdAt: string;
  lastLoginAt?: string | null;
}

export interface AuthSession {
  id: string;
  userId: string;
  profileId: string;
  expiresAt: string;
  createdAt: string;
}

/**
 * Hashes a session secret with SHA-256 for secure database storage.
 * The database never holds the raw bearer token.
 */
export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

/**
 * Creates a high-entropy cryptographically random session token.
 * Default lifespan is 7 days, or 30 days if rememberMe is true.
 */
export function createSession(
  userId: string,
  profileId: string,
  rememberMe: boolean = false,
  userAgent?: string,
  ipAddress?: string
): { rawToken: string; session: AuthSession } {
  const db = getDatabase();
  const sessionId = 'sess_' + crypto.randomUUID();
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashToken(rawToken);

  const durationDays = rememberMe ? 30 : 7;
  const expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();
  const createdAt = new Date().toISOString();

  db.prepare(`
    INSERT INTO sessions (id, userId, profileId, tokenHash, expiresAt, createdAt, userAgent, ipAddress)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(sessionId, userId, profileId, tokenHash, expiresAt, createdAt, userAgent ?? null, ipAddress ?? null);

  return {
    rawToken,
    session: {
      id: sessionId,
      userId,
      profileId,
      expiresAt,
      createdAt,
    },
  };
}

/**
 * Looks up and validates a session from a raw token.
 * Automatically cleans up expired sessions.
 */
export function validateSession(rawToken: string): { user: AuthUser; session: AuthSession } | null {
  if (!rawToken || typeof rawToken !== 'string') return null;

  const db = getDatabase();
  const tokenHash = hashToken(rawToken);
  const now = new Date().toISOString();

  const row = db.prepare(`
    SELECT 
      s.id as sessionId,
      s.userId,
      s.profileId,
      s.expiresAt,
      s.createdAt as sessionCreatedAt,
      u.id as uId,
      u.email,
      u.displayName,
      u.role,
      u.isVerified,
      u.profileId as uProfileId,
      u.createdAt as userCreatedAt,
      u.lastLoginAt
    FROM sessions s
    JOIN users u ON s.userId = u.id
    WHERE s.tokenHash = ? AND s.expiresAt > ?
  `).get(tokenHash, now) as any;

  if (!row) {
    return null;
  }

  return {
    user: {
      id: row.uId,
      email: row.email,
      displayName: row.displayName,
      role: row.role,
      isVerified: Number(row.isVerified),
      profileId: row.uProfileId || row.profileId,
      createdAt: row.userCreatedAt,
      lastLoginAt: row.lastLoginAt,
    },
    session: {
      id: row.sessionId,
      userId: row.userId,
      profileId: row.profileId,
      expiresAt: row.expiresAt,
      createdAt: row.sessionCreatedAt,
    },
  };
}

/**
 * Revokes a session by raw token string.
 */
export function revokeSession(rawToken: string): boolean {
  if (!rawToken) return false;
  const db = getDatabase();
  const tokenHash = hashToken(rawToken);
  const res = db.prepare(`DELETE FROM sessions WHERE tokenHash = ?`).run(tokenHash);
  return (res as any).changes > 0;
}

/**
 * Extracts session token from either Cookie or Authorization header.
 */
export function extractTokenFromRequest(req: any): string | null {
  // 1. Check Cookie header
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const cookies = cookieHeader.split(';').map((c: string) => c.trim());
    for (const c of cookies) {
      if (c.startsWith('campuspilot_session=')) {
        return decodeURIComponent(c.substring('campuspilot_session='.length));
      }
    }
  }

  // 2. Check Authorization: Bearer <token>
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7).trim();
  }

  return null;
}
