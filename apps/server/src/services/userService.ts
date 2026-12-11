import { prisma } from '../database/prisma.js';
import { HttpError } from '../utils/httpError.js';

export function safeUserFields() {
  return {
    id: true,
    username: true,
    displayName: true,
    avatar: true,
    role: true,
    status: true,
    createdAt: true,
    lastSeenAt: true,
    // never: email, passwordHash
  };
}

export async function getPublicProfile(username: string) {
  const user = await prisma.user.findUnique({
    where: { username },
    select: {
      ...safeUserFields(),
      profile: {
        select: { bio: true, status: true, visibility: true },
      },
    },
  });
  if (!user) throw HttpError.notFound(`User @${username} not found`);
  if (user.status !== 'ACTIVE') throw HttpError.notFound(`User @${username} not found`);
  return user;
}

export async function updateMe(
  userId: string,
  data: {
    displayName?: string;
    avatar?: string | null;
    bio?: string | null;
    status?: string | null;
    visibility?: string;
  },
) {
  const { bio, status, visibility, ...userFields } = data;
  const profileData = { bio, status, visibility };

  const user = await prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({
      where: { id: userId },
      data: { ...userFields },
      select: { ...safeUserFields(), email: true },
    });
    const profileUpdate: { bio?: string | null; status?: string | null; visibility?: string } = {};
    if (bio !== undefined) profileUpdate.bio = bio;
    if (status !== undefined) profileUpdate.status = status;
    if (visibility !== undefined) profileUpdate.visibility = visibility;
    if (Object.keys(profileUpdate).length) {
      await tx.userProfile.upsert({
        where: { userId },
        create: { userId, ...profileUpdate },
        update: profileUpdate,
      });
    }
    return updated;
  });
  return user;
}

export async function getSettings(userId: string) {
  const settings = await prisma.userSettings.findUnique({ where: { userId } });
  if (!settings) {
    return prisma.userSettings.create({ data: { userId } });
  }
  return settings;
}

export async function updateSettings(
  userId: string,
  data: { theme?: string; privacy?: string; notificationPreferences?: Record<string, boolean> },
) {
  const { notificationPreferences, ...rest } = data;
  return prisma.userSettings.upsert({
    where: { userId },
    create: {
      userId,
      ...(rest.theme ? { theme: rest.theme } : {}),
      ...(rest.privacy ? { privacy: rest.privacy } : {}),
      ...(notificationPreferences ? { notificationPreferences: JSON.stringify(notificationPreferences) } : {}),
    },
    update: {
      ...(rest.theme ? { theme: rest.theme } : {}),
      ...(rest.privacy ? { privacy: rest.privacy } : {}),
      ...(notificationPreferences ? { notificationPreferences: JSON.stringify(notificationPreferences) } : {}),
    },
  });
}

export async function searchUsers(query: string, currentUserId: string) {
  const q = query.trim();
  const users = await prisma.user.findMany({
    where: {
      status: 'ACTIVE',
      id: { not: currentUserId },
      OR: [
        { username: { contains: q } },
        { displayName: { contains: q } },
      ],
    },
    select: safeUserFields(),
    take: 20,
    orderBy: { username: 'asc' },
  });
  return users;
}

export async function deleteAccount(userId: string): Promise<void> {
  // Cascade deletes set up in schema handle most child records.
  await prisma.user.delete({ where: { id: userId } });
}
