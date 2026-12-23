import type { NextFunction, Request, RequestHandler, Response } from 'express';

/** Express 4 ignores a rejected handler, and the client then waits forever. */
export function asyncHandler(
  handler: (req: Request, res: Response) => Promise<void>,
): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(next);
  };
}
