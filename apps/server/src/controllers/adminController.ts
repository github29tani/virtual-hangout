import type { Request, Response } from 'express';
import { prisma } from '../database/prisma.js';

function requireAdmin(req: Request, res: Response): boolean {
  if (req.user?.role !== 'ADMIN') {
    res.status(403).json({ success: false, error: { code: 'FORBIDDEN', message: 'Admin only' } });
    return false;
  }
  return true;
}

export async function getStats(req: Request, res: Response) {
  if (!requireAdmin(req, res)) return;
  const [users, activeUsers, rooms, activeRooms, messages, pendingReports, suspended] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { status: 'ACTIVE' } }),
    prisma.room.count(),
    prisma.room.count({ where: { status: 'ACTIVE' } }),
    prisma.message.count(),
    prisma.userReport.count({ where: { status: 'PENDING' } }),
    prisma.user.count({ where: { status: 'SUSPENDED' } }),
  ]);
  res.json({ success: true, data: { users, activeUsers, rooms, activeRooms, messages, pendingReports, suspended } });
}

export async function listUsers(req: Request, res: Response) {
  if (!requireAdmin(req, res)) return;
  const { q, page = '1', limit = '20' } = req.query as Record<string, string>;
  const skip = (parseInt(page) - 1) * parseInt(limit);
  const where: any = {};
  if (q) {
    where.OR = [
      { username: { contains: q } },
      { displayName: { contains: q } },
      { email: { contains: q } },
    ];
  }
  const [items, total] = await Promise.all([
    prisma.user.findMany({ where, skip, take: parseInt(limit), orderBy: { createdAt: 'desc' }, select: { id: true, username: true, displayName: true, email: true, role: true, status: true, createdAt: true, avatar: true } }),
    prisma.user.count({ where }),
  ]);
  res.json({ success: true, data: { items, total, page: parseInt(page), limit: parseInt(limit) } });
}

export async function updateUserStatus(req: Request, res: Response) {
  if (!requireAdmin(req, res)) return;
  const { userId } = req.params;
  const { status } = req.body;
  if (!['ACTIVE', 'SUSPENDED', 'BANNED'].includes(status)) {
    return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Invalid status' } });
  }
  const user = await prisma.user.update({ where: { id: userId }, data: { status } });
  await prisma.moderationLog.create({
    data: { moderatorId: req.user!.id, action: `USER_${status}`, targetId: userId, reason: req.body.reason ?? '' },
  });
  res.json({ success: true, data: { id: user.id, status: user.status } });
}

export async function listRooms(req: Request, res: Response) {
  if (!requireAdmin(req, res)) return;
  const { q, page = '1', limit = '20' } = req.query as Record<string, string>;
  const skip = (parseInt(page) - 1) * parseInt(limit);
  const where: any = {};
  if (q) where.name = { contains: q };
  const [items, total] = await Promise.all([
    prisma.room.findMany({ where, skip, take: parseInt(limit), orderBy: { createdAt: 'desc' }, include: { host: { select: { username: true, displayName: true } } } }),
    prisma.room.count({ where }),
  ]);
  res.json({ success: true, data: { items, total } });
}

export async function closeRoom(req: Request, res: Response) {
  if (!requireAdmin(req, res)) return;
  await prisma.room.update({ where: { id: req.params.roomId }, data: { status: 'CLOSED' } });
  await prisma.moderationLog.create({
    data: { moderatorId: req.user!.id, action: 'ROOM_CLOSED', targetId: req.params.roomId, reason: req.body.reason ?? '' },
  });
  res.json({ success: true });
}

export async function listReports(req: Request, res: Response) {
  if (!requireAdmin(req, res)) return;
  const { status, page = '1', limit = '20' } = req.query as Record<string, string>;
  const skip = (parseInt(page) - 1) * parseInt(limit);
  const where: any = {};
  if (status) where.status = status;
  const [items, total] = await Promise.all([
    prisma.userReport.findMany({
      where, skip, take: parseInt(limit), orderBy: { createdAt: 'desc' },
      include: {
        reporter: { select: { id: true, username: true, displayName: true } },
        reportedUser: { select: { id: true, username: true, displayName: true } },
      },
    }),
    prisma.userReport.count({ where }),
  ]);
  res.json({ success: true, data: { items, total } });
}

export async function updateReport(req: Request, res: Response) {
  if (!requireAdmin(req, res)) return;
  const { reportId } = req.params;
  const { status, notes } = req.body;
  const report = await prisma.userReport.update({
    where: { id: reportId },
    data: { status, notes: notes ?? null, reviewedAt: new Date(), reviewedBy: req.user!.id },
  });
  await prisma.moderationLog.create({
    data: { moderatorId: req.user!.id, action: 'REPORT_REVIEWED', targetId: reportId, reason: notes ?? '' },
  });
  res.json({ success: true, data: report });
}

export async function getAuditLogs(req: Request, res: Response) {
  if (!requireAdmin(req, res)) return;
  const { page = '1', limit = '50' } = req.query as Record<string, string>;
  const skip = (parseInt(page) - 1) * parseInt(limit);
  const [items, total] = await Promise.all([
    prisma.moderationLog.findMany({
      skip, take: parseInt(limit), orderBy: { createdAt: 'desc' },
      include: { moderator: { select: { id: true, username: true, displayName: true } } },
    }),
    prisma.moderationLog.count(),
  ]);
  res.json({ success: true, data: { items, total } });
}
