import rateLimit from 'express-rate-limit';
import type { RequestHandler } from 'express';

const isTest = process.env.NODE_ENV === 'test';

/** No-op middleware used in test mode instead of rate limiters. */
const noopLimiter: RequestHandler = (_req, _res, next) => next();

/** Strict limiter for credential-bearing endpoints. */
export const authLimiter: RequestHandler = isTest
  ? noopLimiter
  : rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 20,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { success: false, error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts, try again later' } },
    });

/** Looser limiter for general write operations. */
export const writeLimiter: RequestHandler = isTest
  ? noopLimiter
  : rateLimit({
      windowMs: 60 * 1000,
      limit: 60,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { success: false, error: { code: 'TOO_MANY_REQUESTS', message: 'Slow down' } },
    });

/** Password reset request limiter (prevents token enumeration). */
export const forgotPasswordLimiter: RequestHandler = isTest
  ? noopLimiter
  : rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 5,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { success: false, error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts, try again later' } },
    });
