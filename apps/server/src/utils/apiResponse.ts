import type { Response } from 'express';

/**
 * Consistent API envelope: { success, data } or { success, error: { code, message, details } }
 */
export function ok(res: Response, data: unknown, status = 200): Response {
  return res.status(status).json({ success: true, data });
}

export function created(res: Response, data: unknown): Response {
  return ok(res, data, 201);
}
