import type { Response } from 'express';
import type { AuthedRequest } from '../middleware/authenticate.js';
import { ok, created } from '../utils/apiResponse.js';
import { HttpError } from '../utils/httpError.js';
import {
  createRoom,
  getRooms,
  getRoomById,
  updateRoom,
  closeRoom,
  lockRoom,
  joinRoom,
  leaveRoom,
  getRoomMembers,
  updateMemberRole,
  transferHost,
  createInvitation,
  joinByCode,
  revokeInvitation,
  resolveInvitation,
  moderateMember,
} from '../services/roomService.js';
import type { CreateRoomInput, UpdateRoomInput, JoinRoomInput, CreateInvitationInput } from '../validators/rooms.js';

// POST /rooms
export async function createRoomHandler(req: AuthedRequest, res: Response): Promise<void> {
  const user = req.user!;
  const input = req.body as CreateRoomInput;
  const room = await createRoom(user.id, input);
  created(res, { room });
}

// GET /rooms
export async function listRoomsHandler(req: AuthedRequest, res: Response): Promise<void> {
  const { type, search, language, page, limit } = req.query as Record<string, string | undefined>;
  const rooms = await getRooms({
    visibility: 'PUBLIC',
    type: type,
    search: search,
    language: language,
    page: page ? parseInt(page, 10) : undefined,
    limit: limit ? parseInt(limit, 10) : undefined,
  });
  ok(res, { rooms });
}

// GET /rooms/:roomId
export async function getRoomHandler(req: AuthedRequest, res: Response): Promise<void> {
  const { roomId } = req.params;
  const userId = req.user?.id;
  const room = await getRoomById(roomId, userId);
  ok(res, { room });
}

// PATCH /rooms/:roomId
export async function updateRoomHandler(req: AuthedRequest, res: Response): Promise<void> {
  const user = req.user!;
  const { roomId } = req.params;
  const input = req.body as UpdateRoomInput;
  const room = await updateRoom(roomId, user.id, input);
  ok(res, { room });
}

// DELETE /rooms/:roomId (close)
export async function closeRoomHandler(req: AuthedRequest, res: Response): Promise<void> {
  const user = req.user!;
  const { roomId } = req.params;
  await closeRoom(roomId, user.id);
  ok(res, { message: 'Room closed' });
}

// PATCH /rooms/:roomId/lock
export async function lockRoomHandler(req: AuthedRequest, res: Response): Promise<void> {
  const user = req.user!;
  const { roomId } = req.params;
  const { locked } = req.body as { locked: boolean };
  if (typeof locked !== 'boolean') throw HttpError.badRequest('locked must be a boolean');
  await lockRoom(roomId, user.id, locked);
  ok(res, { message: locked ? 'Room locked' : 'Room unlocked' });
}

// POST /rooms/:roomId/join
export async function joinRoomHandler(req: AuthedRequest, res: Response): Promise<void> {
  const user = req.user!;
  const { roomId } = req.params;
  const input = req.body as JoinRoomInput;
  const member = await joinRoom(roomId, user.id, input);
  ok(res, { member });
}

// POST /rooms/:roomId/leave
export async function leaveRoomHandler(req: AuthedRequest, res: Response): Promise<void> {
  const user = req.user!;
  const { roomId } = req.params;
  await leaveRoom(roomId, user.id);
  ok(res, { message: 'Left room' });
}

// GET /rooms/:roomId/members
export async function getRoomMembersHandler(req: AuthedRequest, res: Response): Promise<void> {
  const user = req.user!;
  const { roomId } = req.params;
  const members = await getRoomMembers(roomId, user.id);
  ok(res, { members });
}

// PATCH /rooms/:roomId/members/:userId
export async function updateMemberRoleHandler(req: AuthedRequest, res: Response): Promise<void> {
  const user = req.user!;
  const { roomId, userId: targetUserId } = req.params;
  const { role } = req.body as { role: string };
  if (!['HOST', 'MODERATOR', 'MEMBER'].includes(role)) {
    throw HttpError.badRequest('Invalid role');
  }
  await updateMemberRole(roomId, user.id, targetUserId, role as 'HOST' | 'MODERATOR' | 'MEMBER');
  ok(res, { message: 'Role updated' });
}

// POST /rooms/:roomId/transfer-host
export async function transferHostHandler(req: AuthedRequest, res: Response): Promise<void> {
  const user = req.user!;
  const { roomId } = req.params;
  const { userId: newHostUserId } = req.body as { userId: string };
  if (!newHostUserId) throw HttpError.badRequest('userId is required');
  await transferHost(roomId, user.id, newHostUserId);
  ok(res, { message: 'Host transferred' });
}

// POST /rooms/:roomId/invitations
export async function createInvitationHandler(req: AuthedRequest, res: Response): Promise<void> {
  const user = req.user!;
  const { roomId } = req.params;
  const input = req.body as CreateInvitationInput;
  const invitation = await createInvitation(roomId, user.id, input);
  created(res, { invitation });
}

// POST /rooms/join-by-code
export async function joinByCodeHandler(req: AuthedRequest, res: Response): Promise<void> {
  const user = req.user!;
  const { code, password } = req.body as { code: string; password?: string };
  if (!code) throw HttpError.badRequest('code is required');
  const result = await joinByCode(code, user.id, password);
  ok(res, result);
}

// GET /rooms/invite/:code (resolve without joining)
export async function resolveInviteHandler(req: AuthedRequest, res: Response): Promise<void> {
  const { code } = req.params;
  const { room } = await resolveInvitation(code);
  ok(res, { room });
}

// DELETE /rooms/invitations/:invitationId
export async function revokeInvitationHandler(req: AuthedRequest, res: Response): Promise<void> {
  const user = req.user!;
  const { invitationId } = req.params;
  await revokeInvitation(invitationId, user.id);
  ok(res, { message: 'Invitation revoked' });
}

// POST /rooms/:roomId/members/:userId/moderate  { action: REMOVE|BAN|MUTE|UNMUTE, reason? }
export async function moderateMemberHandler(req: AuthedRequest, res: Response): Promise<void> {
  const user = req.user!;
  const { roomId, userId: targetUserId } = req.params;
  const { action, reason } = req.body as { action: string; reason?: string };
  if (!['REMOVE', 'BAN', 'MUTE', 'UNMUTE'].includes(action)) {
    throw HttpError.badRequest('Invalid moderation action');
  }
  const result = await moderateMember(
    roomId,
    user.id,
    targetUserId,
    action as 'REMOVE' | 'BAN' | 'MUTE' | 'UNMUTE',
    reason,
  );
  ok(res, result);
}
