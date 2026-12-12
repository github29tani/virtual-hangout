import type { Server, Socket } from 'socket.io';
import { gameEngine } from '../services/gameEngine.js';
import { onlineUsers } from './social.js';
import { prisma } from '../database/prisma.js';

async function emitGameState(io: Server, roomId: string, sessionId: string) {
  // Re-fetch and emit a per-viewer-safe state to the room.
  const session = await prisma.gameSession.findUnique({
    where: { id: sessionId },
    include: { players: { include: { user: { select: { displayName: true } } } }, room: true },
  });
  if (!session) return;

  // Emit base state (words masked for non-drawer viewers).
  const base = await gameEngine.getPublicSession(sessionId);
  if (!base) return;
  io.to(roomId).emit('game:state', base);

  // Drawing games: privately tell the drawer the word.
  if (session.gameType === 'DRAWING' && session.status === 'ACTIVE') {
    const state = JSON.parse(session.state as string);
    const drawerSocket = onlineUsers.get(state.drawer);
    if (drawerSocket && state.word) {
      io.to(drawerSocket).emit('game:drawer-word', { word: state.word });
    }
  }
}

export function setupGameEvents(io: Server, socket: Socket) {
  const userId = socket.data.userId as string;

  socket.on('game:join', async (data: { roomId: string; gameType: string }, ack) => {
    try {
      const session = await gameEngine.joinGame(data.roomId, userId, data.gameType);
      await emitGameState(io, data.roomId, session.id);
      ack?.({ ok: true, session });
    } catch (e) {
      ack?.({ ok: false, error: e instanceof Error ? e.message : 'Failed to join game' });
    }
  });

  socket.on('game:leave', async (data: { roomId: string; sessionId: string }, ack) => {
    try {
      if (!data?.sessionId) return ack?.({ ok: false, error: 'sessionId is required' });
      const session = await prisma.gameSession.findUnique({ where: { id: data.sessionId } });
      if (!session || session.roomId !== data.roomId) {
        return ack?.({ ok: false, error: 'Session not found' });
      }
      const updated = await gameEngine.leaveGame(data.sessionId, userId);
      if (updated) await emitGameState(io, data.roomId, updated.id);
      ack?.({ ok: true });
    } catch (e) {
      ack?.({ ok: false, error: e instanceof Error ? e.message : 'Failed to leave game' });
    }
  });

  socket.on('game:start', async (data: { roomId: string; sessionId: string }, ack) => {
    try {
      if (!data?.sessionId) return ack?.({ ok: false, error: 'sessionId is required' });
      const session = await gameEngine.startGame(data.sessionId, userId);
      await emitGameState(io, data.roomId, session.id);
      ack?.({ ok: true, session });
    } catch (e) {
      ack?.({ ok: false, error: e instanceof Error ? e.message : 'Failed to start game' });
    }
  });

  socket.on('game:move', async (data: { roomId: string; sessionId: string; move: unknown }, ack) => {
    try {
      if (!data?.sessionId) return ack?.({ ok: false, error: 'sessionId is required' });
      const sessionRow = await prisma.gameSession.findUnique({ where: { id: data.sessionId } });
      if (!sessionRow || sessionRow.roomId !== data.roomId) {
        return ack?.({ ok: false, error: 'Session not found' });
      }
      const result = await gameEngine.makeMove(data.sessionId, userId, data.move);
      await emitGameState(io, data.roomId, result.session.id);
      if (result.finished) {
        io.to(data.roomId).emit('game:finished', { session: result.session, winner: result.winner });
      }
      ack?.({ ok: true });
    } catch (e) {
      ack?.({ ok: false, error: e instanceof Error ? e.message : 'Invalid move' });
    }
  });

  socket.on('game:restart', async (data: { roomId: string; sessionId: string }, ack) => {
    try {
      if (!data?.sessionId) return ack?.({ ok: false, error: 'sessionId is required' });
      const sessionRow = await prisma.gameSession.findUnique({ where: { id: data.sessionId } });
      if (!sessionRow || sessionRow.roomId !== data.roomId) {
        return ack?.({ ok: false, error: 'Session not found' });
      }
      const session = await gameEngine.restartGame(data.sessionId, userId);
      await emitGameState(io, data.roomId, session.id);
      ack?.({ ok: true, session });
    } catch (e) {
      ack?.({ ok: false, error: e instanceof Error ? e.message : 'Failed to restart game' });
    }
  });
}
