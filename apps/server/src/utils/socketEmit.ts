import type { Request } from 'express';
import type { Server as IOServer } from 'socket.io';

/** Emit an event to every socket in a Socket.IO room (no-op if io unavailable, e.g. tests). */
export function emitToRoom(req: Request, event: string, payload: unknown): void {
  const io = (req as any).io as IOServer | undefined;
  io?.to((payload as any)?.roomId ?? '').emit(event, payload);
}
