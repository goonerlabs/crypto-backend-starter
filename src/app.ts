import express, { type Express } from 'express';
import type { Config } from './config.js';
import { MemoryNonceStore, type NonceStore } from './auth/nonce.js';
import { authRouter } from './auth/routes.js';
import { errorHandler } from './http/error-handler.js';
import { meRouter } from './routes/me.js';
import { exampleRouter } from './routes/examples.js';

export function createApp(
  config: Config,
  nonces: NonceStore = new MemoryNonceStore(config.NONCE_TTL_MS),
): Express {
  const app = express();
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ ok: true });
  });
  app.use('/auth', authRouter(config, nonces));
  app.use('/', meRouter(config));
  app.use('/', exampleRouter(config));
  app.use(errorHandler);

  return app;
}
