import { Router } from 'express';
import { requireAuth } from '../auth/middleware.js';
import type { Config } from '../config.js';

export function meRouter(config: Config): Router {
  const router = Router();
  router.get('/me', requireAuth(config.JWT_SECRET), (req, res) => {
    res.json({ address: req.session?.sub, chain: req.session?.chain });
  });
  return router;
}
