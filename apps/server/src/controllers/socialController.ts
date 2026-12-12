import type { Request, Response } from 'express';
import { socialService } from '../services/socialService.js';
import { notifyUser } from '../services/notificationService.js';
import { prisma } from '../database/prisma.js';

// ─── Friends ──────────────────────────────────────────────────────────────────
export async function getFriends(req: Request, res: Response) {
  try {
    const friends = await socialService.getFriends(req.user!.id);
    res.json({ success: true, data: friends });
  } catch (e) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: String(e) } });
  }
}

export async function getFriendRequests(req: Request, res: Response) {
  try {
    const requests = await socialService.getFriendRequests(req.user!.id);
    res.json({ success: true, data: requests });
  } catch (e) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: String(e) } });
  }
}

export async function sendFriendRequest(req: Request, res: Response) {
  try {
    const { receiverId } = req.body;
    const result = await socialService.sendFriendRequest(req.user!.id, receiverId, (req as any).io);
    res.json({ success: true, data: result });
  } catch (e: any) {
    res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: e.message } });
  }
}

export async function respondFriendRequest(req: Request, res: Response) {
  try {
    const { requestId } = req.params;
    const { accept } = req.body;
    const result = await socialService.respondToRequest(requestId, req.user!.id, !!accept, (req as any).io);
    res.json({ success: true, data: result });
  } catch (e: any) {
    res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: e.message } });
  }
}

export async function cancelFriendRequest(req: Request, res: Response) {
  try {
    const result = await socialService.cancelFriendRequest(req.params.requestId, req.user!.id);
    res.json({ success: true, data: result });
  } catch (e: any) {
    res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: e.message } });
  }
}

export async function removeFriend(req: Request, res: Response) {
  try {
    await socialService.removeFriend(req.user!.id, req.params.userId);
    res.json({ success: true });
  } catch (e: any) {
    res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: e.message } });
  }
}

export async function blockUser(req: Request, res: Response) {
  try {
    await socialService.blockUser(req.user!.id, req.params.userId);
    res.json({ success: true });
  } catch (e: any) {
    res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: e.message } });
  }
}

export async function unblockUser(req: Request, res: Response) {
  try {
    await socialService.unblockUser(req.user!.id, req.params.userId);
    res.json({ success: true });
  } catch (e: any) {
    res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: e.message } });
  }
}

export async function getBlocks(req: Request, res: Response) {
  try {
    const blocks = await socialService.getBlocks(req.user!.id);
    res.json({ success: true, data: blocks });
  } catch (e) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: String(e) } });
  }
}

// ─── DMs ─────────────────────────────────────────────────────────────────────
export async function getConversations(req: Request, res: Response) {
  try {
    const convs = await socialService.getConversations(req.user!.id);
    res.json({ success: true, data: convs });
  } catch (e) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: String(e) } });
  }
}

export async function getOrCreateConversation(req: Request, res: Response) {
  try {
    const conv = await socialService.getOrCreateConversation(req.user!.id, req.body.userId);
    res.json({ success: true, data: conv });
  } catch (e: any) {
    res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: e.message } });
  }
}

export async function getDMs(req: Request, res: Response) {
  try {
    const { conversationId } = req.params;
    const { limit, before } = req.query;
    const messages = await socialService.getDMs(conversationId, req.user!.id, limit ? parseInt(limit as string) : 50, before as string | undefined);
    res.json({ success: true, data: messages });
  } catch (e: any) {
    const status = e.message.includes('member') ? 403 : 500;
    res.status(status).json({ success: false, error: { code: 'FORBIDDEN', message: e.message } });
  }
}

export async function sendDM(req: Request, res: Response) {
  try {
    const { conversationId } = req.params;
    const dm = await socialService.sendDM(conversationId, req.user!.id, req.body.content, (req as any).io);
    res.json({ success: true, data: dm });
  } catch (e: any) {
    res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: e.message } });
  }
}

export async function markConversationRead(req: Request, res: Response) {
  try {
    await socialService.markConversationRead(req.params.conversationId, req.user!.id);
    res.json({ success: true });
  } catch (e: any) {
    res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: e.message } });
  }
}

// ─── Notifications ────────────────────────────────────────────────────────────
export async function getNotifications(req: Request, res: Response) {
  try {
    const notifications = await prisma.notification.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json({ success: true, data: notifications });
  } catch (e) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: String(e) } });
  }
}

export async function markNotificationRead(req: Request, res: Response) {
  try {
    await prisma.notification.updateMany({
      where: { id: req.params.id, userId: req.user!.id },
      data: { readAt: new Date() },
    });
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: String(e) } });
  }
}

export async function markAllNotificationsRead(req: Request, res: Response) {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.user!.id, readAt: null },
      data: { readAt: new Date() },
    });
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: String(e) } });
  }
}

export async function deleteNotification(req: Request, res: Response) {
  try {
    await prisma.notification.deleteMany({
      where: { id: req.params.id, userId: req.user!.id },
    });
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: String(e) } });
  }
}

// ─── Reports ──────────────────────────────────────────────────────────────────
export async function createReport(req: Request, res: Response) {
  try {
    const { reportedUserId, reportedRoomId, reportedMessageId, reason, description } = req.body;
    if (!reason || typeof reason !== 'string' || reason.length > 500) {
      return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'A reason is required' } });
    }
    if (!reportedUserId && !reportedRoomId && !reportedMessageId) {
      return res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: 'Nothing to report' } });
    }

    // Moderators/admins get notified about new reports
    const report = await prisma.userReport.create({
      data: {
        reporterId: req.user!.id,
        reportedUserId: reportedUserId ?? null,
        reportedRoomId: reportedRoomId ?? null,
        reportedMessageId: reportedMessageId ?? null,
        reason,
        description: description ?? null,
        status: 'PENDING',
      },
    });

    const mods = await prisma.user.findMany({
      where: { role: { in: ['ADMIN', 'MODERATOR'] }, status: 'ACTIVE' },
      select: { id: true },
      take: 50,
    });
    for (const mod of mods) {
      if (mod.id === req.user!.id) continue;
      await notifyUser((req as any).io, mod.id, {
        type: 'MODERATION',
        title: 'New report submitted',
        body: reason.slice(0, 140),
        link: '/admin/reports',
        relatedId: report.id,
      });
    }

    res.json({ success: true, data: report });
  } catch (e: any) {
    res.status(400).json({ success: false, error: { code: 'BAD_REQUEST', message: e.message } });
  }
}
