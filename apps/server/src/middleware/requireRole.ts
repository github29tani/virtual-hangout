import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../utils/httpError.js';
import type { AuthedRequest } from './authenticate.js';

const ROLE_RANK: Record<string, number> = { USER: 0, MODERATOR: 1, ADMIN: 2 };

export function requireRole(minRole: 'MODERATOR' | 'ADMIN') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const user = (req as AuthedRequest).user;
    if (!user) {
      next(HttpError.unauthorized());
      return;
    }
    if ((ROLE_RANK[user.role] ?? 0) < ROLE_RANK[minRole]) {
      next(HttpError.forbidden(`Requires ${minRole} role`));
      return;
    }
    next();
  };
}
