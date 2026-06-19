import { z } from 'zod';

const schema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET must be at least 32 characters')
    .refine((s) => s !== 'change-me-to-a-long-random-secret', {
      message: 'JWT_SECRET is still the example placeholder — set a real random secret',
    }),
  JWT_TTL_SECONDS: z.coerce.number().int().positive().default(3600),
  APP_NAME: z.string().default('Crypto Backend Starter'),
  NONCE_TTL_MS: z.coerce.number().int().positive().default(5 * 60 * 1000),
});

export type Config = z.infer<typeof schema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid configuration — ${issues}`);
  }
  return parsed.data;
}
