import type { Server, Socket } from 'socket.io';
import { z } from 'zod';
import { playbackService } from '../services/playbackService.js';
import { roomService } from '../services/roomService.js';
import { prisma } from '../database/prisma.js';

const SYNC_INTERVAL_MS = 10_000;
let syncTimer: NodeJS.Timeout | null = null;

/**
 * Periodic playback sync: every 10s, push the drift-projected state to every
 * room with active playback so clients self-correct drift >1.5s.
 */
export function startPlaybackSync(io: Server): void {
  if (syncTimer) return;
  syncTimer = setInterval(async () => {
    try {
      const active = await prisma.playbackState.findMany({
        where: { isPlaying: true, mediaUrl: { not: null } },
        select: { roomId: true },
      });
      for (const { roomId } of active) {
        const state = await playbackService.getState(roomId);
        if (state) io.to(roomId).emit('playback:state', state);
      }
    } catch {
      // Sync tick errors must not crash the server
    }
  }, SYNC_INTERVAL_MS);
  syncTimer.unref?.();
}

const playSchema = z.object({
  roomId: z.string(),
});

const pauseSchema = z.object({
  roomId: z.string(),
});

const seekSchema = z.object({
  roomId: z.string(),
  currentTime: z.number().min(0),
});

const sourceChangeSchema = z.object({
  roomId: z.string(),
  mediaUrl: z.string(),
  mediaType: z.enum(['VIDEO', 'MUSIC', 'LINK']),
  mediaTitle: z.string(),
});

const endedSchema = z.object({
  roomId: z.string(),
});

export function setupPlaybackEvents(io: Server, socket: Socket) {
  const userId = socket.data.userId as string;

  socket.on('playback:request-state', async (data: { roomId: string }, ack) => {
    try {
      const { roomId } = data;
      const isMember = await roomService.isMember(roomId, userId);
      if (!isMember) {
        return ack?.({ ok: false, error: 'Not a room member' });
      }

      const state = await playbackService.getState(roomId);
      ack?.({ ok: true, state });
    } catch (error) {
      ack?.({ ok: false, error: error instanceof Error ? error.message : 'Failed to get state' });
    }
  });

  socket.on('playback:play', async (data, ack) => {
    try {
      const parsed = playSchema.parse(data);
      const state = await playbackService.updateState(parsed.roomId, userId, { isPlaying: true });
      io.to(parsed.roomId).emit('playback:state', state);
      ack?.({ ok: true });
    } catch (error) {
      ack?.({ ok: false, error: error instanceof Error ? error.message : 'Failed to play' });
    }
  });

  socket.on('playback:pause', async (data, ack) => {
    try {
      const parsed = pauseSchema.parse(data);
      const state = await playbackService.updateState(parsed.roomId, userId, { isPlaying: false });
      io.to(parsed.roomId).emit('playback:state', state);
      ack?.({ ok: true });
    } catch (error) {
      ack?.({ ok: false, error: error instanceof Error ? error.message : 'Failed to pause' });
    }
  });

  socket.on('playback:seek', async (data, ack) => {
    try {
      const parsed = seekSchema.parse(data);
      const state = await playbackService.updateState(parsed.roomId, userId, {
        currentTime: parsed.currentTime,
      });
      io.to(parsed.roomId).emit('playback:state', state);
      ack?.({ ok: true });
    } catch (error) {
      ack?.({ ok: false, error: error instanceof Error ? error.message : 'Failed to seek' });
    }
  });

  socket.on('playback:source-changed', async (data, ack) => {
    try {
      const parsed = sourceChangeSchema.parse(data);
      const state = await playbackService.updateState(parsed.roomId, userId, {
        mediaUrl: parsed.mediaUrl,
        mediaType: parsed.mediaType,
        mediaTitle: parsed.mediaTitle,
        currentTime: 0,
        isPlaying: true,
      });
      io.to(parsed.roomId).emit('playback:source-changed', state);
      ack?.({ ok: true });
    } catch (error) {
      ack?.({ ok: false, error: error instanceof Error ? error.message : 'Failed to change source' });
    }
  });

  socket.on('playback:ended', async (data, ack) => {
    try {
      const parsed = endedSchema.parse(data);
      // Advance to next queue item
      const state = await playbackService.advanceToNext(parsed.roomId);
      if (state) {
        io.to(parsed.roomId).emit('playback:source-changed', state);
        io.to(parsed.roomId).emit('playback:queue-updated');
      }
      ack?.({ ok: true });
    } catch (error) {
      ack?.({ ok: false, error: error instanceof Error ? error.message : 'Failed to advance' });
    }
  });
}
