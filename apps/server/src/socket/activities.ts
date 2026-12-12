import type { Server, Socket } from 'socket.io';
import { prisma } from '../database/prisma.js';
import { roomService } from '../services/roomService.js';

// In-memory per-room karaoke queues: roomId -> string[]
const karaokeQueues = new Map<string, string[]>();

async function assertMember(roomId: string, userId: string): Promise<boolean> {
  return roomService.isMember(roomId, userId);
}

export function setupActivityEvents(io: Server, socket: Socket) {
  const userId = socket.data.userId as string;

  // ─── Random participant picker ──────────────────────────────────────────────
  socket.on('activity:random-pick', async (data: { roomId: string }, ack) => {
    try {
      if (!(await assertMember(data.roomId, userId))) {
        return ack?.({ ok: false, error: 'Not a room member' });
      }
      const members = await prisma.roomMember.findMany({
        where: { roomId: data.roomId, status: 'ACTIVE' },
        select: { userId: true },
      });
      if (members.length === 0) {
        return ack?.({ ok: false, error: 'No active members' });
      }
      const pick = members[Math.floor(Math.random() * members.length)];
      io.to(data.roomId).emit('activity:random-picked', {
        roomId: data.roomId,
        userId: pick.userId,
        pickedBy: userId,
      });
      ack?.({ ok: true, userId: pick.userId });
    } catch (e) {
      ack?.({ ok: false, error: e instanceof Error ? e.message : 'Failed' });
    }
  });

  // ─── Karaoke queue ──────────────────────────────────────────────────────────
  socket.on('karaoke:join', async (data: { roomId: string; title: string }, ack) => {
    try {
      if (!(await assertMember(data.roomId, userId))) {
        return ack?.({ ok: false, error: 'Not a room member' });
      }
      const title = String(data.title ?? '').trim().slice(0, 200);
      if (!title) return ack?.({ ok: false, error: 'Title required' });
      const queue = karaokeQueues.get(data.roomId) ?? [];
      queue.push(`${title} — ${userId}`);
      karaokeQueues.set(data.roomId, queue);
      io.to(data.roomId).emit('karaoke:queue', { roomId: data.roomId, queue });
      ack?.({ ok: true, queue });
    } catch (e) {
      ack?.({ ok: false, error: e instanceof Error ? e.message : 'Failed' });
    }
  });

  socket.on('karaoke:next', async (data: { roomId: string }, ack) => {
    try {
      const isMember = await prisma.roomMember.findFirst({
        where: { roomId: data.roomId, userId, status: 'ACTIVE' },
      });
      const isHost = await prisma.room.findFirst({
        where: { id: data.roomId, hostId: userId },
      });
      if (!isMember && !isHost) return ack?.({ ok: false, error: 'Not allowed' });

      const queue = karaokeQueues.get(data.roomId) ?? [];
      const current = queue.shift() ?? null;
      karaokeQueues.set(data.roomId, queue);
      io.to(data.roomId).emit('karaoke:now-playing', { roomId: data.roomId, current, queue });
      ack?.({ ok: true, current, queue });
    } catch (e) {
      ack?.({ ok: false, error: e instanceof Error ? e.message : 'Failed' });
    }
  });

  socket.on('karaoke:leave-queue', async (data: { roomId: string; index?: number }, ack) => {
    try {
      const queue = karaokeQueues.get(data.roomId) ?? [];
      if (typeof data.index === 'number' && data.index >= 0 && data.index < queue.length) {
        queue.splice(data.index, 1);
      } else {
        // Remove this user's entries
        for (let i = queue.length - 1; i >= 0; i--) {
          if (queue[i].endsWith(` — ${userId}`)) queue.splice(i, 1);
        }
      }
      karaokeQueues.set(data.roomId, queue);
      io.to(data.roomId).emit('karaoke:queue', { roomId: data.roomId, queue });
      ack?.({ ok: true, queue });
    } catch (e) {
      ack?.({ ok: false, error: e instanceof Error ? e.message : 'Failed' });
    }
  });
}
