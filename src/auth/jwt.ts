import jwt from 'jsonwebtoken';
import type { Chain } from './verify.js';

export interface SessionClaims {
  /** The authenticated wallet address. */
  sub: string;
  chain: Chain;
}

export function issueToken(claims: SessionClaims, secret: string, ttlSeconds: number): string {
  return jwt.sign(claims, secret, { expiresIn: ttlSeconds });
}

export function verifyToken(token: string, secret: string): SessionClaims | null {
  try {
    const decoded = jwt.verify(token, secret);
    if (typeof decoded === 'string') return null;
    const sub = (decoded as { sub?: unknown }).sub;
    const chain = (decoded as { chain?: unknown }).chain;
    if (typeof sub !== 'string' || (chain !== 'evm' && chain !== 'algorand')) {
      return null;
    }
    return { sub, chain };
  } catch {
    return null;
  }
}
