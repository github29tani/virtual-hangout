import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { env } from '../config/env.js';
import type { User } from '@prisma/client';

export interface AccessTokenPayload {
  sub: string; // user id
  username: string;
  role: string;
}

export function signAccessToken(user: Pick<User, 'id' | 'username' | 'role'>): string {
  const payload: AccessTokenPayload = { sub: user.id, username: user.username, role: user.role };
  return jwt.sign(payload, env.jwtAccessSecret, { expiresIn: env.accessTokenTtlSec });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, env.jwtAccessSecret) as AccessTokenPayload;
}

/** Opaque refresh tokens: random bytes, stored hashed. */
export function generateRefreshToken(): { token: string; hash: string } {
  const token = crypto.randomBytes(48).toString('base64url');
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}
