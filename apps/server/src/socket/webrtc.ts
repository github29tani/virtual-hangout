import type { Server, Socket } from 'socket.io';
import { roomService } from '../services/roomService.js';
import { env } from '../config/env.js';


function sanitizeSignal(signal: unknown): unknown {
  // SDP offers/answers and ICE candidates are JSON blobs; cap size to avoid abuse.
  try {
    const s = JSON.stringify(signal);
    if (s.length > 64 * 1024) return null;
    return signal;
  } catch {
    return null;
  }
}

export function setupWebRTCEvents(io: Server, socket: Socket) {
  const userId = socket.data.userId as string;

  const relay = async (
    event: string,
    data: { roomId?: string; toUserId?: string; payload?: unknown },
    ack?: (r: { ok: boolean; error?: string }) => void,
  ) => {
    try {
      if (!data?.roomId || !data?.toUserId) {
        return ack?.({ ok: false, error: 'roomId and toUserId are required' });
      }
      if (data.toUserId === userId) return ack?.({ ok: false, error: 'Cannot signal yourself' });
      const isMember = await roomService.isMember(data.roomId, userId);
      if (!isMember) return ack?.({ ok: false, error: 'Not a room member' });
      const signal = sanitizeSignal(data.payload);
      if (signal === null) return ack?.({ ok: false, error: 'Invalid signal payload' });
      socket.to(data.roomId).emit(event, { fromUserId: userId, toUserId: data.toUserId, payload: signal });
      ack?.({ ok: true });
    } catch (e) {
      ack?.({ ok: false, error: e instanceof Error ? e.message : 'Failed' });
    }
  };

  socket.on('webrtc:offer', (data: any, ack?: any) => relay('webrtc:offer', { ...data, payload: data?.offer }, ack));
  socket.on('webrtc:answer', (data: any, ack?: any) => relay('webrtc:answer', { ...data, payload: data?.answer }, ack));
  socket.on('webrtc:ice-candidate', (data: any, ack?: any) => relay('webrtc:ice-candidate', { ...data, payload: data?.candidate }, ack));

  // ─── Media state ─────────────────────────────────────────────────────────────
  const mediaState = async (data: { roomId?: string; field: 'muted' | 'cameraEnabled'; value: boolean }) => {
    try {
      if (!data?.roomId) return;
      const isMember = await roomService.isMember(data.roomId, userId);
      if (!isMember) return;
      socket.to(data.roomId).emit(`media:${data.field === 'muted' ? 'microphone-updated' : 'camera-updated'}`, {
        userId,
        [data.field]: data.value,
      });
    } catch {
      // ignore
    }
  };

  socket.on('media:microphone-updated', (data: { roomId: string; muted: boolean }) =>
    mediaState({ roomId: data?.roomId, field: 'muted', value: !!data?.muted }),
  );
  socket.on('media:camera-updated', (data: { roomId: string; enabled: boolean }) =>
    mediaState({ roomId: data?.roomId, field: 'cameraEnabled', value: !!data?.enabled }),
  );

  // ─── Screen share ────────────────────────────────────────────────────────────
  socket.on('screen:start', async (data: { roomId: string }, ack?: any) => {
    try {
      if (!data?.roomId) return ack?.({ ok: false, error: 'roomId required' });
      const isMember = await roomService.isMember(data.roomId, userId);
      if (!isMember) return ack?.({ ok: false, error: 'Not a room member' });
      io.to(data.roomId).emit('screen:presenter-changed', { userId });
      ack?.({ ok: true });
    } catch (e) {
      ack?.({ ok: false, error: e instanceof Error ? e.message : 'Failed' });
    }
  });

  socket.on('screen:stop', async (data: { roomId: string }, ack?: any) => {
    try {
      if (!data?.roomId) return ack?.({ ok: false, error: 'roomId required' });
      io.to(data.roomId).emit('screen:presenter-changed', { userId: null });
      ack?.({ ok: true });
    } catch (e) {
      ack?.({ ok: false, error: e instanceof Error ? e.message : 'Failed' });
    }
  });
}

/** ICE server configuration for WebRTC peers (TURN credentials stay server-side). */
export function iceServersConfig() {
  const servers: Array<Record<string, unknown>> = [{ urls: 'stun:stun.l.google.com:19302' }];
  const turnUrl = process.env.TURN_URL;
  if (turnUrl) {
    servers.push({
      urls: turnUrl,
      username: process.env.TURN_USERNAME,
      credential: process.env.TURN_CREDENTIAL,
    });
  }
  void env; // reserved for future ICE tuning
  return { iceServers: servers };
}
