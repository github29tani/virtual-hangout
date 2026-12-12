import { prisma } from '../database/prisma.js';
import { roomService } from './roomService.js';

export interface QueueItemData {
  id: string;
  roomId: string;
  mediaUrl: string;
  mediaType: 'VIDEO' | 'MUSIC' | 'LINK';
  title: string;
  thumbnail: string | null;
  duration: number | null;
  position: number;
  addedBy: string;
  addedByUser?: {
    id: string;
    username: string;
    displayName: string;
    avatar: string | null;
  };
  votes: number;
  createdAt: Date;
}

// Tracks who has voted on each queue item so a user can only vote once.
// Key: `${roomId}:${itemId}` -> Set<userId>
const itemVotes = new Map<string, Set<string>>();

class QueueService {
  async getQueue(roomId: string): Promise<QueueItemData[]> {
    const items = await prisma.queueItem.findMany({
      where: { roomId },
      include: {
        addedByUser: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatar: true,
          },
        },
      },
      orderBy: { position: 'asc' },
    });

    return items.map((item) => ({
      id: item.id,
      roomId: item.roomId,
      mediaUrl: item.mediaUrl,
      mediaType: item.mediaType as 'VIDEO' | 'MUSIC' | 'LINK',
      title: item.title,
      thumbnail: item.thumbnail,
      duration: item.duration,
      position: item.position,
      addedBy: item.addedBy,
      addedByUser: item.addedByUser,
      votes: item.votes,
      createdAt: item.createdAt,
    }));
  }

  async addItem(
    roomId: string,
    userId: string,
    data: {
      mediaUrl: string;
      mediaType: 'VIDEO' | 'MUSIC' | 'LINK';
      title: string;
      thumbnail?: string;
      duration?: number;
    },
  ): Promise<QueueItemData> {
    // Check membership
    const isMember = await roomService.isMember(roomId, userId);
    if (!isMember) {
      throw new Error('You must be a room member to add to the queue');
    }

    // Get max position
    const maxPos = await prisma.queueItem.findFirst({
      where: { roomId },
      orderBy: { position: 'desc' },
      select: { position: true },
    });

    const position = (maxPos?.position ?? -1) + 1;

    const item = await prisma.queueItem.create({
      data: {
        roomId,
        mediaUrl: data.mediaUrl,
        mediaType: data.mediaType,
        title: data.title,
        thumbnail: data.thumbnail ?? null,
        duration: data.duration ?? null,
        position,
        addedBy: userId,
        votes: 0,
      },
      include: {
        addedByUser: {
          select: {
            id: true,
            username: true,
            displayName: true,
            avatar: true,
          },
        },
      },
    });

    return {
      id: item.id,
      roomId: item.roomId,
      mediaUrl: item.mediaUrl,
      mediaType: item.mediaType as 'VIDEO' | 'MUSIC' | 'LINK',
      title: item.title,
      thumbnail: item.thumbnail,
      duration: item.duration,
      position: item.position,
      addedBy: item.addedBy,
      addedByUser: item.addedByUser,
      votes: item.votes,
      createdAt: item.createdAt,
    };
  }

  async removeItem(roomId: string, itemId: string, userId: string): Promise<void> {
    const item = await prisma.queueItem.findUnique({
      where: { id: itemId },
    });

    if (!item || item.roomId !== roomId) {
      throw new Error('Queue item not found');
    }

    const room = await prisma.room.findUnique({
      where: { id: roomId },
    });

    const isHost = room?.hostId === userId;
    const isOwner = item.addedBy === userId;

    if (!isHost && !isOwner) {
      throw new Error('Only the host or item owner can remove this item');
    }

    await prisma.queueItem.delete({ where: { id: itemId } });
  }

  async reorderItem(
    roomId: string,
    itemId: string,
    newPosition: number,
    userId: string,
  ): Promise<void> {
    // Only host can reorder
    const room = await prisma.room.findUnique({
      where: { id: roomId },
    });

    if (room?.hostId !== userId) {
      throw new Error('Only the host can reorder the queue');
    }

    const item = await prisma.queueItem.findUnique({
      where: { id: itemId },
    });

    if (!item || item.roomId !== roomId) {
      throw new Error('Queue item not found');
    }

    const oldPos = item.position;

    if (newPosition === oldPos) return;

    // Shift other items
    if (newPosition < oldPos) {
      await prisma.queueItem.updateMany({
        where: {
          roomId,
          position: {
            gte: newPosition,
            lt: oldPos,
          },
        },
        data: {
          position: {
            increment: 1,
          },
        },
      });
    } else {
      await prisma.queueItem.updateMany({
        where: {
          roomId,
          position: {
            gt: oldPos,
            lte: newPosition,
          },
        },
        data: {
          position: {
            decrement: 1,
          },
        },
      });
    }

    await prisma.queueItem.update({
      where: { id: itemId },
      data: { position: newPosition },
    });
  }

  async voteItem(roomId: string, itemId: string, userId: string): Promise<number> {
    const item = await prisma.queueItem.findUnique({
      where: { id: itemId },
    });

    if (!item || item.roomId !== roomId) {
      throw new Error('Queue item not found');
    }

    const isMember = await roomService.isMember(roomId, userId);
    if (!isMember) {
      throw new Error('You must be a room member to vote');
    }

    const key = `${roomId}:${itemId}`;
    let voted = itemVotes.get(key);
    if (!voted) {
      voted = new Set();
      itemVotes.set(key, voted);
    }

    // One vote per user per item — a second vote removes it (toggle).
    let increment = 0;
    if (voted.has(userId)) {
      voted.delete(userId);
      increment = -1;
    } else {
      voted.add(userId);
      increment = 1;
    }

    const updated = await prisma.queueItem.update({
      where: { id: itemId },
      data: { votes: { increment } },
    });

    return updated.votes;
  }
}

export const queueService = new QueueService();
