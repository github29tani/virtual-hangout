import { z } from 'zod';
import { passwordSchema } from './auth.js';

export const updateMeSchema = z
  .object({
    displayName: z.string().trim().min(2, 'Display name is required').max(60).optional(),
    fullName: z.string().trim().min(2).max(80).optional(),
    avatar: z.string().trim().url('Avatar must be a URL').max(500).optional().nullable(),
    bio: z.string().trim().max(500, 'Bio is too long').optional().nullable(),
    status: z.string().trim().max(120).optional().nullable(),
    visibility: z.enum(['PUBLIC', 'FRIENDS', 'PRIVATE']).optional(),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const updateSettingsSchema = z
  .object({
    theme: z.enum(['dark', 'light', 'system']).optional(),
    privacy: z.enum(['default', 'restricted', 'locked']).optional(),
    notificationPreferences: z
      .object({
        friendRequests: z.boolean(),
        roomInvites: z.boolean(),
        dms: z.boolean(),
        mentions: z.boolean(),
        moderation: z.boolean(),
      })
      .optional(),
  })
  .strict();

export const searchQuerySchema = z.object({
  q: z.string().trim().min(1, 'Search term is required').max(60),
});
