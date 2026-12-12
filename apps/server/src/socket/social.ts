import type { Server, Socket } from 'socket.io';
import { prisma } from '../database/prisma.js';

// Map of userId -> socketId for presence
export const onlineUsers = new Map<string, string>();

export function setupSocialEvents(io: Server, socket: Socket) {
  const userId = socket.data.userId as string;

  // Track online presence
  onlineUsers.set(userId, socket.id);
  socket.broadcast.emit('user:presence', { userId, online: true });

  socket.on('disconnect', () => {
    onlineUsers.delete(userId);
    socket.broadcast.emit('user:presence', { userId, online: false });
  });
}

export function emitNotification(io: Server, userId: string, notification: object) {
  const socketId = onlineUsers.get(userId);
  if (socketId) {
    io.to(socketId).emit('notification:new', notification);
  }
}
