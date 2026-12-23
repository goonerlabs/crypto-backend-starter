import { Router } from 'express';
import { requireAuth } from '../auth/middleware.js';
import type { Config } from '../config.js';

/**
 * Example protected routes showing where the @goonerlabs OSS packages plug in.
 * They are intentionally stubbed (HTTP 501) — wire them to your contracts and a
 * Redis-backed store for production.
 */
export function exampleRouter(config: Config): Router {
  const router = Router();

  // POST /mint — make minting idempotent so a retry never mints twice.
  //   import { createIdempotency } from '@goonerlabs/idempotency';
  //   const idem = createIdempotency({ store: redisStore, ttlMs: 86_400_000 });
  //   const tx = await idem.run(req.body.requestId, () => mintNft(req.session!.sub));
  router.post('/mint', requireAuth(config.JWT_SECRET), (req, res) => {
    res.status(501).json({
      error: 'not implemented',
      hint: 'wrap your mint in @goonerlabs/idempotency, keyed by a client requestId',
    });
  });

  // POST /airdrop/claim — drain-resistant claim limiting.
  //   import { createClaimGuard } from '@goonerlabs/claim-guard';
  //   const guard = createClaimGuard({ cooldownMs, maxPerWindow, windowMs, pool: { total } });
  //   const decision = await guard.claim(req.session!.sub, { amount });
  //   if (!decision.allowed) return res.status(429).json(decision);
  //   Then pay. If the payout surely failed: await guard.release(req.session!.sub, { amount });
  router.post('/airdrop/claim', requireAuth(config.JWT_SECRET), (req, res) => {
    res.status(501).json({
      error: 'not implemented',
      hint: 'reserve with claim() of @goonerlabs/claim-guard, then release() if the payout fails',
    });
  });

  return router;
}
