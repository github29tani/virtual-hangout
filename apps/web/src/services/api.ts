import type { ApiResponse, User, Room, RoomMember, RoomInvitation } from '../types/api.ts';

const BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

/** Absolute API URL for raw fetch() call sites. */
export function apiUrl(path: string): string {
  return `${BASE_URL}${path}`;
}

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

// ─── Settings / account ──────────────────────────────────────────────────────
export async function getMySettings(): Promise<{ settings: { theme: string; privacy: string; notificationPreferences: Record<string, boolean> } }> {
  return api.get('/users/me/settings');
}

export async function updateMySettings(data: Record<string, unknown>): Promise<{ settings: { theme: string; privacy: string; notificationPreferences: Record<string, boolean> } }> {
  return api.patch('/users/me/settings', data);
}

export async function deleteAccount(): Promise<void> {
  await api.delete('/users/me');
}

export async function getMyRooms(): Promise<{ rooms: import('../types/api.ts').MyRoom[] }> {
  return api.get('/users/me/rooms');
}

// ─── Friends / social ─────────────────────────────────────────────────────────
export async function getFriends(): Promise<import('../types/api.ts').FriendEntry[]> {
  return api.get('/friends');
}
export async function getFriendRequests(): Promise<import('../types/api.ts').FriendRequest[]> {
  return api.get('/friends/requests');
}
export async function sendFriendRequest(receiverId: string): Promise<unknown> {
  return api.post('/friends/requests', { receiverId });
}
export async function respondFriendRequest(requestId: string, accept: boolean): Promise<unknown> {
  return api.patch(`/friends/requests/${requestId}`, { accept });
}
export async function cancelFriendRequest(requestId: string): Promise<unknown> {
  return api.post(`/friends/requests/${requestId}/cancel`);
}
export async function removeFriend(userId: string): Promise<void> {
  await api.delete(`/friends/${userId}`);
}
export async function blockUser(userId: string): Promise<void> {
  await api.post(`/users/${userId}/block`);
}
export async function unblockUser(userId: string): Promise<void> {
  await api.delete(`/users/${userId}/block`);
}
export async function getBlocks(): Promise<import('../types/api.ts').UserBlock[]> {
  return api.get('/users/me/blocks');
}

// ─── Conversations / DMs ──────────────────────────────────────────────────────
export async function getConversations(): Promise<import('../types/api.ts').Conversation[]> {
  return api.get('/conversations');
}
export async function getOrCreateConversation(userId: string): Promise<{ id: string }> {
  return api.post('/conversations', { userId });
}
export async function getConversationMessages(conversationId: string): Promise<import('../types/api.ts').DirectMessage[]> {
  return api.get(`/conversations/${conversationId}/messages`);
}
export async function sendDirectMessage(conversationId: string, content: string): Promise<import('../types/api.ts').DirectMessage> {
  return api.post(`/conversations/${conversationId}/messages`, { content });
}
export async function markConversationRead(conversationId: string): Promise<void> {
  await api.post(`/conversations/${conversationId}/read`);
}

// ─── Notifications ────────────────────────────────────────────────────────────
export async function getNotifications(): Promise<import('../types/api.ts').AppNotification[]> {
  return api.get('/notifications');
}
export async function markNotificationRead(id: string): Promise<void> {
  await api.patch(`/notifications/${id}/read`, {});
}
export async function markAllNotificationsRead(): Promise<void> {
  await api.post('/notifications/read-all');
}
export async function deleteNotification(id: string): Promise<void> {
  await api.delete(`/notifications/${id}`);
}

// ─── Reports ──────────────────────────────────────────────────────────────────
export async function createReport(payload: {
  reportedUserId?: string;
  reportedRoomId?: string;
  reportedMessageId?: string;
  reason: string;
  description?: string;
}): Promise<unknown> {
  return api.post('/reports', payload);
}

// ─── Polls ────────────────────────────────────────────────────────────────────
export async function getActivePoll(roomId: string): Promise<import('../types/api.ts').Poll | null> {
  return api.get(`/rooms/${roomId}/polls/active`);
}
export async function createPoll(roomId: string, question: string, options: string[]): Promise<import('../types/api.ts').Poll> {
  return api.post(`/rooms/${roomId}/polls`, { question, options });
}
export async function votePoll(roomId: string, pollId: string, optionId: string): Promise<import('../types/api.ts').Poll> {
  return api.post(`/rooms/${roomId}/polls/${pollId}/vote`, { optionId });
}
export async function closePoll(roomId: string, pollId: string): Promise<import('../types/api.ts').Poll> {
  return api.post(`/rooms/${roomId}/polls/${pollId}/close`);
}

// ─── Moderation (room) ────────────────────────────────────────────────────────
export async function moderateMember(
  roomId: string,
  userId: string,
  action: 'REMOVE' | 'BAN' | 'MUTE' | 'UNMUTE',
  reason?: string,
): Promise<void> {
  await api.post(`/rooms/${roomId}/members/${userId}/moderate`, { action, reason });
}
export async function updateMemberRole(roomId: string, userId: string, role: 'HOST' | 'MODERATOR' | 'MEMBER'): Promise<void> {
  await api.patch(`/rooms/${roomId}/members/${userId}`, { role });
}
export async function lockRoom(roomId: string, locked: boolean): Promise<void> {
  await api.patch(`/rooms/${roomId}/lock`, { locked });
}
export async function deleteChatMessage(messageId: string): Promise<void> {
  await api.delete(`/messages/${messageId}`);
}

// ─── Admin ────────────────────────────────────────────────────────────────────
export async function adminStats(): Promise<import('../types/api.ts').AdminStats> {
  return api.get('/admin/stats');
}
export async function adminListUsers(params?: { q?: string; page?: number }): Promise<{ items: import('../types/api.ts').AdminUser[]; total: number }> {
  const q = params?.q ? `?q=${encodeURIComponent(params.q)}&page=${params.page ?? 1}` : `?page=${params?.page ?? 1}`;
  return api.get(`/admin/users${q}`);
}
export async function adminUpdateUserStatus(userId: string, status: string, reason?: string): Promise<void> {
  await api.patch(`/admin/users/${userId}/status`, { status, reason });
}
export async function adminListRooms(params?: { q?: string; page?: number }): Promise<{ items: Array<Room & { host?: { username: string; displayName: string } }>; total: number }> {
  const q = params?.q ? `?q=${encodeURIComponent(params.q)}&page=${params.page ?? 1}` : `?page=${params?.page ?? 1}`;
  return api.get(`/admin/rooms${q}`);
}
export async function adminCloseRoom(roomId: string, reason?: string): Promise<void> {
  await api.patch(`/admin/rooms/${roomId}/close`, { reason });
}
export async function adminListReports(params?: { status?: string; page?: number }): Promise<{ items: import('../types/api.ts').AdminReport[]; total: number }> {
  const q = params?.status ? `?status=${params.status}&page=${params?.page ?? 1}` : `?page=${params?.page ?? 1}`;
  return api.get(`/admin/reports${q}`);
}
export async function adminUpdateReport(reportId: string, status: string, notes?: string): Promise<void> {
  await api.patch(`/admin/reports/${reportId}`, { status, notes });
}
export async function adminAuditLogs(page = 1): Promise<{ items: import('../types/api.ts').AuditLog[]; total: number }> {
  return api.get(`/admin/audit-logs?page=${page}`);
}

// ─── WebRTC ───────────────────────────────────────────────────────────────────
export async function getIceServers(): Promise<{ iceServers: RTCIceServer[] }> {
  return api.get('/webrtc/config');
}
