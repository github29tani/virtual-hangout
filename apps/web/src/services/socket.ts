import { io, type Socket } from 'socket.io-client';
import type { RoomState, RoomMember } from '../types/api.ts';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL ?? '';

type AckResult<T = unknown> = { ok: true; data?: T } | { ok: false; error: string };

let socket: Socket | null = null;
let connectToken: string | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io(SOCKET_URL, {
      withCredentials: true,
      autoConnect: false,
      auth: (cb) => {
        // Send token from cookie if available (extracted by the socket middleware)
        cb(connectToken ? { token: connectToken } : {});
      },
    });
  }
  return socket;
}

export function connectSocket(token?: string): void {
  if (token) connectToken = token;
  const s = getSocket();
  if (!s.connected) s.connect();
}

export function disconnectSocket(): void {
  socket?.disconnect();
}

// ─── Room socket actions ──────────────────────────────────────────────────

export function socketJoinRoom(
  roomId: string,
  password?: string,
): Promise<AckResult<{ roomId: string }>> {
  return new Promise((resolve) => {
    getSocket().emit('room:join', { roomId, password }, (result: AckResult<{ roomId: string }>) => {
      resolve(result);
    });
  });
}

export function socketLeaveRoom(roomId: string): Promise<AckResult> {
  return new Promise((resolve) => {
    getSocket().emit('room:leave', { roomId }, (result: AckResult) => {
      resolve(result);
    });
  });
}

export function socketGetRoomState(roomId: string): Promise<AckResult<RoomState>> {
  return new Promise((resolve) => {
    getSocket().emit('room:get-state', { roomId }, (result: AckResult<RoomState>) => {
      resolve(result);
    });
  });
}

// ─── Room socket event subscriptions ─────────────────────────────────────

type Unsubscribe = () => void;

export function onRoomState(cb: (state: RoomState) => void): Unsubscribe {
  const s = getSocket();
  s.on('room:state', cb);
  return () => s.off('room:state', cb);
}

export function onRoomMemberJoined(cb: (data: { roomId: string; user: RoomMember['user'] }) => void): Unsubscribe {
  const s = getSocket();
  s.on('room:member-joined', cb);
  return () => s.off('room:member-joined', cb);
}

export function onRoomMemberLeft(cb: (data: { roomId: string; userId: string }) => void): Unsubscribe {
  const s = getSocket();
  s.on('room:member-left', cb);
  return () => s.off('room:member-left', cb);
}

export function onRoomClosed(cb: (data: { roomId: string }) => void): Unsubscribe {
  const s = getSocket();
  s.on('room:closed', cb);
  return () => s.off('room:closed', cb);
}

export function onRoomLocked(cb: (data: { roomId: string; locked: boolean }) => void): Unsubscribe {
  const s = getSocket();
  s.on('room:locked', cb);
  return () => s.off('room:locked', cb);
}

export function onRoomHostReassigned(cb: (data: { roomId: string; newHostId: string }) => void): Unsubscribe {
  const s = getSocket();
  s.on('room:host-reassigned', cb);
  return () => s.off('room:host-reassigned', cb);
}
