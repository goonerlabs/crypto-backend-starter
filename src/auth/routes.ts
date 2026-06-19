import { Router } from 'express';
import { z } from 'zod';
import { isAddress } from 'viem';
import algosdk from 'algosdk';
import type { Config } from '../config.js';
import { buildChallenge, type NonceStore } from './nonce.js';
import { verifySignature } from './verify.js';
import { issueToken } from './jwt.js';

const addressValidForChain = (d: { chain: 'evm' | 'algorand'; address: string }): boolean =>
  d.chain === 'evm' ? isAddress(d.address) : algosdk.isValidAddress(d.address);

const baseChallenge = z.object({
  chain: z.enum(['evm', 'algorand']),
  address: z.string().min(1),
});
const baseVerify = baseChallenge.extend({
  signature: z.string().min(1),
  nonce: z.string().min(1),
});

// Reject addresses that aren't well-formed for the named chain. Besides being
// correct, this stops an unauthenticated caller from allocating nonce-store
// entries with unlimited junk addresses.
const challengeSchema = baseChallenge.refine(addressValidForChain, {
  message: 'address is not valid for the given chain',
  path: ['address'],
});
const verifySchema = baseVerify.refine(addressValidForChain, {
  message: 'address is not valid for the given chain',
  path: ['address'],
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
    try {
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
    } catch {
      res.status(500).json({ error: 'internal error during verification' });
    }
  });

  return router;
}
