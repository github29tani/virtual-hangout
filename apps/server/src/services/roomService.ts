/**
 * Room service — all business logic for rooms, membership, invitations, lifecycle.
 */
import argon2 from 'argon2';
import crypto from 'node:crypto';
import { prisma } from '../database/prisma.js';
import { HttpError } from '../utils/httpError.js';
import type { CreateRoomInput, UpdateRoomInput, JoinRoomInput, CreateInvitationInput } from '../validators/rooms.js';

// Extra fields stored in Room.description as a JSON suffix (feature toggles + language)
// to avoid schema changes. We store them as a separate JSON column embedded via description
// field split. Actually we store them in a lightweight metadata field approach using the
// existing schema's description — but that would be messy. Instead we'll use a simple
// convention: store feature toggles in the room's name/description metadata via a
// parseable suffix. Actually the cleanest approach given the existing schema is to store
// the metadata (featureToggles, language) serialized inside the description as a JSON
// prefix before the user description. We use a dedicated separator that's not in
// normal text.

// Better: since the schema has `description` as optional String, we store metadata as
// JSON in the description field using a recognizable prefix. The user-visible description
// is stored inside this JSON.
// Schema: description field stores JSON: { desc?: string, chat: bool, games: bool, music: bool, screen: bool, language: string }

const META_PREFIX = '\u0000meta:';

function encodeDescription(opts: {
  description?: string | null;
  chatEnabled?: boolean;
  gamesEnabled?: boolean;
  musicEnabled?: boolean;
  screenShareEnabled?: boolean;
  language?: string;
}): string {
  return (
    META_PREFIX +
    JSON.stringify({
      desc: opts.description ?? '',
      chat: opts.chatEnabled ?? true,
      games: opts.gamesEnabled ?? true,
      music: opts.musicEnabled ?? true,
      screen: opts.screenShareEnabled ?? true,
      lang: opts.language ?? 'en',
    })
  );
}

function decodeDescription(raw: string | null | undefined): {
  description: string | null;
  chatEnabled: boolean;
  gamesEnabled: boolean;
  musicEnabled: boolean;
  screenShareEnabled: boolean;
  language: string;
} {
  if (!raw || !raw.startsWith(META_PREFIX)) {
    return {
      description: raw ?? null,
      chatEnabled: true,
      gamesEnabled: true,
      musicEnabled: true,
      screenShareEnabled: true,
      language: 'en',
    };
  }
  try {
    const obj = JSON.parse(raw.slice(META_PREFIX.length)) as Record<string, unknown>;
    return {
      description: (obj.desc as string) || null,
      chatEnabled: obj.chat !== false,
      gamesEnabled: obj.games !== false,
      musicEnabled: obj.music !== false,
      screenShareEnabled: obj.screen !== false,
      language: (obj.lang as string) || 'en',
    };
  } catch {
    return {
      description: raw,
      chatEnabled: true,
      gamesEnabled: true,
      musicEnabled: true,
      screenShareEnabled: true,
      language: 'en',
    };
  }
}

function sanitizeRoom(room: {
  id: string;
  name: string;
  description: string | null;
  type: string;
  visibility: string;
  passwordHash: string | null;
  hostId: string;
  maxParticipants: number;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  const meta = decodeDescription(room.description);
  return {
    id: room.id,
    name: room.name,
    description: meta.description,
    type: room.type,
    visibility: room.visibility,
    hasPassword: room.passwordHash !== null,
    hostId: room.hostId,
    maxParticipants: room.maxParticipants,
    status: room.status,
    chatEnabled: meta.chatEnabled,
    gamesEnabled: meta.gamesEnabled,
    musicEnabled: meta.musicEnabled,
    screenShareEnabled: meta.screenShareEnabled,
    language: meta.language,
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
  };
}

// ─── Room CRUD ───────────────────────────────────────────────────────────────

export async function createRoom(userId: string, input: CreateRoomInput) {
  const passwordHash = input.password ? await argon2.hash(input.password) : null;
  const descriptionField = encodeDescription({
    description: input.description,
    chatEnabled: input.chatEnabled,
    gamesEnabled: input.gamesEnabled,
    musicEnabled: input.musicEnabled,
    screenShareEnabled: input.screenShareEnabled,
    language: input.language,
  });

  const room = await prisma.room.create({
    data: {
      name: input.name,
      description: descriptionField,
      type: input.type,
      visibility: input.visibility,
      passwordHash,
      hostId: userId,
      maxParticipants: input.maxParticipants,
      status: 'ACTIVE',
      members: {
        create: {
          userId,
          role: 'HOST',
          status: 'ACTIVE',
        },
      },
    },
  });

  return sanitizeRoom(room);
}

export async function getRooms(opts: {
  visibility?: 'PUBLIC' | 'PRIVATE';
  type?: string;
  search?: string;
  language?: string;
  page?: number;
  limit?: number;
}) {
  const page = Math.max(1, opts.page ?? 1);
  const limit = Math.min(50, Math.max(1, opts.limit ?? 20));
  const skip = (page - 1) * limit;

  const rooms = await prisma.room.findMany({
    where: {
      status: 'ACTIVE',
      visibility: opts.visibility ?? 'PUBLIC',
      ...(opts.type ? { type: opts.type } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
    skip,
    include: {
      _count: { select: { members: { where: { status: 'ACTIVE' } } } },
      host: { select: { id: true, username: true, displayName: true, avatar: true } },
    },
  });

  // Apply search filter (SQLite has limited LIKE support, do it in JS)
  const filtered = opts.search
    ? rooms.filter((r) =>
        r.name.toLowerCase().includes(opts.search!.toLowerCase()) ||
        (r.description ?? '').toLowerCase().includes(opts.search!.toLowerCase()),
      )
    : rooms;

  // Filter by language if specified
  const result = filtered.filter((r) => {
    if (!opts.language) return true;
    const meta = decodeDescription(r.description);
    return meta.language === opts.language;
  });

  return result.map((room) => ({
    ...sanitizeRoom(room),
    participantCount: room._count.members,
    host: room.host,
  }));
}

export async function getRoomById(roomId: string, requestingUserId?: string) {
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    include: {
      _count: { select: { members: { where: { status: 'ACTIVE' } } } },
      host: { select: { id: true, username: true, displayName: true, avatar: true } },
    },
  });

  if (!room) throw HttpError.notFound('Room not found');
  if (room.status === 'CLOSED') throw HttpError.notFound('Room is closed');

  // Private rooms: only return details to members
  if (room.visibility === 'PRIVATE' && requestingUserId) {
    const membership = await prisma.roomMember.findUnique({
      where: { roomId_userId: { roomId, userId: requestingUserId } },
    });
    if (!membership || membership.status !== 'ACTIVE') {
      throw HttpError.forbidden('You must be a member to view this private room');
    }
  } else if (room.visibility === 'PRIVATE' && !requestingUserId) {
    throw HttpError.forbidden('This is a private room');
  }

  return {
    ...sanitizeRoom(room),
    participantCount: room._count.members,
    host: room.host,
  };
}

export async function updateRoom(roomId: string, hostId: string, input: UpdateRoomInput) {
  const room = await prisma.room.findUnique({ where: { id: roomId } });
  if (!room) throw HttpError.notFound('Room not found');
  if (room.hostId !== hostId) throw HttpError.forbidden('Only the host can update room settings');
  if (room.status === 'CLOSED') throw HttpError.badRequest('Cannot update a closed room');

  // Decode existing meta
  const existing = decodeDescription(room.description);

  const passwordHash =
    input.password === null
      ? null
      : input.password !== undefined
      ? await argon2.hash(input.password)
      : room.passwordHash;

  const descriptionField = encodeDescription({
    description: input.description !== undefined ? input.description : existing.description,
    chatEnabled: input.chatEnabled !== undefined ? input.chatEnabled : existing.chatEnabled,
    gamesEnabled: input.gamesEnabled !== undefined ? input.gamesEnabled : existing.gamesEnabled,
    musicEnabled: input.musicEnabled !== undefined ? input.musicEnabled : existing.musicEnabled,
    screenShareEnabled: input.screenShareEnabled !== undefined ? input.screenShareEnabled : existing.screenShareEnabled,
    language: input.language !== undefined ? input.language : existing.language,
  });

  const updated = await prisma.room.update({
    where: { id: roomId },
    data: {
      name: input.name ?? room.name,
      description: descriptionField,
      visibility: input.visibility ?? room.visibility,
      passwordHash,
      maxParticipants: input.maxParticipants ?? room.maxParticipants,
    },
  });

  return sanitizeRoom(updated);
}

export async function closeRoom(roomId: string, hostId: string) {
  const room = await prisma.room.findUnique({ where: { id: roomId } });
  if (!room) throw HttpError.notFound('Room not found');
  if (room.hostId !== hostId) throw HttpError.forbidden('Only the host can close the room');

  await prisma.$transaction([
    prisma.room.update({ where: { id: roomId }, data: { status: 'CLOSED' } }),
    prisma.roomMember.updateMany({
      where: { roomId, status: 'ACTIVE' },
      data: { status: 'LEFT', leftAt: new Date() },
    }),
  ]);
}

export async function lockRoom(roomId: string, hostId: string, locked: boolean) {
  const room = await prisma.room.findUnique({ where: { id: roomId } });
  if (!room) throw HttpError.notFound('Room not found');
  if (room.hostId !== hostId) throw HttpError.forbidden('Only the host can lock/unlock the room');

  return prisma.room.update({
    where: { id: roomId },
    data: { status: locked ? 'LOCKED' : 'ACTIVE' },
  });
}

// ─── Membership ──────────────────────────────────────────────────────────────

export async function joinRoom(roomId: string, userId: string, input: JoinRoomInput) {
  const room = await prisma.room.findUnique({ where: { id: roomId } });
  if (!room) throw HttpError.notFound('Room not found');
  if (room.status === 'CLOSED') throw HttpError.badRequest('This room is closed');
  if (room.status === 'LOCKED') throw HttpError.badRequest('This room is locked');

  // Check ban
  const ban = await prisma.roomBan.findUnique({
    where: { roomId_userId: { roomId, userId } },
  });
  if (ban) throw HttpError.forbidden('You have been banned from this room');

  // Check existing membership
  const existing = await prisma.roomMember.findUnique({
    where: { roomId_userId: { roomId, userId } },
  });
  if (existing?.status === 'ACTIVE') {
    // Already in room — return current membership (reconnection)
    return existing;
  }

  // Password check for password-protected rooms
  if (room.passwordHash) {
    if (!input.password) throw HttpError.badRequest('This room requires a password');
    const valid = await argon2.verify(room.passwordHash, input.password);
    if (!valid) throw HttpError.badRequest('Incorrect room password');
  }

  // For private rooms without password, check invitation separately (handled by join-by-code flow)
  // Here we just validate capacity
  const memberCount = await prisma.roomMember.count({
    where: { roomId, status: 'ACTIVE' },
  });
  if (memberCount >= room.maxParticipants) {
    throw HttpError.badRequest(`Room is full (${room.maxParticipants} participants max)`);
  }

  if (existing) {
    // Re-joining after leaving/being removed
    return prisma.roomMember.update({
      where: { id: existing.id },
      data: { status: 'ACTIVE', leftAt: null, kickedAt: null, joinedAt: new Date() },
    });
  }

  return prisma.roomMember.create({
    data: { roomId, userId, role: 'MEMBER', status: 'ACTIVE' },
  });
}

export async function leaveRoom(roomId: string, userId: string) {
  const member = await prisma.roomMember.findUnique({
    where: { roomId_userId: { roomId, userId } },
  });
  if (!member || member.status !== 'ACTIVE') throw HttpError.badRequest('You are not in this room');

  const room = await prisma.room.findUnique({ where: { id: roomId } });
  if (!room) throw HttpError.notFound('Room not found');

  await prisma.roomMember.update({
    where: { id: member.id },
    data: { status: 'LEFT', leftAt: new Date() },
  });

  // If host left, transfer or close
  if (room.hostId === userId) {
    await handleHostLeft(roomId, userId, room);
  }

  // If no active members remain, mark room closed
  await cleanupEmptyRoom(roomId);
}

export async function getRoomMembers(roomId: string, requestingUserId: string) {
  const room = await prisma.room.findUnique({ where: { id: roomId } });
  if (!room) throw HttpError.notFound('Room not found');

  // Private rooms: only members can see the member list
  if (room.visibility === 'PRIVATE') {
    const membership = await prisma.roomMember.findUnique({
      where: { roomId_userId: { roomId, userId: requestingUserId } },
    });
    if (!membership || membership.status !== 'ACTIVE') {
      throw HttpError.forbidden('You must be a member to view participants');
    }
  }

  const members = await prisma.roomMember.findMany({
    where: { roomId, status: 'ACTIVE' },
    orderBy: { joinedAt: 'asc' },
    include: {
      user: { select: { id: true, username: true, displayName: true, avatar: true } },
    },
  });

  return members.map((m) => ({
    id: m.id,
    userId: m.userId,
    role: m.role,
    joinedAt: m.joinedAt,
    user: m.user,
  }));
}

// ─── Host lifecycle ───────────────────────────────────────────────────────────

/**
 * When host leaves/disconnects: find the earliest-joined remaining ACTIVE member
 * and promote them. If no one is left, close the room.
 */
export async function handleHostLeft(roomId: string, hostUserId: string, room?: { id: string; hostId: string; status?: string } | null) {
  const r = room ?? await prisma.room.findUnique({ where: { id: roomId } });
  if (!r || r.status === 'CLOSED') return null;

  // Find earliest-joined remaining active member (excluding the departing host)
  const nextHost = await prisma.roomMember.findFirst({
    where: { roomId, status: 'ACTIVE', userId: { not: hostUserId } },
    orderBy: { joinedAt: 'asc' },
  });

  if (!nextHost) {
    // No members left — close room
    await prisma.room.update({ where: { id: roomId }, data: { status: 'CLOSED' } });
    return null;
  }

  // Transfer host to next member
  await prisma.$transaction([
    prisma.room.update({ where: { id: roomId }, data: { hostId: nextHost.userId } }),
    prisma.roomMember.update({ where: { id: nextHost.id }, data: { role: 'HOST' } }),
    // Demote old host's membership record if still there
    prisma.roomMember.updateMany({
      where: { roomId, userId: hostUserId, role: 'HOST' },
      data: { role: 'MEMBER' },
    }),
  ]);

  return nextHost;
}

export async function transferHost(roomId: string, currentHostId: string, newHostUserId: string) {
  const room = await prisma.room.findUnique({ where: { id: roomId } });
  if (!room) throw HttpError.notFound('Room not found');
  if (room.hostId !== currentHostId) throw HttpError.forbidden('Only the host can transfer host role');

  const newHostMember = await prisma.roomMember.findUnique({
    where: { roomId_userId: { roomId, userId: newHostUserId } },
  });
  if (!newHostMember || newHostMember.status !== 'ACTIVE') {
    throw HttpError.badRequest('Target user is not an active member of this room');
  }

  await prisma.$transaction([
    prisma.room.update({ where: { id: roomId }, data: { hostId: newHostUserId } }),
    prisma.roomMember.update({ where: { id: newHostMember.id }, data: { role: 'HOST' } }),
    prisma.roomMember.updateMany({
      where: { roomId, userId: currentHostId, role: 'HOST' },
      data: { role: 'MEMBER' },
    }),
  ]);
}

export async function updateMemberRole(
  roomId: string,
  requesterId: string,
  targetUserId: string,
  newRole: 'HOST' | 'MODERATOR' | 'MEMBER',
) {
  const room = await prisma.room.findUnique({ where: { id: roomId } });
  if (!room) throw HttpError.notFound('Room not found');
  if (room.hostId !== requesterId) throw HttpError.forbidden('Only the host can change member roles');

  if (newRole === 'HOST') {
    return transferHost(roomId, requesterId, targetUserId);
  }

  const targetMember = await prisma.roomMember.findUnique({
    where: { roomId_userId: { roomId, userId: targetUserId } },
  });
  if (!targetMember || targetMember.status !== 'ACTIVE') {
    throw HttpError.badRequest('Target user is not an active member');
  }

  await prisma.roomMember.update({
    where: { id: targetMember.id },
    data: { role: newRole },
  });
}

async function cleanupEmptyRoom(roomId: string) {
  const count = await prisma.roomMember.count({
    where: { roomId, status: 'ACTIVE' },
  });
  if (count === 0) {
    await prisma.room.update({
      where: { id: roomId },
      data: { status: 'CLOSED' },
    });
  }
}

// ─── Invitations ─────────────────────────────────────────────────────────────

function generateCode(): string {
  return crypto.randomBytes(6).toString('base64url').toUpperCase().slice(0, 8);
}

export async function createInvitation(roomId: string, createdBy: string, input: CreateInvitationInput) {
  const room = await prisma.room.findUnique({ where: { id: roomId } });
  if (!room) throw HttpError.notFound('Room not found');
  if (room.status === 'CLOSED') throw HttpError.badRequest('Cannot invite to a closed room');

  // Only members (host/mod) can create invitations
  const member = await prisma.roomMember.findUnique({
    where: { roomId_userId: { roomId, userId: createdBy } },
  });
  if (!member || member.status !== 'ACTIVE') {
    throw HttpError.forbidden('You must be a member to create invitations');
  }

  const expiresAt = new Date(Date.now() + input.expiresInHours * 60 * 60 * 1000);

  // Ensure unique code (retry up to 5 times)
  let code = '';
  for (let i = 0; i < 5; i++) {
    code = generateCode();
    const existing = await prisma.roomInvitation.findUnique({ where: { code } });
    if (!existing) break;
  }

  const invitation = await prisma.roomInvitation.create({
    data: { roomId, code, createdBy, expiresAt, maxUses: input.maxUses, uses: 0 },
  });

  return {
    id: invitation.id,
    code: invitation.code,
    roomId: invitation.roomId,
    expiresAt: invitation.expiresAt,
    maxUses: invitation.maxUses,
    uses: invitation.uses,
    url: `/join/${invitation.code}`,
  };
}

export async function resolveInvitation(code: string) {
  const invitation = await prisma.roomInvitation.findUnique({
    where: { code },
    include: { room: true },
  });

  if (!invitation) throw HttpError.notFound('Invitation not found');
  if (invitation.expiresAt < new Date()) throw HttpError.badRequest('Invitation has expired');
  if (invitation.uses >= invitation.maxUses) throw HttpError.badRequest('Invitation has reached its maximum uses');
  if (invitation.room.status === 'CLOSED') throw HttpError.badRequest('The room is closed');

  return {
    invitation,
    room: sanitizeRoom(invitation.room),
  };
}

export async function joinByCode(code: string, userId: string, password?: string) {
  const { invitation, room } = await resolveInvitation(code);

  // Join the room
  const member = await joinRoom(room.id, userId, { password });

  // Increment invitation uses
  await prisma.roomInvitation.update({
    where: { id: invitation.id },
    data: { uses: { increment: 1 } },
  });

  return { member, room };
}

export async function revokeInvitation(invitationId: string, userId: string) {
  const invitation = await prisma.roomInvitation.findUnique({
    where: { id: invitationId },
    include: { room: true },
  });
  if (!invitation) throw HttpError.notFound('Invitation not found');

  // Only host/moderator of the room can revoke
  const member = await prisma.roomMember.findUnique({
    where: { roomId_userId: { roomId: invitation.roomId, userId } },
  });
  if (!member || member.status !== 'ACTIVE' || !['HOST', 'MODERATOR'].includes(member.role)) {
    throw HttpError.forbidden('Only the host or moderator can revoke invitations');
  }

  await prisma.roomInvitation.delete({ where: { id: invitationId } });
}

// ─── Permission helpers ───────────────────────────────────────────────────────

export async function getMembership(roomId: string, userId: string) {
  return prisma.roomMember.findUnique({
    where: { roomId_userId: { roomId, userId } },
  });
}

export function isHost(role: string) {
  return role === 'HOST';
}

export function isModerator(role: string) {
  return role === 'MODERATOR' || role === 'HOST';
}

export function isMember(role: string) {
  return ['HOST', 'MODERATOR', 'MEMBER'].includes(role);
}

export function can(
  role: string,
  permission: 'manageRoom' | 'kick' | 'mute' | 'chat' | 'playback',
): boolean {
  switch (permission) {
    case 'manageRoom':
      return isHost(role);
    case 'kick':
    case 'mute':
      return isModerator(role);
    case 'chat':
    case 'playback':
      return isMember(role);
    default:
      return false;
  }
}
