import type { Server as HttpServer } from 'node:http';
import { Server as IOServer, type Socket } from 'socket.io';
import { corsOrigins, env } from '../config/env.js';
import { verifyAccessToken } from '../services/tokenService.js';
import { prisma } from '../database/prisma.js';
import { registerRoomEvents } from './rooms.js';
import { setupPlaybackEvents, startPlaybackSync } from './playback.js';
import { setupChatEvents } from './chat.js';
import { setupWebRTCEvents } from './webrtc.js';
import { setupGameEvents } from './games.js';
import { setupSocialEvents } from './social.js';
import { setupActivityEvents } from './activities.js';

export interface AuthedSocket extends Socket {
  userId?: string;
  username?: string;
  role?: string;
}

export function createSocketServer(httpServer: HttpServer): IOServer {
  const io = new IOServer(httpServer, {
    cors: {
      origin: (origin, cb) => {
        if (!origin || corsOrigins.includes(origin) || origin === `http://localhost:${env.port}`) {
          cb(null, true);
        } else {
          cb(new Error('Not allowed by CORS'));
        }
      },
      credentials: true,
    },
  });

  io.use(async (socket: AuthedSocket, next) => {
    try {
      const token =
        (socket.handshake.auth?.token as string | undefined) ||
        (socket.handshake.headers.cookie as string | undefined);
      let raw: string | undefined;
      if (token?.startsWith('vh_access=')) {
        raw = token.slice('vh_access='.length).split(';')[0].trim();
      } else if (token) {
        const match = /(?:^|;\s*)vh_access=([^;]+)/.exec(token);
        raw = match?.[1] ?? token;
      } else {
        raw = token;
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
    socket.data.userId = socket.userId;
    socket.emit('hello', { userId: socket.userId, username: socket.username });
    registerRoomEvents(io, socket);
    setupPlaybackEvents(io, socket);
    setupChatEvents(io, socket);
    setupWebRTCEvents(io, socket);
    setupGameEvents(io, socket);
    setupSocialEvents(io, socket);
    setupActivityEvents(io, socket);
  });

  startPlaybackSync(io);

  return io;
}
