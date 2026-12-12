import type { Server, Socket } from 'socket.io';
import { z } from 'zod';
import { chatService } from '../services/chatService.js';
import { roomService } from '../services/roomService.js';

const messageSchema = z.object({
  roomId: z.string(),
  content: z.string().min(1).max(2000),
  type: z.enum(['TEXT', 'LINK']).optional(),
  replyToId: z.string().optional(),
});

const typingSchema = z.object({
  roomId: z.string(),
  isTyping: z.boolean(),
});

const reactionSchema = z.object({
  roomId: z.string().min(1),
  messageId: z.string().min(1),
  emoji: z.string().min(1).max(16),
});

const deleteSchema = z.object({
  roomId: z.string().min(1),
  messageId: z.string().min(1),
});

// Simple in-memory rate limiter per socket
const rateLimits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(socketId: string, maxPerMinute = 20): boolean {
  const now = Date.now();
  const limit = rateLimits.get(socketId);

  if (!limit || now > limit.resetAt) {
    rateLimits.set(socketId, { count: 1, resetAt: now + 60000 });
    return true;
  }

  if (limit.count >= maxPerMinute) {
    return false;
  }

  limit.count += 1;
  return true;
}

export function setupChatEvents(io: Server, socket: Socket) {
  const userId = socket.data.userId as string;

  socket.on('chat:message', async (data, ack) => {
    try {
      if (!checkRateLimit(socket.id)) {
        return ack?.({ ok: false, error: 'Rate limit exceeded. Slow down.' });
      }

      const parsed = messageSchema.parse(data);
      const isMember = await roomService.isMember(parsed.roomId, userId);
      if (!isMember) return ack?.({ ok: false, error: 'Not a room member' });

      const message = await chatService.createMessage(
        parsed.roomId,
        userId,
        {
          content: parsed.content,
          type: parsed.type,
          replyToId: parsed.replyToId,
        },
        io,
      );

      io.to(parsed.roomId).emit('chat:message-created', message);
      ack?.({ ok: true, message });
    } catch (error) {
      ack?.({ ok: false, error: error instanceof Error ? error.message : 'Failed to send message' });
    }
  });

  socket.on('chat:delete', async (data, ack) => {
    try {
      const parsed = deleteSchema.parse(data);
      const isMember = await roomService.isMember(parsed.roomId, userId);
      if (!isMember) return ack?.({ ok: false, error: 'Not a room member' });

      const { roomId } = await chatService.deleteMessage(parsed.messageId, userId);
      io.to(roomId).emit('chat:message-deleted', { roomId, messageId: parsed.messageId });
      ack?.({ ok: true });
    } catch (error) {
      ack?.({ ok: false, error: error instanceof Error ? error.message : 'Failed to delete message' });
    }
  });

  socket.on('chat:typing', async (data) => {
    try {
      const parsed = typingSchema.parse(data);
      const isMember = await roomService.isMember(parsed.roomId, userId);
      if (!isMember) return;

      socket.to(parsed.roomId).emit('chat:typing', {
        userId,
        isTyping: parsed.isTyping,
      });
    } catch (error) {
      // Silently ignore typing errors
    }
  });

  socket.on('chat:reaction', async (data, ack) => {
    try {
      const parsed = reactionSchema.parse(data);
      const isMember = await roomService.isMember(parsed.roomId, userId);
      if (!isMember) return ack?.({ ok: false, error: 'Not a room member' });

      const reactions = await chatService.toggleReaction(parsed.messageId, userId, parsed.emoji);
      io.to(parsed.roomId).emit('chat:reaction', {
        roomId: parsed.roomId,
        messageId: parsed.messageId,
        userId,
        emoji: parsed.emoji,
        reactions,
      });
      ack?.({ ok: true, reactions });
    } catch (error) {
      ack?.({ ok: false, error: error instanceof Error ? error.message : 'Failed to react' });
    }
  });
}
