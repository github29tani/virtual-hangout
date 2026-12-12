import type { ApiResponse, User, Room, RoomMember, RoomInvitation } from '../types/api.ts';

const BASE_URL = '/api/v1';

class ApiError extends Error {
  code: string;
  status: number;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const url = `${BASE_URL}${path}`;
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'include',
  });

  const json = (await res.json()) as ApiResponse<T> | { success: false; error: { code: string; message: string } };

  if (!json.success) {
    throw new ApiError(res.status, json.error.code, json.error.message);
  }

  return (json as ApiResponse<T>).data;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
};

// Auth
export async function register(payload: {
  fullName: string;
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
  acceptTerms: boolean;
}): Promise<{ user: User }> {
  return api.post('/auth/register', payload);
}

export async function login(payload: { identifier: string; password: string }): Promise<{ user: User }> {
  return api.post('/auth/login', payload);
}

export async function logout(): Promise<void> {
  await api.post('/auth/logout');
}

export async function refresh(): Promise<{ user: User }> {
  return api.post('/auth/refresh');
}

export async function getMe(): Promise<{ user: User }> {
  return api.get('/auth/me');
}

export async function forgotPassword(email: string): Promise<{ message: string; devMode?: boolean; resetToken?: string }> {
  return api.post('/auth/forgot-password', { email });
}

export async function resetPassword(payload: { token: string; password: string; confirmPassword: string }): Promise<{ message: string }> {
  return api.post('/auth/reset-password', payload);
}

// Users
export async function getProfile(username: string): Promise<{ user: User }> {
  return api.get(`/users/${username}`);
}

export async function updateProfile(data: Record<string, unknown>): Promise<{ user: User }> {
  return api.patch('/users/me', data);
}

export async function searchUsers(q: string): Promise<{ users: User[] }> {
  return api.get(`/users/search?q=${encodeURIComponent(q)}`);
}

// ─── Rooms ───────────────────────────────────────────────────────────────────

export interface CreateRoomPayload {
  name: string;
  description?: string;
  type: Room['type'];
  visibility: Room['visibility'];
  password?: string;
  maxParticipants?: number;
  chatEnabled?: boolean;
  gamesEnabled?: boolean;
  musicEnabled?: boolean;
  screenShareEnabled?: boolean;
  language?: string;
}

export async function createRoom(payload: CreateRoomPayload): Promise<{ room: Room }> {
  return api.post('/rooms', payload);
}

export async function listRooms(params?: {
  type?: string;
  search?: string;
  language?: string;
  page?: number;
  limit?: number;
}): Promise<{ rooms: Room[] }> {
  const query = params
    ? '?' +
      Object.entries(params)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
        .join('&')
    : '';
  return api.get(`/rooms${query}`);
}

export async function getRoom(roomId: string): Promise<{ room: Room }> {
  return api.get(`/rooms/${roomId}`);
}

export async function updateRoom(
  roomId: string,
  payload: Partial<CreateRoomPayload>,
): Promise<{ room: Room }> {
  return api.patch(`/rooms/${roomId}`, payload);
}

export async function deleteRoom(roomId: string): Promise<void> {
  await api.delete(`/rooms/${roomId}`);
}

export async function joinRoom(
  roomId: string,
  payload: { password?: string } = {},
): Promise<{ member: RoomMember }> {
  return api.post(`/rooms/${roomId}/join`, payload);
}

export async function leaveRoom(roomId: string): Promise<void> {
  await api.post(`/rooms/${roomId}/leave`);
}

export async function getRoomMembers(roomId: string): Promise<{ members: RoomMember[] }> {
  return api.get(`/rooms/${roomId}/members`);
}

export async function createInvitation(
  roomId: string,
  payload: { expiresInHours?: number; maxUses?: number } = {},
): Promise<{ invitation: RoomInvitation }> {
  return api.post(`/rooms/${roomId}/invitations`, payload);
}

export async function joinByCode(
  code: string,
  password?: string,
): Promise<{ member: RoomMember; room: Room }> {
  return api.post('/rooms/join-by-code', { code, password });
}

export async function resolveInviteCode(code: string): Promise<{ room: Room }> {
  return api.get(`/rooms/invite/${code}`);
}

export async function transferHost(roomId: string, userId: string): Promise<void> {
  await api.post(`/rooms/${roomId}/transfer-host`, { userId });
}
