import { z } from 'zod';

export const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

export const updateContentSchema = z.object({
  type: z.enum(['content', 'settings']),
  data: z.record(z.string(), z.any()), // Can be more specific based on actual data structures
});
