import type { NextFunction, Request, Response } from 'express';
import { ok, created } from '../utils/apiResponse.js';
import { HttpError } from '../utils/httpError.js';
import { clearAuthCookies, REFRESH_COOKIE, setAuthCookies } from '../utils/cookies.js';
import * as authService from '../services/authService.js';
import type { AuthedRequest } from '../middleware/authenticate.js';
import { prisma } from '../database/prisma.js';

type Body = Record<string, unknown>;

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = req.body as Body;
    const user = await authService.registerUser({
      fullName: String(body.fullName),
      username: String(body.username),
      email: String(body.email),
      password: String(body.password),
    });
    const tokens = await authService.issueSession(user);
    setAuthCookies(res, tokens.accessToken, tokens.refreshToken);
    created(res, { user: authService.toSafeUser(user) });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const body = req.body as Body;
    const user = await authService.loginUser(String(body.identifier), String(body.password));
    const tokens = await authService.issueSession(user);
    setAuthCookies(res, tokens.accessToken, tokens.refreshToken);
    ok(res, { user: authService.toSafeUser(user) });
  } catch (err) {
    next(err);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = req.cookies?.[REFRESH_COOKIE] as string | undefined;
    if (!token) throw HttpError.unauthorized('No refresh token');
    const result = await authService.rotateSession(token, '');
    setAuthCookies(res, result.accessToken, result.refreshToken);
    ok(res, { user: authService.toSafeUser(result.user) });
  } catch (err) {
    clearAuthCookies(res);
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = req.cookies?.[REFRESH_COOKIE] as string | undefined;
    // Also revoke all sessions for the authenticated user's explicit logout
    const authed = (req as AuthedRequest).user;
    await authService.revokeSession(token, authed?.id);
    clearAuthCookies(res);
    ok(res, { message: 'Logged out' });
  } catch (err) {
    next(err);
  }
}

export async function me(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authed = (req as AuthedRequest).user!;
    const user = await prisma.user.findUnique({
      where: { id: authed.id },
      include: { profile: true, settings: true },
    });
    if (!user) throw HttpError.unauthorized();
    const { passwordHash: _omit, ...safe } = user;
    ok(res, { user: safe });
  } catch (err) {
    next(err);
  }
}

export async function forgotPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { email } = req.body as { email: string };
    const result = await authService.createPasswordReset(email);
    if (result.sent) {
      ok(res, { message: 'If an account exists for that email, a reset link has been sent.' });
    } else if (result.devToken) {
      // Truthful dev-mode response: no email was sent.
      ok(res, {
        message:
          'No email provider is configured (development mode). No email was sent. Use the reset token below to reset your password; it expires in 1 hour.',
        devMode: true,
        resetToken: result.devToken,
      });
    } else {
      ok(res, { message: 'If an account exists for that email, a reset link has been sent.' });
    }
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { token, password } = req.body as { token: string; password: string };
    await authService.resetPassword(token, password);
    clearAuthCookies(res);
    ok(res, { message: 'Password has been reset. Sign in with your new password.' });
  } catch (err) {
    next(err);
  }
}

export async function changePassword(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authed = (req as AuthedRequest).user!;
    const user = await prisma.user.findUnique({ where: { id: authed.id } });
    if (!user) throw HttpError.unauthorized();
    const body = req.body as { currentPassword: string; newPassword: string };
    await authService.changePassword(user, body.currentPassword, body.newPassword);
    // Re-issue a fresh session for the current device.
    const tokens = await authService.issueSession(user);
    setAuthCookies(res, tokens.accessToken, tokens.refreshToken);
    ok(res, { message: 'Password changed' });
  } catch (err) {
    next(err);
  }
}
