import type { Request, Response } from 'express';
import { chatService } from '../services/chatService.js';

export async function getMessages(req: Request, res: Response) {
  try {
    const { roomId } = req.params;
    const userId = req.user!.id;
    const { limit, before } = req.query;

    const messages = await chatService.getMessages(
      roomId,
      userId,
      limit ? parseInt(limit as string) : 50,
      before as string | undefined,
    );

    res.json({ success: true, data: messages });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to get messages';
    if (message.includes('member')) {
      res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message },
      });
    } else {
      res.status(500).json({
        success: false,
        error: { code: 'INTERNAL_ERROR', message },
      });
    }
  }
}

export async function createMessage(req: Request, res: Response) {
  try {
    const { roomId } = req.params;
    const userId = req.user!.id;
    const { content, type, replyToId } = req.body;

    const message = await chatService.createMessage(
      roomId,
      userId,
      {
        content,
        type,
        replyToId,
      },
      (req as any).io,
    );

    res.json({ success: true, data: message });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create message';
    if (message.includes('member') || message.includes('disabled')) {
      res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message },
      });
    } else {
      res.status(400).json({
        success: false,
        error: { code: 'BAD_REQUEST', message },
      });
    }
  }
}

export async function deleteMessage(req: Request, res: Response) {
  try {
    const { messageId } = req.params;
    const userId = req.user!.id;

    const { roomId } = await chatService.deleteMessage(messageId, userId);
    (req as any).io?.to(roomId).emit('chat:message-deleted', { roomId, messageId });
    res.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete message';
    if (message.includes('own messages')) {
      res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message },
      });
    } else {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message },
      });
    }
  }
}
