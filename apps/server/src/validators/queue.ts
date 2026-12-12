import { z } from 'zod';
import { MEDIA_TYPES } from './playback.js';

export const addQueueItemSchema = z.object({
  mediaUrl: z.string().url().max(2048),
  mediaType: z.enum(MEDIA_TYPES),
  title: z.string().max(200).optional(),
});

export const reorderQueueItemSchema = z.object({
  position: z.number().int().min(0),
});

export type AddQueueItemInput = z.infer<typeof addQueueItemSchema>;
