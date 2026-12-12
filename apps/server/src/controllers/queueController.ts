import type { Request, Response } from 'express';
import { queueService } from '../services/queueService.js';

export async function getQueue(req: Request, res: Response) {
  try {
    const { roomId } = req.params;
    const queue = await queueService.getQueue(roomId);
    res.json({ success: true, data: queue });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: error instanceof Error ? error.message : 'Failed to get queue' },
    });
  }
}

export async function addQueueItem(req: Request, res: Response) {
  try {
    const { roomId } = req.params;
    const userId = req.user!.id;
    const { mediaUrl, mediaType, title, thumbnail, duration } = req.body;

    const item = await queueService.addItem(roomId, userId, {
      mediaUrl,
      mediaType,
      title,
      thumbnail,
      duration,
    });

    (req as any).io?.to(roomId).emit('playback:queue-updated', { roomId });
    res.json({ success: true, data: item });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to add queue item';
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

export async function removeQueueItem(req: Request, res: Response) {
  try {
    const { roomId, itemId } = req.params;
    const userId = req.user!.id;

    await queueService.removeItem(roomId, itemId, userId);
    (req as any).io?.to(roomId).emit('playback:queue-updated', { roomId });
    res.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to remove queue item';
    if (message.includes('host') || message.includes('owner')) {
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

export async function reorderQueueItem(req: Request, res: Response) {
  try {
    const { roomId, itemId } = req.params;
    const userId = req.user!.id;
    const { position } = req.body;

    await queueService.reorderItem(roomId, itemId, position, userId);
    (req as any).io?.to(roomId).emit('playback:queue-updated', { roomId });
    res.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to reorder queue item';
    if (message.includes('host')) {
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

export async function voteQueueItem(req: Request, res: Response) {
  try {
    const { roomId, itemId } = req.params;
    const userId = req.user!.id;

    const votes = await queueService.voteItem(roomId, itemId, userId);
    (req as any).io?.to(roomId).emit('playback:queue-updated', { roomId });
    res.json({ success: true, data: { votes } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to vote';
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
