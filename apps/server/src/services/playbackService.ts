import { prisma } from '../database/prisma.js';
import { roomService, getEffectiveSettings } from './roomService.js';

export interface PlaybackStateData {
  roomId: string;
  mediaUrl: string | null;
  mediaType: 'VIDEO' | 'MUSIC' | 'LINK' | null;
  mediaTitle: string | null;
  currentTime: number;
  isPlaying: boolean;
  volume: number;
  playbackRate: number;
  updatedAt: Date;
}

export interface UpdatePlaybackData {
  mediaUrl?: string;
  mediaType?: 'VIDEO' | 'MUSIC' | 'LINK';
  mediaTitle?: string;
  currentTime?: number;
  isPlaying?: boolean;
  volume?: number;
  playbackRate?: number;
}

class PlaybackService {
  /**
   * Get current playback state with drift-corrected position.
   * If playing, project forward from last updatedAt to now.
   */
  async getState(roomId: string): Promise<PlaybackStateData | null> {
    const state = await prisma.playbackState.findUnique({
      where: { roomId },
    });

    if (!state) {
      return {
        roomId,
        mediaUrl: null,
        mediaType: null,
        mediaTitle: null,
        currentTime: 0,
        isPlaying: false,
        volume: 100,
        playbackRate: 1,
        updatedAt: new Date(),
      };
    }

    let currentTime = state.currentTime;
    if (state.isPlaying && state.mediaUrl) {
      const elapsed = (Date.now() - state.updatedAt.getTime()) / 1000;
      currentTime += elapsed * state.playbackRate;
    }

    return {
      roomId: state.roomId,
      mediaUrl: state.mediaUrl,
      mediaType: state.mediaType as 'VIDEO' | 'MUSIC' | 'LINK' | null,
      mediaTitle: state.mediaTitle,
      currentTime,
      isPlaying: state.isPlaying,
      volume: state.volume,
      playbackRate: state.playbackRate,
      updatedAt: state.updatedAt,
    };
  }

  /**
   * Update playback state. Only host or members with playback control permission.
   * Returns the new state after update.
   */
  async updateState(
    roomId: string,
    userId: string,
    updates: UpdatePlaybackData,
  ): Promise<PlaybackStateData> {
    const room = await prisma.room.findUnique({
      where: { id: roomId },
      include: { settings: true },
    });

    if (!room) throw new Error('Room not found');

    const isHost = room.hostId === userId;
    const allowParticipantControl = getEffectiveSettings(room).allowParticipantPlaybackControl;

    if (!isHost && !allowParticipantControl) {
      throw new Error('Only the host can control playback');
    }

    const isMember = await roomService.isMember(roomId, userId);
    if (!isMember) {
      throw new Error('You must be a room member to control playback');
    }

    const existing = await prisma.playbackState.findUnique({
      where: { roomId },
    });

    const now = new Date();
    const data: any = {
      updatedAt: now,
    };

    if (updates.mediaUrl !== undefined) {
      data.mediaUrl = updates.mediaUrl;
      data.currentTime = 0; // Reset position on source change
    }
    if (updates.mediaType !== undefined) data.mediaType = updates.mediaType;
    if (updates.mediaTitle !== undefined) data.mediaTitle = updates.mediaTitle;
    if (updates.currentTime !== undefined) data.currentTime = updates.currentTime;
    if (updates.isPlaying !== undefined) data.isPlaying = updates.isPlaying;
    if (updates.volume !== undefined) data.volume = updates.volume;
    if (updates.playbackRate !== undefined) data.playbackRate = updates.playbackRate;

    if (existing) {
      const updated = await prisma.playbackState.update({
        where: { roomId },
        data,
      });
      return this.formatState(updated);
    } else {
      const created = await prisma.playbackState.create({
        data: {
          roomId,
          ...data,
        },
      });
      return this.formatState(created);
    }
  }

  /**
   * Advance to next queue item when current media ends.
   */
  async advanceToNext(roomId: string): Promise<PlaybackStateData | null> {
    const nextItem = await prisma.queueItem.findFirst({
      where: { roomId },
      orderBy: { position: 'asc' },
    });

    if (!nextItem) {
      // No more items, stop playback
      await prisma.playbackState.update({
        where: { roomId },
        data: {
          isPlaying: false,
          mediaUrl: null,
          mediaTitle: null,
          currentTime: 0,
          updatedAt: new Date(),
        },
      });
      return this.getState(roomId);
    }

    // Set the next item as current
    await prisma.playbackState.upsert({
      where: { roomId },
      create: {
        roomId,
        mediaUrl: nextItem.mediaUrl,
        mediaType: nextItem.mediaType,
        mediaTitle: nextItem.title,
        currentTime: 0,
        isPlaying: true,
        volume: 100,
        playbackRate: 1,
        updatedAt: new Date(),
      },
      update: {
        mediaUrl: nextItem.mediaUrl,
        mediaType: nextItem.mediaType,
        mediaTitle: nextItem.title,
        currentTime: 0,
        isPlaying: true,
        updatedAt: new Date(),
      },
    });

    // Remove the item from queue
    await prisma.queueItem.delete({ where: { id: nextItem.id } });

    return this.getState(roomId);
  }

  private formatState(state: any): PlaybackStateData {
    return {
      roomId: state.roomId,
      mediaUrl: state.mediaUrl,
      mediaType: state.mediaType,
      mediaTitle: state.mediaTitle,
      currentTime: state.currentTime,
      isPlaying: state.isPlaying,
      volume: state.volume,
      playbackRate: state.playbackRate,
      updatedAt: state.updatedAt,
    };
  }
}

export const playbackService = new PlaybackService();
