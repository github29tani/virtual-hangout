import type { NextFunction, Request, Response } from 'express';
import { ok } from '../utils/apiResponse.js';
import type { AuthedRequest } from '../middleware/authenticate.js';
import * as userService from '../services/userService.js';
import { clearAuthCookies } from '../utils/cookies.js';
import { prisma } from '../database/prisma.js';

export async function getProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const profile = await userService.getPublicProfile(req.params.username);
    ok(res, { user: profile });
  } catch (err) {
    next(err);
  }
}

export async function updateMe(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authed = (req as AuthedRequest).user!;
    const user = await userService.updateMe(authed.id, req.body as Record<string, never>);
    ok(res, { user });
  } catch (err) {
    next(err);
  }
}

export async function search(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authed = (req as AuthedRequest).user!;
    const users = await userService.searchUsers((req.query as { q: string }).q, authed.id);
    ok(res, { users });
  } catch (err) {
    next(err);
  }
}

export async function getMySettings(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authed = (req as AuthedRequest).user!;
    const settings = await userService.getSettings(authed.id);
    ok(res, {
      settings: {
        theme: settings.theme,
        privacy: settings.privacy,
        notificationPreferences: JSON.parse(settings.notificationPreferences) as unknown,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateMySettings(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authed = (req as AuthedRequest).user!;
    const settings = await userService.updateSettings(authed.id, req.body as Record<string, never>);
    ok(res, {
      settings: {
        theme: settings.theme,
        privacy: settings.privacy,
        notificationPreferences: JSON.parse(settings.notificationPreferences) as unknown,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteMe(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authed = (req as AuthedRequest).user!;
    await userService.deleteAccount(authed.id);
    clearAuthCookies(res);
    ok(res, { message: 'Account deleted' });
  } catch (err) {
    next(err);
  }
}

export async function getMyRooms(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authed = (req as AuthedRequest).user!;
    const memberships = await prisma.roomMember.findMany({
      where: { userId: authed.id, status: 'ACTIVE' },
      include: {
        room: {
          select: {
            id: true,
            name: true,
            type: true,
            status: true,
            hostId: true,
            maxParticipants: true,
            _count: { select: { members: { where: { status: 'ACTIVE' } } } },
          },
        },
      },
      orderBy: { joinedAt: 'desc' },
    });
    ok(res, {
      rooms: memberships
        .filter((m) => m.room.status !== 'CLOSED')
        .map((m) => ({
          ...m.room,
          memberCount: m.room._count.members,
          myRole: m.role,
          joinedAt: m.joinedAt,
        })),
    });
  } catch (err) {
    next(err);
  }
}

export async function getMeFull(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authed = (req as AuthedRequest).user!;
    const user = await prisma.user.findUnique({
      where: { id: authed.id },
      include: { profile: true, settings: true },
    });
    ok(res, { user });
  } catch (err) {
    next(err);
  }
}
