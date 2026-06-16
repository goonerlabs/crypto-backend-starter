import type { Request, Response, NextFunction } from 'express';
import { verifyToken, type SessionClaims } from './jwt.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      session?: SessionClaims;
    }
  }
}

/** Express middleware that requires a valid `Authorization: Bearer <jwt>` header. */
export function requireAuth(secret: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const header = req.headers.authorization;
    const token = header && header.startsWith('Bearer ') ? header.slice(7) : undefined;
    if (!token) {
      res.status(401).json({ error: 'missing bearer token' });
      return;
    }
    const claims = verifyToken(token, secret);
    if (!claims) {
      res.status(401).json({ error: 'invalid or expired token' });
      return;
    }
    req.session = claims;
    next();
  };
}
