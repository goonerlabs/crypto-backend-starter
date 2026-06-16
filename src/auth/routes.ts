import { Router } from 'express';
import { z } from 'zod';
import type { Config } from '../config.js';
import { buildChallenge, type NonceStore } from './nonce.js';
import { verifySignature } from './verify.js';
import { issueToken } from './jwt.js';

const challengeSchema = z.object({
  chain: z.enum(['evm', 'algorand']),
  address: z.string().min(1),
});

const verifySchema = challengeSchema.extend({
  signature: z.string().min(1),
  nonce: z.string().min(1),
});

export function authRouter(config: Config, nonces: NonceStore): Router {
  const router = Router();

  // 1. Client asks for a challenge to sign.
  router.post('/challenge', async (req, res) => {
    const parsed = challengeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'invalid body', details: parsed.error.flatten() });
      return;
    }
    const { address } = parsed.data;
    const nonce = await nonces.issue(address);
    res.json({ nonce, message: buildChallenge(config.APP_NAME, address, nonce) });
  });

  // 2. Client returns the signature; on success we mint a JWT session.
  router.post('/verify', async (req, res) => {
    const parsed = verifySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'invalid body', details: parsed.error.flatten() });
      return;
    }
    const { chain, address, signature, nonce } = parsed.data;

    const fresh = await nonces.consume(address, nonce);
    if (!fresh) {
      res.status(401).json({ error: 'invalid or expired nonce' });
      return;
    }

    const message = buildChallenge(config.APP_NAME, address, nonce);
    const valid = await verifySignature(chain, address, message, signature);
    if (!valid) {
      res.status(401).json({ error: 'signature verification failed' });
      return;
    }

    const token = issueToken({ sub: address, chain }, config.JWT_SECRET, config.JWT_TTL_SECONDS);
    res.json({ token, address, chain });
  });

  return router;
}
