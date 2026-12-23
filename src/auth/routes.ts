import { Router } from 'express';
import { z } from 'zod';
import type { Config } from '../config.js';
import { asyncHandler } from '../http/async-handler.js';
import { CHAINS, CHAIN_NAMES } from './chains.js';
import { issueToken } from './jwt.js';
import { buildChallenge, type NonceStore } from './nonce.js';

/** A valid address for the named chain, in its canonical spelling. */
const walletSchema = z
  .object({ chain: z.enum(CHAIN_NAMES), address: z.string() })
  .refine(({ chain, address }) => CHAINS[chain].isValidAddress(address), {
    message: 'address is not valid for the given chain',
    path: ['address'],
  })
  .transform(({ chain, address }) => ({
    chain,
    address: CHAINS[chain].canonicalAddress(address),
  }));

const proofSchema = z.object({ signature: z.string().min(1), nonce: z.string().min(1) });
const signedWalletSchema = walletSchema.and(proofSchema);

export function authRouter(config: Config, nonces: NonceStore): Router {
  const router = Router();

  router.post(
    '/challenge',
    asyncHandler(async (req, res) => {
      const parsed = walletSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'invalid body', details: parsed.error.flatten() });
        return;
      }
      const { address } = parsed.data;
      const nonce = await nonces.issue(address);
      res.json({ nonce, message: buildChallenge(config.APP_NAME, address, nonce) });
    }),
  );

  router.post(
    '/verify',
    asyncHandler(async (req, res) => {
      const parsed = signedWalletSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'invalid body', details: parsed.error.flatten() });
        return;
      }
      const { chain, address, signature, nonce } = parsed.data;

      if (!(await nonces.consume(address, nonce))) {
        res.status(401).json({ error: 'invalid or expired nonce' });
        return;
      }
      const message = buildChallenge(config.APP_NAME, address, nonce);
      if (!(await CHAINS[chain].verify(address, message, signature))) {
        res.status(401).json({ error: 'signature verification failed' });
        return;
      }

      const token = issueToken({ sub: address, chain }, config.JWT_SECRET, config.JWT_TTL_SECONDS);
      res.json({ token, address, chain });
    }),
  );

  return router;
}
