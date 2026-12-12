import { prisma } from '../database/prisma.js';
import { roomService, getEffectiveSettings } from './roomService.js';
import { HttpError } from '../utils/httpError.js';

export interface PollData {
  id: string;
  roomId: string;
  question: string;
  status: 'OPEN' | 'CLOSED';
  createdBy: string;
  createdAt: Date;
  options: Array<{ id: string; text: string; position: number; votes: number }>;
  totalVotes: number;
  myVoteOptionId: string | null;
}

const pollInclude = {
  options: {
    orderBy: { position: 'asc' as const },
    include: { _count: { select: { votes: true } } },
  },
};

class PollService {
  private async assertMember(roomId: string, userId: string) {
    const room = await prisma.room.findUnique({ where: { id: roomId }, include: { settings: true } });
    if (!room) throw HttpError.notFound('Room not found');
    const isMember = await roomService.isMember(roomId, userId);
    if (!isMember) throw HttpError.forbidden('You must be a room member');
    return room;
  }

  async createPoll(
    roomId: string,
    userId: string,
    data: { question: string; options: string[] },
  ): Promise<PollData> {
    const room = await this.assertMember(roomId, userId);
    if (!getEffectiveSettings(room).gamesEnabled) {
      throw HttpError.badRequest('Activities are disabled in this room');
    }

    const question = data.question.trim().slice(0, 300);
    const options = data.options.map((o) => o.trim().slice(0, 120)).filter(Boolean);
    if (!question) throw HttpError.badRequest('Question is required');
    if (options.length < 2 || options.length > 8) {
      throw HttpError.badRequest('A poll needs between 2 and 8 options');
    }

    const poll = await prisma.poll.create({
      data: {
        roomId,
        question,
        createdBy: userId,
        options: { create: options.map((text, i) => ({ text, position: i })) },
      },
    });

    return this.getPoll(roomId, poll.id, userId);
  }

  /** Returns the most recent OPEN poll, else the latest poll, else null. */
  async getActivePoll(roomId: string, userId: string): Promise<PollData | null> {
    await this.assertMember(roomId, userId);
    const open = await prisma.poll.findFirst({
      where: { roomId, status: 'OPEN' },
      orderBy: { createdAt: 'desc' },
      include: pollInclude,
    });
    const target =
      open ??
      (await prisma.poll.findFirst({
        where: { roomId },
        orderBy: { createdAt: 'desc' },
        include: pollInclude,
      }));
    if (!target) return null;
    return this.formatPoll(target as any, userId);
  }

  async getPoll(roomId: string, pollId: string, userId: string): Promise<PollData> {
    await this.assertMember(roomId, userId);
    const poll = await prisma.poll.findUnique({ where: { id: pollId }, include: pollInclude });
    if (!poll || poll.roomId !== roomId) throw HttpError.notFound('Poll not found');
    return this.formatPoll(poll as any, userId);
  }

  async vote(roomId: string, pollId: string, userId: string, optionId: string): Promise<PollData> {
    await this.assertMember(roomId, userId);

    const poll = await prisma.poll.findUnique({
      where: { id: pollId },
      include: { options: true },
    });
    if (!poll || poll.roomId !== roomId) throw HttpError.notFound('Poll not found');
    if (poll.status !== 'OPEN') throw HttpError.badRequest('Poll is closed');
    if (!poll.options.some((o) => o.id === optionId)) throw HttpError.badRequest('Invalid option');

    // Exactly one vote per user per poll: replace any existing vote.
    await prisma.$transaction(async (tx) => {
      await tx.pollVote.deleteMany({
        where: { userId, pollOption: { pollId } },
      });
      await tx.pollVote.create({
        data: { pollOptionId: optionId, userId },
      });
    });

    return this.getPoll(roomId, pollId, userId);
  }

  async closePoll(roomId: string, pollId: string, userId: string): Promise<PollData> {
    const room = await prisma.room.findUnique({ where: { id: roomId } });
    if (!room) throw HttpError.notFound('Room not found');
    const member = await prisma.roomMember.findUnique({
      where: { roomId_userId: { roomId, userId } },
    });
    if (!member || member.status !== 'ACTIVE' || !['HOST', 'MODERATOR'].includes(member.role)) {
      throw HttpError.forbidden('Only the host or a moderator can close a poll');
    }

    const poll = await prisma.poll.findUnique({ where: { id: pollId } });
    if (!poll || poll.roomId !== roomId) throw HttpError.notFound('Poll not found');
    if (poll.status !== 'CLOSED') {
      await prisma.poll.update({ where: { id: pollId }, data: { status: 'CLOSED' } });
    }
    return this.getPoll(roomId, pollId, userId);
  }

  private async formatPoll(poll: any, userId: string): Promise<PollData> {
    const myVote = await prisma.pollVote.findFirst({
      where: { userId, pollOption: { pollId: poll.id } },
      select: { pollOptionId: true },
    });
    const options = (poll.options ?? []).map((o: any) => ({
      id: o.id,
      text: o.text,
      position: o.position,
      votes: o._count?.votes ?? 0,
    }));
    return {
      id: poll.id,
      roomId: poll.roomId,
      question: poll.question,
      status: poll.status,
      createdBy: poll.createdBy,
      createdAt: poll.createdAt,
      options,
      totalVotes: options.reduce((sum: number, o: any) => sum + o.votes, 0),
      myVoteOptionId: myVote?.pollOptionId ?? null,
    };
  }
}

export const pollService = new PollService();
