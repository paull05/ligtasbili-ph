import dotenv from 'dotenv';
import path from 'node:path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1).default('pglite://./data/pgdata'),
  HMAC_IDENTIFIER_PEPPER: z
    .string()
    .min(32)
    .default('dev_only_replace_with_64_char_random_hex_pepper_for_hmac_sha256_01'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(32)
    .default('dev_only_replace_with_64_char_random_hex_access_secret_key_02'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32)
    .default('dev_only_replace_with_64_char_random_hex_refresh_secret_key_03'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  UPLOAD_DIR: z.string().default('./uploads'),
  MAX_UPLOAD_MB: z.coerce.number().positive().default(10),
  INITIAL_ADMIN_EMAIL: z.string().email().optional().or(z.literal('')),
  INITIAL_ADMIN_PASSWORD: z.string().min(12).optional().or(z.literal('')),
  INITIAL_ADMIN_NAME: z.string().min(2).max(100).optional(),
  SERVE_WEB_DIST: z.enum(['true', 'false']).default('true'),
});

const parsedEnv = envSchema.parse(process.env);

if (parsedEnv.NODE_ENV === 'production') {
  const secretFields = [
    ['HMAC_IDENTIFIER_PEPPER', parsedEnv.HMAC_IDENTIFIER_PEPPER],
    ['JWT_ACCESS_SECRET', parsedEnv.JWT_ACCESS_SECRET],
    ['JWT_REFRESH_SECRET', parsedEnv.JWT_REFRESH_SECRET],
  ] as const;

  for (const [name, val] of secretFields) {
    if (val.startsWith('dev_only_')) {
      throw new Error(
        `[LigtasBili Security Guard] Refusing to start in production with default ${name}. Run "npm run secrets:generate" and update your environment variables.`
      );
    }
  }
}

export const env = parsedEnv;
