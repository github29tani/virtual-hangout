import { prisma } from '../database/prisma.js';
import { emitNotification, onlineUsers } from '../socket/social.js';
import { notifyUser } from './notificationService.js';
import type { Server as IOServer } from 'socket.io';

/** Push a typed social event to a user's live socket (if connected). */
function emitToUser(io: IOServer | undefined, userId: string, event: string, payload: unknown) {
  if (!io) return;
  const socketId = onlineUsers.get(userId);
  if (socketId) io.to(socketId).emit(event, payload);
}

class SocialService {
  async getFriends(userId: string) {
    const friendships = await prisma.friendship.findMany({
      where: {
        OR: [
          { requesterId: userId, status: 'ACCEPTED' },
          { receiverId: userId, status: 'ACCEPTED' },
        ],
      },
      include: {
        requester: { select: { id: true, username: true, displayName: true, avatar: true, lastSeenAt: true } },
        receiver: { select: { id: true, username: true, displayName: true, avatar: true, lastSeenAt: true } },
      },
    });

    return friendships.map((f) => ({
      id: f.id,
      friend: f.requesterId === userId ? f.receiver : f.requester,
      since: f.updatedAt,
    }));
  }

  async getFriendRequests(userId: string) {
    return prisma.friendship.findMany({
      where: { receiverId: userId, status: 'PENDING' },
      include: {
        requester: { select: { id: true, username: true, displayName: true, avatar: true } },
      },
    });
  }

  async sendFriendRequest(requesterId: string, receiverId: string, io?: IOServer) {
    if (requesterId === receiverId) throw new Error('Cannot add yourself');

    // Check block (either direction)
    const blocked = await prisma.userBlock.findFirst({
      where: {
        OR: [
          { blockerId: requesterId, blockedId: receiverId },
          { blockerId: receiverId, blockedId: requesterId },
        ],
      },
    });
    if (blocked) throw new Error('Cannot send friend request to this user');

    const existing = await prisma.friendship.findFirst({
      where: {
        OR: [
          { requesterId, receiverId },
          { requesterId: receiverId, receiverId: requesterId },
        ],
      },
    });
    if (existing) throw new Error('Request already exists or already friends');

    const friendship = await prisma.friendship.create({
      data: { requesterId, receiverId, status: 'PENDING' },
    });

    const requester = await prisma.user.findUnique({
      where: { id: requesterId },
      select: { displayName: true, username: true },
    });

    await notifyUser(io, receiverId, {
      type: 'FRIEND_REQUEST',
      title: 'New Friend Request',
      body: `${requester?.displayName ?? requester?.username} sent you a friend request`,
      link: '/friends',
      relatedId: friendship.id,
    });
    emitToUser(io, receiverId, 'friend:request', {
      id: friendship.id,
      from: { id: requesterId, displayName: requester?.displayName, username: requester?.username },
    });

    return friendship;
  }

  async respondToRequest(friendshipId: string, userId: string, accept: boolean, io?: IOServer) {
    const friendship = await prisma.friendship.findUnique({ where: { id: friendshipId } });
    if (!friendship || friendship.receiverId !== userId) throw new Error('Request not found');
    if (friendship.status !== 'PENDING') throw new Error('Request already handled');

    const updated = await prisma.friendship.update({
      where: { id: friendshipId },
      data: { status: accept ? 'ACCEPTED' : 'REJECTED' },
    });

    const responder = await prisma.user.findUnique({
      where: { id: userId },
      select: { displayName: true },
    });

    if (accept) {
      await notifyUser(io, friendship.requesterId, {
        type: 'FRIEND_ACCEPTED',
        title: 'Friend Request Accepted',
        body: `${responder?.displayName ?? 'Someone'} accepted your friend request`,
        link: `/profile/${encodeURIComponent(
          (await prisma.user.findUnique({ where: { id: userId }, select: { username: true } }))?.username ?? '',
        )}`,
        relatedId: friendshipId,
      });
      emitToUser(io, friendship.requesterId, 'friend:accepted', {
        friendshipId,
        userId,
      });
    }

    return updated;
  }

  /** Requester cancels their own pending request. */
  async cancelFriendRequest(requestId: string, userId: string) {
    const friendship = await prisma.friendship.findUnique({ where: { id: requestId } });
    if (!friendship || friendship.requesterId !== userId) throw new Error('Request not found');
    if (friendship.status !== 'PENDING') throw new Error('Request is not pending');
    return prisma.friendship.update({
      where: { id: requestId },
      data: { status: 'CANCELLED' },
    });
  }

  async removeFriend(userId: string, friendId: string) {
    await prisma.friendship.deleteMany({
      where: {
        OR: [
          { requesterId: userId, receiverId: friendId, status: 'ACCEPTED' },
          { requesterId: friendId, receiverId: userId, status: 'ACCEPTED' },
        ],
      },
    });
  }

  async blockUser(blockerId: string, blockedId: string) {
    if (blockerId === blockedId) throw new Error('Cannot block yourself');
    // Remove any friendship first
    await prisma.friendship.deleteMany({
      where: {
        OR: [
          { requesterId: blockerId, receiverId: blockedId },
          { requesterId: blockedId, receiverId: blockerId },
        ],
      },
    });

    return prisma.userBlock.upsert({
      where: { blockerId_blockedId: { blockerId, blockedId } },
      create: { blockerId, blockedId },
      update: {},
    });
  }

  async unblockUser(blockerId: string, blockedId: string) {
    await prisma.userBlock.deleteMany({ where: { blockerId, blockedId } });
  }

  async getBlocks(userId: string) {
    return prisma.userBlock.findMany({
      where: { blockerId: userId },
      include: { blocked: { select: { id: true, username: true, displayName: true, avatar: true } } },
    });
  }

  async isBlockedBetween(userId1: string, userId2: string): Promise<boolean> {
    const block = await prisma.userBlock.findFirst({
      where: {
        OR: [
          { blockerId: userId1, blockedId: userId2 },
          { blockerId: userId2, blockedId: userId1 },
        ],
      },
    });
    return !!block;
  }

  // ─── Conversations / DMs ─────────────────────────────────────────────────────
  async getOrCreateConversation(userId1: string, userId2: string) {
    if (userId1 === userId2) throw new Error('Cannot message yourself');
    if (await this.isBlockedBetween(userId1, userId2)) {
      throw new Error('Cannot message this user');
    }

    const existing = await prisma.conversation.findFirst({
      where: {
        members: { every: { userId: { in: [userId1, userId2] } } },
        AND: [
          { members: { some: { userId: userId1 } } },
          { members: { some: { userId: userId2 } } },
        ],
      },
      include: { members: { include: { user: { select: { id: true, username: true, displayName: true, avatar: true } } } } },
    });

    if (existing) return existing;

    return prisma.conversation.create({
      data: {
        members: {
          create: [{ userId: userId1 }, { userId: userId2 }],
        },
      },
      include: { members: { include: { user: { select: { id: true, username: true, displayName: true, avatar: true } } } } },
    });
  }

  async getConversations(userId: string) {
    const convs = await prisma.conversation.findMany({
      where: { members: { some: { userId } } },
      include: {
        members: {
          include: {
            user: { select: { id: true, username: true, displayName: true, avatar: true } },
          },
        },
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
      orderBy: { updatedAt: 'desc' },
    });

    const result = [];
    for (const c of convs) {
      const unreadCount = await prisma.directMessage.count({
        where: {
          conversationId: c.id,
          readAt: null,
          senderId: { not: userId },
        },
      });
      result.push({
        id: c.id,
        members: c.members,
        lastMessage: c.messages[0] ?? null,
        unreadCount,
        updatedAt: c.updatedAt,
      });
    }
    return result;
  }

  async getDMs(conversationId: string, userId: string, limit = 50, before?: string) {
    // Check membership
    const member = await prisma.conversationMember.findFirst({
      where: { conversationId, userId },
    });
    if (!member) throw new Error('Not a member of this conversation');

    const where: any = { conversationId };
    if (before) where.id = { lt: before };

    return prisma.directMessage.findMany({
      where,
      include: { sender: { select: { id: true, username: true, displayName: true, avatar: true } } },
      orderBy: { createdAt: 'desc' },
      take: limit,
    }).then((msgs) => msgs.reverse());
  }

  /** Mark all incoming messages in a conversation as read for this user. */
  async markConversationRead(conversationId: string, userId: string) {
    const member = await prisma.conversationMember.findFirst({
      where: { conversationId, userId },
    });
    if (!member) throw new Error('Not a member of this conversation');

    await prisma.$transaction([
      prisma.directMessage.updateMany({
        where: { conversationId, readAt: null, senderId: { not: userId } },
        data: { readAt: new Date() },
      }),
      prisma.conversationMember.update({
        where: { id: member.id },
        data: { lastReadAt: new Date() },
      }),
    ]);
  }

  async sendDM(conversationId: string, senderId: string, content: string, io?: IOServer) {
    const member = await prisma.conversationMember.findFirst({ where: { conversationId, userId: senderId } });
    if (!member) throw new Error('Not a member of this conversation');

    const sanitized = content.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, 2000);
    if (!sanitized) throw new Error('Message cannot be empty');

    const dm = await prisma.directMessage.create({
      data: { conversationId, senderId, content: sanitized },
      include: { sender: { select: { id: true, username: true, displayName: true, avatar: true } } },
    });

    // Notify + push to other members
    const others = await prisma.conversationMember.findMany({
      where: { conversationId, userId: { not: senderId } },
      include: { user: { select: { displayName: true } } },
    });
    for (const other of others) {
      await notifyUser(io, other.userId, {
        type: 'DM',
        title: `Message from ${dm.sender?.displayName ?? 'someone'}`,
        body: sanitized.slice(0, 140),
        link: '/messages',
        relatedId: conversationId,
      });
      emitToUser(io, other.userId, 'dm:message', { conversationId, message: dm });
    }

    return dm;
  }
}

export const socialService = new SocialService();
