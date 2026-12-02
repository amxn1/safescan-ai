import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation failed',
      details: err.flatten().fieldErrors,
    });
    return;
  }

  const status =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status: number }).status)
      : 500;

  const message =
    err instanceof Error ? err.message : 'An unexpected internal error occurred.';

  if (status >= 500) {
    console.error('[Error]', err);
  }

  res.status(status).json({ error: message });
}
