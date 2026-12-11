import type { Response } from 'express';
import { env } from '../config/env.js';

export const ACCESS_COOKIE = 'vh_access';
export const REFRESH_COOKIE = 'vh_refresh';

export function setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
  const base = {
    httpOnly: true,
    sameSite: 'lax' as const,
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
