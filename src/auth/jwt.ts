import jwt from 'jsonwebtoken';
import { isChain, type Chain } from './chains.js';

// Pin the algorithm and bind issuer/audience so a token can't be forged with
// `alg:none`/HS-vs-RS confusion or replayed from another service sharing the secret.
const ALG = 'HS256' as const;
const ISSUER = 'crypto-backend-starter';
const AUDIENCE = 'crypto-backend-starter';

export interface SessionClaims {
  /** The authenticated wallet address. */
  sub: string;
  chain: Chain;
}

export function issueToken(claims: SessionClaims, secret: string, ttlSeconds: number): string {
  return jwt.sign(claims, secret, {
    algorithm: ALG,
    expiresIn: ttlSeconds,
    issuer: ISSUER,
    audience: AUDIENCE,
  });
}

export function verifyToken(token: string, secret: string): SessionClaims | null {
  try {
    const decoded = jwt.verify(token, secret, {
      algorithms: [ALG],
      issuer: ISSUER,
      audience: AUDIENCE,
    });
    if (typeof decoded === 'string') return null;
    const { sub, chain } = decoded;
    return typeof sub === 'string' && isChain(chain) ? { sub, chain } : null;
  } catch {
    return null; // forged, expired or malformed
  }
}
