import { prisma } from '../database/prisma.js';
import { emitNotification } from '../socket/social.js';
import type { Server as IOServer } from 'socket.io';

/** Maps notification types to UserSettings.notificationPreferences keys. */
const PREF_KEY: Record<string, string> = {
  FRIEND_REQUEST: 'friendRequests',
  FRIEND_ACCEPTED: 'friendRequests',
  ROOM_INVITE: 'roomInvites',
  DM: 'dms',
  MENTION: 'mentions',
  MODERATION: 'moderation',
};

export interface NotificationInput {
  type: string;
  title: string;
  body?: string | null;
  link?: string | null;
  relatedId?: string | null;
}

/**
 * Create a notification record respecting the recipient's preferences,
 * then push it to their live socket when connected. Returns null when the
 * user has disabled this notification category.
 */
export async function notifyUser(
  io: IOServer | undefined,
  userId: string,
  input: NotificationInput,
) {
  const settings = await prisma.userSettings.findUnique({ where: { userId } });
  if (settings) {
    try {
      const prefs = JSON.parse(settings.notificationPreferences) as Record<string, boolean>;
      const key = PREF_KEY[input.type];
      if (key && prefs[key] === false) return null;
    } catch {
      // malformed prefs JSON — notify anyway
    }
  }

  const notification = await prisma.notification.create({
    data: {
      userId,
      type: input.type,
      title: input.title,
      body: input.body ?? null,
      link: input.link ?? null,
      relatedId: input.relatedId ?? null,
    },
  });

  if (io) emitNotification(io, userId, notification);
  return notification;
}
