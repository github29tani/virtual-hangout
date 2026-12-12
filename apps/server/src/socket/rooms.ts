/**
 * Socket.IO room events.
 *
 * Every event:
 * - requires authenticated socket (userId from handshake, never client-supplied)
 * - verifies room membership and permissions before acting
 * - uses ack callbacks for inline error reporting
 */
import type { Server as IOServer } from 'socket.io';
import type { AuthedSocket } from './index.js';
import { prisma } from '../database/prisma.js';
import {
  joinRoom,
  leaveRoom,
  getRoomById,
  getRoomMembers,
  handleHostLeft,
  can,
} from '../services/roomService.js';

type AckCallback = (result: { ok: true; data?: unknown } | { ok: false; error: string }) => void;

function ack(cb: AckCallback, data?: unknown) {
  if (typeof cb === 'function') cb({ ok: true, data });
}
function ackErr(cb: AckCallback, message: string) {
  if (typeof cb === 'function') cb({ ok: false, error: message });
}

/** Build the room state payload emitted to all members. */
async function buildRoomState(roomId: string) {
  const room = await prisma.room.findUnique({ where: { id: roomId } });
  if (!room) return null;

  const members = await prisma.roomMember.findMany({
    where: { roomId, status: 'ACTIVE' },
    orderBy: { joinedAt: 'asc' },
    include: { user: { select: { id: true, username: true, displayName: true, avatar: true } } },
  });

  return {
    roomId,
    name: room.name,
    type: room.type,
    visibility: room.visibility,
    status: room.status,
    hostId: room.hostId,
    maxParticipants: room.maxParticipants,
    members: members.map((m) => ({
      id: m.id,
      userId: m.userId,
      role: m.role,
      joinedAt: m.joinedAt,
      user: m.user,
    })),
  };
}

export function registerRoomEvents(io: IOServer, socket: AuthedSocket): void {
  const userId = socket.userId!;

  /**
   * room:join — join a room socket channel.
   * Client sends: { roomId, password? }
   * Server responds with ack + emits room:state to joiner and room:member-joined to room.
   */
  socket.on(
    'room:join',
    async (payload: { roomId: string; password?: string }, cb: AckCallback) => {
      try {
        if (!payload?.roomId) return ackErr(cb, 'roomId is required');

        // Join the room (creates or reactivates membership)
        await joinRoom(payload.roomId, userId, { password: payload.password });

        // Join socket room
        await socket.join(payload.roomId);

        // Emit room:state to the joining socket
        const state = await buildRoomState(payload.roomId);
        if (!state) return ackErr(cb, 'Room not found');

        socket.emit('room:state', state);

        // Notify all other members
        const user = await prisma.user.findUnique({
          where: { id: userId },
          select: { id: true, username: true, displayName: true, avatar: true },
        });
        socket.to(payload.roomId).emit('room:member-joined', { roomId: payload.roomId, user });

        ack(cb, { roomId: payload.roomId });
      } catch (err) {
        ackErr(cb, err instanceof Error ? err.message : 'Failed to join room');
      }
    },
  );

  /**
   * room:leave — leave the room.
   */
  socket.on('room:leave', async (payload: { roomId: string }, cb: AckCallback) => {
    try {
      if (!payload?.roomId) return ackErr(cb, 'roomId is required');

      await leaveRoom(payload.roomId, userId);
      await socket.leave(payload.roomId);

      // Check if host was reassigned
      const state = await buildRoomState(payload.roomId);

      if (state) {
        socket.to(payload.roomId).emit('room:member-left', { roomId: payload.roomId, userId });
        io.to(payload.roomId).emit('webrtc:peer-left', { roomId: payload.roomId, userId });
        io.to(payload.roomId).emit('room:state', state);
      } else {
        // Room closed
        io.to(payload.roomId).emit('room:closed', { roomId: payload.roomId });
      }

      ack(cb);
    } catch (err) {
      ackErr(cb, err instanceof Error ? err.message : 'Failed to leave room');
    }
  });

  /**
   * room:lock — host locks/unlocks the room.
   */
  socket.on(
    'room:lock',
    async (payload: { roomId: string; locked: boolean }, cb: AckCallback) => {
      try {
        if (!payload?.roomId) return ackErr(cb, 'roomId is required');

        const member = await prisma.roomMember.findUnique({
          where: { roomId_userId: { roomId: payload.roomId, userId } },
        });
        if (!member || member.status !== 'ACTIVE') return ackErr(cb, 'Not a member of this room');
        if (!can(member.role, 'manageRoom')) return ackErr(cb, 'Only the host can lock/unlock the room');

        await prisma.room.update({
          where: { id: payload.roomId },
          data: { status: payload.locked ? 'LOCKED' : 'ACTIVE' },
        });

        const state = await buildRoomState(payload.roomId);
        io.to(payload.roomId).emit('room:state', state);
        io.to(payload.roomId).emit('room:locked', { roomId: payload.roomId, locked: payload.locked });

        ack(cb);
      } catch (err) {
        ackErr(cb, err instanceof Error ? err.message : 'Failed to lock room');
      }
    },
  );

  /**
   * room:close — host closes the room.
   */
  socket.on('room:close', async (payload: { roomId: string }, cb: AckCallback) => {
    try {
      if (!payload?.roomId) return ackErr(cb, 'roomId is required');

      const room = await prisma.room.findUnique({ where: { id: payload.roomId } });
      if (!room) return ackErr(cb, 'Room not found');
      if (room.hostId !== userId) return ackErr(cb, 'Only the host can close the room');

      await prisma.$transaction([
        prisma.room.update({ where: { id: payload.roomId }, data: { status: 'CLOSED' } }),
        prisma.roomMember.updateMany({
          where: { roomId: payload.roomId, status: 'ACTIVE' },
          data: { status: 'LEFT', leftAt: new Date() },
        }),
      ]);

      io.to(payload.roomId).emit('room:closed', { roomId: payload.roomId });
      // Remove all sockets from room channel
      const sockets = await io.in(payload.roomId).fetchSockets();
      for (const s of sockets) await s.leave(payload.roomId);

      ack(cb);
    } catch (err) {
      ackErr(cb, err instanceof Error ? err.message : 'Failed to close room');
    }
  });

  /**
   * room:get-state — get current room state.
   */
  socket.on('room:get-state', async (payload: { roomId: string }, cb: AckCallback) => {
    try {
      if (!payload?.roomId) return ackErr(cb, 'roomId is required');

      const member = await prisma.roomMember.findUnique({
        where: { roomId_userId: { roomId: payload.roomId, userId } },
      });
      if (!member || member.status !== 'ACTIVE') return ackErr(cb, 'Not a member of this room');

      const state = await buildRoomState(payload.roomId);
      ack(cb, state);
    } catch (err) {
      ackErr(cb, err instanceof Error ? err.message : 'Failed to get room state');
    }
  });

  /**
   * Handle disconnect — reassign host if needed.
   */
  socket.on('disconnect', async () => {
    try {
      // Find all rooms where this socket's user is an active HOST member
      const hostMemberships = await prisma.roomMember.findMany({
        where: { userId, status: 'ACTIVE', role: 'HOST' },
        include: { room: { select: { id: true, hostId: true, status: true } } },
      });

      for (const membership of hostMemberships) {
        const room = membership.room;
        if (room.status === 'CLOSED') continue;

        // Mark the host as left
        await prisma.roomMember.update({
          where: { id: membership.id },
          data: { status: 'LEFT', leftAt: new Date() },
        });

        const newHost = await handleHostLeft(room.id, userId, room);

        if (newHost) {
          // Promote new host's member record
          const state = await buildRoomState(room.id);
          io.to(room.id).emit('room:member-left', { roomId: room.id, userId });
          io.to(room.id).emit('webrtc:peer-left', { roomId: room.id, userId });
          io.to(room.id).emit('room:state', state);
          io.to(room.id).emit('room:host-reassigned', {
            roomId: room.id,
            newHostId: newHost.userId,
          });
        } else {
          // Room closed due to no members
          io.to(room.id).emit('room:closed', { roomId: room.id });
        }
      }

      // Handle non-host members disconnecting (just remove from active)
      const memberMemberships = await prisma.roomMember.findMany({
        where: { userId, status: 'ACTIVE', role: { not: 'HOST' } },
      });

      for (const membership of memberMemberships) {
        await prisma.roomMember.update({
          where: { id: membership.id },
          data: { status: 'LEFT', leftAt: new Date() },
        });

        io.to(membership.roomId).emit('room:member-left', {
          roomId: membership.roomId,
          userId,
        });
        io.to(membership.roomId).emit('webrtc:peer-left', { roomId: membership.roomId, userId });

        // Check empty room
        const count = await prisma.roomMember.count({
          where: { roomId: membership.roomId, status: 'ACTIVE' },
        });
        if (count === 0) {
          await prisma.room.update({
            where: { id: membership.roomId },
            data: { status: 'CLOSED' },
          });
          io.to(membership.roomId).emit('room:closed', { roomId: membership.roomId });
        }
      }
    } catch {
      // Disconnect cleanup errors should not crash anything
    }
  });
}
