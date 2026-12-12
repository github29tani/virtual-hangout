import { z } from 'zod';

export const ROOM_TYPES = ['WATCH_PARTY', 'MUSIC', 'HANGOUT', 'GAMING', 'SCREEN_SHARE'] as const;
export const ROOM_VISIBILITIES = ['PUBLIC', 'PRIVATE'] as const;

export const createRoomSchema = z.object({
  name: z.string().min(1).max(80).trim(),
  description: z.string().max(500).trim().optional(),
  type: z.enum(ROOM_TYPES).default('HANGOUT'),
  visibility: z.enum(ROOM_VISIBILITIES).default('PUBLIC'),
  password: z.string().min(4).max(100).optional(),
  maxParticipants: z.number().int().min(2).max(100).default(10),
  // feature toggles
  chatEnabled: z.boolean().default(true),
  gamesEnabled: z.boolean().default(true),
  musicEnabled: z.boolean().default(true),
  screenShareEnabled: z.boolean().default(true),
  voiceEnabled: z.boolean().default(true),
  videoEnabled: z.boolean().default(true),
  reactionsEnabled: z.boolean().default(true),
  allowParticipantPlaybackControl: z.boolean().default(false),
  allowGuests: z.boolean().default(false),
  requireHostApproval: z.boolean().default(false),
  language: z.string().max(10).default('en'),
});

export const updateRoomSchema = z.object({
  name: z.string().min(1).max(80).trim().optional(),
  description: z.string().max(500).trim().optional().nullable(),
  visibility: z.enum(ROOM_VISIBILITIES).optional(),
  password: z.string().min(4).max(100).optional().nullable(),
  maxParticipants: z.number().int().min(2).max(100).optional(),
  chatEnabled: z.boolean().optional(),
  gamesEnabled: z.boolean().optional(),
  musicEnabled: z.boolean().optional(),
  screenShareEnabled: z.boolean().optional(),
  voiceEnabled: z.boolean().optional(),
  videoEnabled: z.boolean().optional(),
  reactionsEnabled: z.boolean().optional(),
  allowParticipantPlaybackControl: z.boolean().optional(),
  allowGuests: z.boolean().optional(),
  requireHostApproval: z.boolean().optional(),
  language: z.string().max(10).optional(),
});

export const joinRoomSchema = z.object({
  password: z.string().optional(),
});

export const createInvitationSchema = z.object({
  expiresInHours: z.number().int().min(1).max(168).default(24), // max 7 days
  maxUses: z.number().int().min(1).max(100).default(1),
});

export const joinByCodeSchema = z.object({
  code: z.string().trim().min(1).max(50),
  password: z.string().optional(),
});

export const roomIdParamSchema = z
  .object({
    roomId: z.string().min(1),
  })
  .passthrough(); // keep :userId / :itemId / :pollId etc. alongside roomId

export const memberRoleSchema = z.object({
  role: z.enum(['HOST', 'MODERATOR', 'MEMBER']),
});

export const transferHostSchema = z.object({
  userId: z.string().min(1),
});

export type CreateRoomInput = z.infer<typeof createRoomSchema>;
export type UpdateRoomInput = z.infer<typeof updateRoomSchema>;
export type JoinRoomInput = z.infer<typeof joinRoomSchema>;
export type CreateInvitationInput = z.infer<typeof createInvitationSchema>;
