import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import type { Config } from './config.js';
import { MemoryNonceStore } from './auth/nonce.js';
import { authRouter } from './auth/routes.js';
import { meRouter } from './routes/me.js';
import { exampleRouter } from './routes/examples.js';

export function createApp(config: Config): Express {
  const app = express();
  app.use(express.json());

  const nonces = new MemoryNonceStore(config.NONCE_TTL_MS);

  app.get('/health', (_req, res) => {
    res.json({ ok: true });
  });
  app.use('/auth', authRouter(config, nonces));
  app.use('/', meRouter(config));
  app.use('/', exampleRouter(config));

  // Final error handler.
  app.use((_err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    res.status(500).json({ error: 'internal error' });
  });

  return app;
}
