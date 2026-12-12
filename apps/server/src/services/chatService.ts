import { prisma } from '../database/prisma.js';
import { roomService, getEffectiveSettings } from './roomService.js';
import { notifyUser } from './notificationService.js';
import type { Server as IOServer } from 'socket.io';

export interface ChatReactionData {
  emoji: string;
  count: number;
  userIds: string[];
}

export interface ChatMessageData {
  id: string;
  roomId: string;
  senderId: string;
  sender?: {
    id: string;
    username: string;
    displayName: string;
    avatar: string | null;
  };
  content: string;
  type: 'TEXT' | 'SYSTEM' | 'REACTION' | 'ANNOUNCEMENT' | 'LINK';
  replyToId: string | null;
  reactions: ChatReactionData[];
  createdAt: Date;
}

class ChatService {
  /**
   * Sanitize message content. React escapes rendered text, so we must NOT
   * HTML-escape here (that would display entities literally). We strip
   * control characters and cap length instead.
   */
  sanitizeContent(content: string): string {
    // eslint-disable-next-line no-control-regex
    return content.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, 2000);
  }

  private formatReactions(reactions: Array<{ emoji: string; userId: string }>): ChatReactionData[] {
    const map = new Map<string, { count: number; userIds: string[] }>();
    for (const r of reactions) {
      const entry = map.get(r.emoji) ?? { count: 0, userIds: [] };
      entry.count += 1;
      entry.userIds.push(r.userId);
      map.set(r.emoji, entry);
    }
    return [...map.entries()].map(([emoji, v]) => ({ emoji, ...v }));
  }

  async getMessages(
    roomId: string,
    userId: string,
    limit = 50,
    before?: string,
  ): Promise<ChatMessageData[]> {
    // Check membership
    const isMember = await roomService.isMember(roomId, userId);
    if (!isMember) {
      throw new Error('You must be a room member to view messages');
    }

    const where: any = { roomId };
    if (before) {
      where.id = { lt: before };
    }

    const messages = await prisma.message.findMany({
      where,
      include: {
        sender: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatar: true,
          },
        },
        reactions: { select: { emoji: true, userId: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return messages.reverse().map((msg) => ({
      id: msg.id,
      roomId: msg.roomId!,
      senderId: msg.senderId,
      sender: msg.sender,
      content: msg.content,
      type: msg.type as 'TEXT' | 'SYSTEM' | 'REACTION' | 'ANNOUNCEMENT' | 'LINK',
      replyToId: msg.replyToId,
      reactions: this.formatReactions(msg.reactions),
      createdAt: msg.createdAt,
    }));
  }

  async createMessage(
    roomId: string,
    userId: string,
    data: {
      content: string;
      type?: 'TEXT' | 'LINK';
      replyToId?: string;
    },
    io?: IOServer,
  ): Promise<ChatMessageData> {
    // Check membership
    const isMember = await roomService.isMember(roomId, userId);
    if (!isMember) {
      throw new Error('You must be a room member to send messages');
    }

    // Check if chat is enabled (RoomSettings row or legacy meta fallback)
    const room = await prisma.room.findUnique({
      where: { id: roomId },
      include: { settings: true },
    });

    if (!room || !getEffectiveSettings(room).chatEnabled) {
      throw new Error('Chat is disabled in this room');
    }

    const sanitized = this.sanitizeContent(data.content);
    if (!sanitized) {
      throw new Error('Message content is required');
    }

    const message = await prisma.message.create({
      data: {
        roomId,
        senderId: userId,
        content: sanitized,
        type: data.type ?? 'TEXT',
        replyToId: data.replyToId ?? null,
      },
      include: {
        sender: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatar: true,
          },
        },
        reactions: { select: { emoji: true, userId: true } },
      },
    });

    // Notify @mentioned users
    void this.notifyMentions(roomId, userId, sanitized, io);

    return {
      id: message.id,
      roomId: message.roomId!,
      senderId: message.senderId,
      sender: message.sender,
      content: message.content,
      type: message.type as 'TEXT' | 'SYSTEM' | 'REACTION' | 'ANNOUNCEMENT' | 'LINK',
      replyToId: message.replyToId,
      reactions: this.formatReactions(message.reactions),
      createdAt: message.createdAt,
    };
  }

  /** Extract @username mentions and create MENTION notifications. */
  private async notifyMentions(
    roomId: string,
    senderId: string,
    content: string,
    io?: IOServer,
  ): Promise<void> {
    const handles = [...new Set([...content.matchAll(/@([A-Za-z0-9_]{2,30})/g)].map((m) => m[1]))];
    if (!handles.length) return;

    const sender = await prisma.user.findUnique({
      where: { id: senderId },
      select: { displayName: true },
    });
    const mentioned = await prisma.user.findMany({
      where: { username: { in: handles }, status: 'ACTIVE', id: { not: senderId } },
      select: { id: true },
    });
    if (!mentioned.length) return;

    // Only notify users who are members of the room
    const members = await prisma.roomMember.findMany({
      where: { roomId, status: 'ACTIVE', userId: { in: mentioned.map((m) => m.id) } },
      select: { userId: true },
    });

    for (const m of members) {
      await notifyUser(io, m.userId, {
        type: 'MENTION',
        title: `${sender?.displayName ?? 'Someone'} mentioned you`,
        body: content.slice(0, 140),
        link: `/rooms/${roomId}`,
        relatedId: roomId,
      });
    }
  }

  /** Toggle a reaction on a message; returns the updated reaction list. */
  async toggleReaction(
    messageId: string,
    userId: string,
    emoji: string,
  ): Promise<ChatReactionData[]> {
    const message = await prisma.message.findUnique({ where: { id: messageId } });
    if (!message || !message.roomId) throw new Error('Message not found');

    const isMember = await roomService.isMember(message.roomId, userId);
    if (!isMember) throw new Error('You must be a room member to react');

    const cleanEmoji = emoji.trim().slice(0, 16);
    if (!cleanEmoji) throw new Error('Emoji is required');

    const existing = await prisma.messageReaction.findUnique({
      where: { messageId_userId_emoji: { messageId, userId, emoji: cleanEmoji } },
    });
    if (existing) {
      await prisma.messageReaction.delete({ where: { id: existing.id } });
    } else {
      await prisma.messageReaction.create({ data: { messageId, userId, emoji: cleanEmoji } });
    }

    const reactions = await prisma.messageReaction.findMany({
      where: { messageId },
      select: { emoji: true, userId: true },
    });
    return this.formatReactions(reactions);
  }

  /** Delete returns the roomId so callers can broadcast chat:message-deleted. */
  async deleteMessage(messageId: string, userId: string): Promise<{ roomId: string }> {
    const message = await prisma.message.findUnique({
      where: { id: messageId },
      include: {
        room: true,
      },
    });

    if (!message || !message.roomId) {
      throw new Error('Message not found');
    }

    const isOwner = message.senderId === userId;
    const isHost = message.room?.hostId === userId;
    const isModerator = await roomService.isModerator(message.roomId, userId);

    if (!isOwner && !isHost && !isModerator) {
      throw new Error('You can only delete your own messages');
    }

    await prisma.message.delete({ where: { id: messageId } });
    return { roomId: message.roomId };
  }

  async createSystemMessage(roomId: string, content: string): Promise<ChatMessageData> {
    const message = await prisma.message.create({
      data: {
        roomId,
        senderId: 'system',
        content,
        type: 'SYSTEM',
      },
    });

    return {
      id: message.id,
      roomId: message.roomId!,
      senderId: message.senderId,
      content: message.content,
      type: message.type as 'TEXT' | 'SYSTEM' | 'REACTION' | 'ANNOUNCEMENT' | 'LINK',
      replyToId: message.replyToId,
      reactions: [],
      createdAt: message.createdAt,
    };
  }
}

export const chatService = new ChatService();
