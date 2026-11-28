import { Request, Response, NextFunction } from 'express';
import { extractTokenFromRequest, validateSession, AuthUser } from './sessions.js';

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      profileId?: string;
    }
  }
}

/** Resolve a session when present. Private routers enforce authentication separately. */
export function authMiddleware(req: Request, _res: Response, next: NextFunction) {
  const origin = req.get('origin');
  const unsafeMethod = !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase());
  if (unsafeMethod && origin) {
    const allowedOrigins = new Set(
      (process.env.ALLOWED_ORIGINS ?? 'http://localhost:4000,http://127.0.0.1:4000,http://localhost:5173,http://127.0.0.1:5173')
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean)
    );
    let sameHost = false;
    try {
      sameHost = new URL(origin).host === req.get('host');
    } catch {
      sameHost = false;
    }

    if (!sameHost && !allowedOrigins.has(origin)) {
      return _res.status(403).json({
        error: { code: 'INVALID_ORIGIN', message: 'This request origin is not allowed.' },
      });
    }
  }

  if (unsafeMethod && req.get('sec-fetch-site') === 'cross-site') {
    return _res.status(403).json({
      error: { code: 'CROSS_SITE_REQUEST', message: 'Cross-site state changes are not allowed.' },
    });
  }

  const token = extractTokenFromRequest(req);
  if (token) {
    const auth = validateSession(token);
    if (auth) {
      req.user = auth.user;
      req.profileId = auth.user.profileId;
      return next();
    }
  }

  // Never derive tenant scope from a caller-controlled header or a shared default.
  // Unauthenticated requests have no profile context and private routers reject them.
  req.profileId = undefined;
  next();
}

/**
 * Middleware requiring authenticated user.
 */
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required. Please sign in or use the demo sandbox.',
      },
    });
  }
  next();
}
