import type { Server as HttpServer } from 'node:http';
import { Server as IOServer, type Socket } from 'socket.io';
import { corsOrigins } from '../config/env.js';
import { verifyAccessToken } from '../services/tokenService.js';
import { prisma } from '../database/prisma.js';

export interface AuthedSocket extends Socket {
  userId?: string;
  username?: string;
  role?: string;
}

/**
 * Socket.IO server with JWT handshake authentication. Event registration
 * per domain is added by later features (rooms, chat, playback, ...).
 */
export function createSocketServer(httpServer: HttpServer): IOServer {
  const io = new IOServer(httpServer, {
    cors: { origin: corsOrigins, credentials: true },
  });

  io.use(async (socket: AuthedSocket, next) => {
    try {
      const token =
        (socket.handshake.auth?.token as string | undefined) ??
        (socket.handshake.headers.cookie as string | undefined);
      let raw: string | undefined = token;
      if (token && !token.includes(' ')) {
        raw = token;
      } else if (token?.startsWith('vh_access=')) {
        raw = token.slice('vh_access='.length);
      } else if (token) {
        // parse cookie header
        const match = /(?:^|;\s*)vh_access=([^;]+)/.exec(token);
        raw = match?.[1];
      }
      if (!raw) return next(new Error('Unauthorized'));
      const payload = verifyAccessToken(raw);
      const user = await prisma.user.findUnique({ where: { id: payload.sub } });
      if (!user || user.status !== 'ACTIVE') return next(new Error('Unauthorized'));
      socket.userId = user.id;
      socket.username = user.username;
      socket.role = user.role;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket: AuthedSocket) => {
    socket.emit('hello', { userId: socket.userId, username: socket.username });
  });

  return io;
}
