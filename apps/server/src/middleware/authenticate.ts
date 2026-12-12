import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { verifyAccessToken } from '../services/tokenService.js';
import { HttpError } from '../utils/httpError.js';
import { ACCESS_COOKIE } from '../utils/cookies.js';
import { prisma } from '../database/prisma.js';

export interface AuthedRequest extends Request {
  user?: {
    id: string;
    username: string;
    role: string;
    email: string;
    status: string;
  };
}

/**
 * Reads the access token from the httpOnly cookie (or Authorization header),
 * verifies it, and loads the user. Sets req.user. Never trusts a
 * client-supplied user id.
 */
export async function authenticate(req: AuthedRequest, _res: Response, next: NextFunction): Promise<void> {
  try {
    const header = req.headers.authorization;
    const token =
      header?.startsWith('Bearer ') ? header.slice(7) : (req.cookies?.[ACCESS_COOKIE] as string | undefined);
    if (!token) throw HttpError.unauthorized();

    let payload: ReturnType<typeof verifyAccessToken>;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw HttpError.unauthorized('Invalid or expired token');
    }
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) throw HttpError.unauthorized('Account no longer exists');
    if (user.status !== 'ACTIVE') throw HttpError.forbidden(`Account is ${user.status.toLowerCase()}`);

    req.user = { id: user.id, username: user.username, role: user.role, email: user.email, status: user.status };
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(HttpError.unauthorized());
    return;
  }
  next();
}
