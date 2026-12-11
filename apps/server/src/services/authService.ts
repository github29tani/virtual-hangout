import argon2 from 'argon2';
import crypto from 'node:crypto';
import { prisma } from '../database/prisma.js';
import { HttpError } from '../utils/httpError.js';
import { env } from '../config/env.js';
import {
  generateRefreshToken,
  hashToken,
  signAccessToken,
  type AccessTokenPayload,
} from './tokenService.js';
import type { User } from '@prisma/client';

export type SafeUser = Omit<User, 'passwordHash'>;

export function toSafeUser(user: User): SafeUser {
  // never expose passwordHash or refresh material
  const { passwordHash: _omit, ...safe } = user;
  return safe;
}

export async function hashPassword(plain: string): Promise<string> {
  return argon2.hash(plain, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
}

export interface RegisterArgs {
  fullName: string;
  username: string;
  email: string;
  password: string;
}

export async function registerUser({ fullName, username, email, password }: RegisterArgs): Promise<User> {
  const existing = await prisma.user.findFirst({
    where: { OR: [{ username }, { email }] },
    select: { username: true, email: true },
  });
  if (existing) {
    if (existing.username === username) throw HttpError.conflict('Username is already taken');
    throw HttpError.conflict('An account with that email already exists');
  }

  const passwordHash = await hashPassword(password);
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        username,
        email,
        passwordHash,
        displayName: fullName,
      },
    });
    await tx.userProfile.create({ data: { userId: user.id } });
    await tx.userSettings.create({ data: { userId: user.id } });
    return user;
  });
}

export async function loginUser(identifier: string, password: string): Promise<User> {
  const isEmail = identifier.includes('@');
  const user = await prisma.user.findUnique({ where: isEmail ? { email: identifier } : { username: identifier } });
  if (!user) throw HttpError.unauthorized('Invalid credentials');
  const valid = await argon2.verify(user.passwordHash, password).catch(() => false);
  if (!valid) throw HttpError.unauthorized('Invalid credentials');
  if (user.status !== 'ACTIVE') throw HttpError.forbidden(`Account is ${user.status.toLowerCase()}`);
  return user;
}

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  sessionId: string;
}

export async function issueSession(user: User): Promise<SessionTokens> {
  const accessToken = signAccessToken(user);
  const { token, hash } = generateRefreshToken();
  const expiresAt = new Date(Date.now() + env.refreshTokenTtlSec * 1000);
  const session = await prisma.session.create({
    data: { userId: user.id, refreshTokenHash: hash, expiresAt },
  });
  return { accessToken, refreshToken: token, sessionId: session.id };
}

/** Rotate: verify + revoke old refresh session, issue a fresh one. */
export async function rotateSession(refreshToken: string, userRole: string): Promise<SessionTokens & { user: User }> {
  const hash = hashToken(refreshToken);
  const session = await prisma.session.findUnique({ where: { refreshTokenHash: hash }, include: { user: true } });
  if (!session) throw HttpError.unauthorized('Invalid session');
  if (session.revokedAt) {
    // Reuse of a rotated token: revoke all of this user's sessions.
    await prisma.session.updateMany({
      where: { userId: session.userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw HttpError.unauthorized('Session was revoked');
  }
  if (session.expiresAt < new Date()) throw HttpError.unauthorized('Session expired');

  const user = session.user;
  if (user.status !== 'ACTIVE') throw HttpError.forbidden(`Account is ${user.status.toLowerCase()}`);

  await prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
  const tokens = await issueSession(user);
  return { ...tokens, user };
}

export async function revokeSession(refreshToken: string | undefined, userId?: string): Promise<void> {
  if (refreshToken) {
    const hash = hashToken(refreshToken);
    await prisma.session.updateMany({
      where: { refreshTokenHash: hash, ...(userId ? { userId } : {}) },
      data: { revokedAt: new Date() },
    });
    return;
  }
  if (userId) {
    // logout-all style safety: only revoke when a token is present normally; here no-op
    return;
  }
}

export async function revokeAllSessions(userId: string): Promise<void> {
  await prisma.session.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

export interface ForgotPasswordResult {
  sent: boolean;
  /** Only populated in development mode (no email provider) so the flow is testable. */
  devToken?: string;
}

export async function createPasswordReset(email: string): Promise<ForgotPasswordResult> {
  const user = await prisma.user.findUnique({ where: { email } });
  // Do not reveal whether the account exists.
  if (!user) return { sent: false };

  const token = crypto.randomBytes(32).toString('base64url');
  await prisma.passwordReset.create({
    data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + RESET_TTL_MS) },
  });

  const { sendEmail } = await import('./emailService.js');
  const delivered = await sendEmail(
    user.email,
    'Virtual Hangout password reset',
    `Reset your password with this token: ${token}\nIt expires in 1 hour.`,
  );
  if (delivered) return { sent: true };
  if (env.nodeEnv === 'development' || env.nodeEnv === 'test') {
    return { sent: false, devToken: token };
  }
  return { sent: false };
}

export async function resetPassword(token: string, newPassword: string): Promise<void> {
  const tokenHash = hashToken(token);
  const reset = await prisma.passwordReset.findUnique({ where: { tokenHash } });
  if (!reset || reset.usedAt || reset.expiresAt < new Date()) {
    throw HttpError.badRequest('Invalid or expired reset token');
  }
  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: reset.userId }, data: { passwordHash } });
    await tx.passwordReset.update({ where: { id: reset.id }, data: { usedAt: new Date() } });
    await tx.session.updateMany({ where: { userId: reset.userId }, data: { revokedAt: new Date() } });
  });
}

export async function changePassword(user: User, currentPassword: string, newPassword: string): Promise<void> {
  const valid = await argon2.verify(user.passwordHash, currentPassword).catch(() => false);
  if (!valid) throw HttpError.badRequest('Current password is incorrect');
  const passwordHash = await hashPassword(newPassword);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
    // other sessions revoked, current one re-issued by caller
    await tx.session.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
  });
}
