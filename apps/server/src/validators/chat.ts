import { z } from 'zod';

export const MESSAGE_TYPES = ['TEXT', 'SYSTEM', 'REACTION', 'ANNOUNCEMENT', 'LINK'] as const;

export const createMessageSchema = z.object({
  content: z.string().min(1).max(2000).trim(),
  type: z.enum(MESSAGE_TYPES).default('TEXT'),
  replyToId: z.string().optional(),
});

export const socketChatMessageSchema = z.object({
  roomId: z.string().min(1),
  content: z.string().min(1).max(2000).trim(),
  type: z.enum(MESSAGE_TYPES).optional().default('TEXT'),
  replyToId: z.string().optional(),
});

export const socketChatDeleteSchema = z.object({
  roomId: z.string().min(1),
  messageId: z.string().min(1),
});

export const socketChatReactionSchema = z.object({
  roomId: z.string().min(1),
  messageId: z.string().min(1),
  emoji: z.string().min(1).max(10),
});

export const socketChatTypingSchema = z.object({
  roomId: z.string().min(1),
  typing: z.boolean(),
});

export const getMessagesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
  before: z.string().optional(),
});

export type CreateMessageInput = z.infer<typeof createMessageSchema>;
