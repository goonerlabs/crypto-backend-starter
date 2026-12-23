import type { ErrorRequestHandler } from 'express';

/** Errors of the body parser carry a 4xx status. All others are our fault. */
export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  const status: unknown = error?.status;
  if (typeof status === 'number' && status >= 400 && status < 500) {
    res.status(status).json({ error: 'invalid request' });
    return;
  }
  console.error('[request failed]', error);
  res.status(500).json({ error: 'internal error' });
};
