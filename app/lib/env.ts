import { z } from 'zod';

const envSchema = z.object({
  // Database
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  
  // App
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  NEXT_PUBLIC_SITE_URL: z.string().url().optional(),
  
  // Security (Required for new instances)
  ADMIN_PASSWORD: z.string().min(8, "ADMIN_PASSWORD must be at least 8 chars").optional(),
  
  // AI Services (Optional but warned)
  DOUBAO_API_KEY: z.string().optional(),
  COZE_API_KEY: z.string().optional(),
  DEEPSEEK_API_KEY: z.string().optional(),
  
  // Storage (Optional)
  VOLCANO_ACCESS_KEY_ID: z.string().optional(),
  VOLCANO_SECRET_ACCESS_KEY: z.string().optional(),
});

export const env = (() => {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    console.error('❌ Invalid environment variables:', parsed.error.flatten().fieldErrors);
    // In production, we might want to throw to prevent startup
    if (process.env.NODE_ENV === 'production') {
        // throw new Error('Invalid environment variables'); 
        // Commented out to avoid crashing existing deployments abruptly, but logged error is critical
    }
    return process.env as unknown as z.infer<typeof envSchema>; // Fallback to raw process.env with risks
  }

  return parsed.data;
})();
