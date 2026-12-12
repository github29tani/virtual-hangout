import type { Response } from 'express';
import { env } from '../config/env.js';

export const ACCESS_COOKIE = 'vh_access';
export const REFRESH_COOKIE = 'vh_refresh';

export function setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
  const base = {
    httpOnly: true,
    // 'none' in production so the SPA can be hosted on a different origin
    // (e.g. Netlify) than the API; Secure is already set when isProd.
    sameSite: (env.isProd ? 'none' : 'lax') as 'none' | 'lax',
    secure: env.isProd,
    path: '/',
  };
  res.cookie(ACCESS_COOKIE, accessToken, { ...base, maxAge: env.accessTokenTtlSec * 1000 });
  res.cookie(REFRESH_COOKIE, refreshToken, {
    ...base,
    maxAge: env.refreshTokenTtlSec * 1000,
    path: '/api/v1/auth', // refresh cookie only ever used by auth endpoints
  });
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie(ACCESS_COOKIE, { path: '/' });
  res.clearCookie(REFRESH_COOKIE, { path: '/api/v1/auth' });
}
