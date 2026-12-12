import type { Request, Response } from 'express';
import { playbackService } from '../services/playbackService.js';

export async function getPlaybackState(req: Request, res: Response) {
  try {
    const { roomId } = req.params;
    const state = await playbackService.getState(roomId);
    res.json({ success: true, data: state });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: error instanceof Error ? error.message : 'Failed to get playback state' },
    });
  }
}

export async function updatePlaybackState(req: Request, res: Response) {
  try {
    const { roomId } = req.params;
    const userId = req.user!.id;
    const updates = req.body;

    const state = await playbackService.updateState(roomId, userId, updates);
    res.json({ success: true, data: state });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update playback';
    if (message.includes('host') || message.includes('member')) {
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
