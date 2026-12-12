import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import {
  createRoomSchema,
  updateRoomSchema,
  joinRoomSchema,
  createInvitationSchema,
  roomIdParamSchema,
} from '../validators/rooms.js';
import {
  createRoomHandler,
  listRoomsHandler,
  getRoomHandler,
  updateRoomHandler,
  closeRoomHandler,
  lockRoomHandler,
  joinRoomHandler,
  leaveRoomHandler,
  getRoomMembersHandler,
  updateMemberRoleHandler,
  transferHostHandler,
  createInvitationHandler,
  joinByCodeHandler,
  resolveInviteHandler,
  revokeInvitationHandler,
  moderateMemberHandler,
} from '../controllers/roomController.js';
import { getPlaybackState, updatePlaybackState } from '../controllers/playbackController.js';
import { getQueue, addQueueItem, removeQueueItem, reorderQueueItem, voteQueueItem } from '../controllers/queueController.js';
import { getMessages, createMessage, deleteMessage } from '../controllers/chatController.js';
import { createPoll, getActivePoll, votePoll, closePoll } from '../controllers/pollController.js';
import { z } from 'zod';

const router = Router();

// All rooms routes require authentication except invite resolution
router.use(authenticate);

// ─── Rooms CRUD ───────────────────────────────────────────────────────────────
router.post('/', validate(createRoomSchema), (req, res, next) => {
  createRoomHandler(req as Parameters<typeof createRoomHandler>[0], res).catch(next);
});

router.get('/', (req, res, next) => {
  listRoomsHandler(req as Parameters<typeof listRoomsHandler>[0], res).catch(next);
});

// Join by code (must come before /:roomId to avoid matching "join-by-code" as roomId)
router.post(
  '/join-by-code',
  validate(z.object({ code: z.string().min(1), password: z.string().optional() })),
  (req, res, next) => {
    joinByCodeHandler(req as Parameters<typeof joinByCodeHandler>[0], res).catch(next);
  },
);

// Invite resolve (public read, but auth required for join)
router.get('/invite/:code', (req, res, next) => {
  resolveInviteHandler(req as Parameters<typeof resolveInviteHandler>[0], res).catch(next);
});

// Revoke invitation
router.delete('/invitations/:invitationId', (req, res, next) => {
  revokeInvitationHandler(req as Parameters<typeof revokeInvitationHandler>[0], res).catch(next);
});

router.get('/:roomId', validate(roomIdParamSchema, 'params'), (req, res, next) => {
  getRoomHandler(req as Parameters<typeof getRoomHandler>[0], res).catch(next);
});

router.patch('/:roomId', validate(roomIdParamSchema, 'params'), validate(updateRoomSchema), (req, res, next) => {
  updateRoomHandler(req as Parameters<typeof updateRoomHandler>[0], res).catch(next);
});

router.delete('/:roomId', validate(roomIdParamSchema, 'params'), (req, res, next) => {
  closeRoomHandler(req as Parameters<typeof closeRoomHandler>[0], res).catch(next);
});

// ─── Room lifecycle ───────────────────────────────────────────────────────────
router.patch(
  '/:roomId/lock',
  validate(roomIdParamSchema, 'params'),
  validate(z.object({ locked: z.boolean() })),
  (req, res, next) => {
    lockRoomHandler(req as Parameters<typeof lockRoomHandler>[0], res).catch(next);
  },
);

// ─── Membership ───────────────────────────────────────────────────────────────
router.post('/:roomId/join', validate(roomIdParamSchema, 'params'), validate(joinRoomSchema), (req, res, next) => {
  joinRoomHandler(req as Parameters<typeof joinRoomHandler>[0], res).catch(next);
});

router.post('/:roomId/leave', validate(roomIdParamSchema, 'params'), (req, res, next) => {
  leaveRoomHandler(req as Parameters<typeof leaveRoomHandler>[0], res).catch(next);
});

router.get('/:roomId/members', validate(roomIdParamSchema, 'params'), (req, res, next) => {
  getRoomMembersHandler(req as Parameters<typeof getRoomMembersHandler>[0], res).catch(next);
});

router.patch(
  '/:roomId/members/:userId',
  validate(roomIdParamSchema, 'params'),
  validate(z.object({ role: z.enum(['HOST', 'MODERATOR', 'MEMBER']) })),
  (req, res, next) => {
    updateMemberRoleHandler(req as Parameters<typeof updateMemberRoleHandler>[0], res).catch(next);
  },
);

// Moderation: remove / ban / mute / unmute a member
router.post(
  '/:roomId/members/:userId/moderate',
  validate(roomIdParamSchema, 'params'),
  validate(
    z.object({
      action: z.enum(['REMOVE', 'BAN', 'MUTE', 'UNMUTE']),
      reason: z.string().max(500).optional(),
    }),
  ),
  (req, res, next) => {
    moderateMemberHandler(req as Parameters<typeof moderateMemberHandler>[0], res).catch(next);
  },
);

router.post(
  '/:roomId/transfer-host',
  validate(roomIdParamSchema, 'params'),
  validate(z.object({ userId: z.string().min(1) })),
  (req, res, next) => {
    transferHostHandler(req as Parameters<typeof transferHostHandler>[0], res).catch(next);
  },
);

// ─── Invitations ──────────────────────────────────────────────────────────────
router.post(
  '/:roomId/invitations',
  validate(roomIdParamSchema, 'params'),
  validate(createInvitationSchema),
  (req, res, next) => {
    createInvitationHandler(req as Parameters<typeof createInvitationHandler>[0], res).catch(next);
  },
);

// ─── Playback & Queue ─────────────────────────────────────────────────────────
router.get('/:roomId/playback', validate(roomIdParamSchema, 'params'), (req, res, next) => {
  getPlaybackState(req as any, res).catch(next);
});

router.patch('/:roomId/playback', validate(roomIdParamSchema, 'params'), (req, res, next) => {
  updatePlaybackState(req as any, res).catch(next);
});

router.get('/:roomId/queue', validate(roomIdParamSchema, 'params'), (req, res, next) => {
  getQueue(req as any, res).catch(next);
});

router.post('/:roomId/queue', validate(roomIdParamSchema, 'params'), (req, res, next) => {
  addQueueItem(req as any, res).catch(next);
});

router.delete('/:roomId/queue/:itemId', validate(roomIdParamSchema, 'params'), (req, res, next) => {
  removeQueueItem(req as any, res).catch(next);
});

router.patch('/:roomId/queue/:itemId', validate(roomIdParamSchema, 'params'), (req, res, next) => {
  reorderQueueItem(req as any, res).catch(next);
});

router.post('/:roomId/queue/:itemId/vote', validate(roomIdParamSchema, 'params'), (req, res, next) => {
  voteQueueItem(req as any, res).catch(next);
});

// ─── Chat ─────────────────────────────────────────────────────────────────────
router.get('/:roomId/messages', validate(roomIdParamSchema, 'params'), (req, res, next) => {
  getMessages(req as any, res).catch(next);
});

router.post('/:roomId/messages', validate(roomIdParamSchema, 'params'), (req, res, next) => {
  createMessage(req as any, res).catch(next);
});

// ─── Polls ────────────────────────────────────────────────────────────────────
router.get('/:roomId/polls/active', validate(roomIdParamSchema, 'params'), (req, res, next) => {
  getActivePoll(req as any, res).catch(next);
});

router.post(
  '/:roomId/polls',
  validate(roomIdParamSchema, 'params'),
  validate(
    z.object({
      question: z.string().min(1).max(300),
      options: z.array(z.string().min(1).max(120)).min(2).max(8),
    }),
  ),
  (req, res, next) => {
    createPoll(req as any, res).catch(next);
  },
);

router.post(
  '/:roomId/polls/:pollId/vote',
  validate(roomIdParamSchema, 'params'),
  validate(z.object({ optionId: z.string().min(1) })),
  (req, res, next) => {
    votePoll(req as any, res).catch(next);
  },
);

router.post('/:roomId/polls/:pollId/close', validate(roomIdParamSchema, 'params'), (req, res, next) => {
  closePoll(req as any, res).catch(next);
});

export default router;
