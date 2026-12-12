import { z } from 'zod';

export const MEDIA_TYPES = ['youtube', 'direct-video', 'direct-audio'] as const;

export const playbackUpdateSchema = z.object({
  action: z.enum(['play', 'pause', 'seek', 'source-change']),
  currentTime: z.number().min(0).optional(),
  mediaUrl: z.string().url().max(2048).optional(),
  mediaType: z.enum(MEDIA_TYPES).optional(),
  title: z.string().max(200).optional(),
});

export const socketPlaybackRequestSchema = z.object({
  roomId: z.string().min(1),
});

export const socketPlaybackPlaySchema = z.object({
  roomId: z.string().min(1),
  currentTime: z.number().min(0).optional(),
});

export const socketPlaybackPauseSchema = z.object({
  roomId: z.string().min(1),
  currentTime: z.number().min(0).optional(),
});

export const socketPlaybackSeekSchema = z.object({
  roomId: z.string().min(1),
  currentTime: z.number().min(0),
});

export const socketPlaybackSourceChangedSchema = z.object({
  roomId: z.string().min(1),
  mediaUrl: z.string().url().max(2048),
  mediaType: z.enum(MEDIA_TYPES),
  title: z.string().max(200).optional(),
});

export const socketPlaybackEndedSchema = z.object({
  roomId: z.string().min(1),
});

export type PlaybackUpdateInput = z.infer<typeof playbackUpdateSchema>;
