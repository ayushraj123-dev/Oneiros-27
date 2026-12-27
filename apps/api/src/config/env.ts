import { z } from 'zod';

const optionalString = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().min(1).optional(),
);

const optionalUrl = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().url().optional(),
);

const optionalEmail = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().email().optional(),
);

export const EnvSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'production', 'test'])
      .default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    CORS_ORIGIN: z.string().default('http://localhost:3000'),

    // PostgreSQL
    DATABASE_URL: z.string().min(1),
    DATABASE_DIRECT_URL: optionalString,
    SUPABASE_CA_CERT_PATH: optionalString,
    PG_POOL_MAX: z.coerce.number().int().positive().default(15),

    // Redis
    REDIS_URL: z.string().min(1),

    // Auth / Sessions (required when NODE_ENV === 'production')
    JWT_SECRET: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().min(16).optional(),
    ),

    // Cloudflare R2 Object Storage (public + private buckets)
    R2_ACCOUNT_ID: optionalString,
    R2_ACCESS_KEY_ID: optionalString,
    R2_SECRET_ACCESS_KEY: optionalString,
    R2_PUBLIC_BUCKET: optionalString,
    R2_PUBLIC_URL: optionalUrl,
    R2_PRIVATE_BUCKET: optionalString,

    // Payments: CCAvenue (primary)
    CCAVENUE_MERCHANT_ID: optionalString,
    CCAVENUE_ACCESS_CODE: optionalString,
    CCAVENUE_WORKING_KEY: optionalString,
    CCAVENUE_CALLBACK_URL: optionalUrl,

    // Payments: Static UPI QR (fallback)
    UPI_VPA: optionalString,
    UPI_PAYEE_NAME: optionalString,
    UPI_QR_URL: optionalUrl,

    // Email: AWS SES (production) & Mailpit SMTP (local dev fallback)
    AWS_REGION: optionalString,
    AWS_ACCESS_KEY_ID: optionalString,
    AWS_SECRET_ACCESS_KEY: optionalString,
    SES_FROM_EMAIL: optionalEmail,
    SMTP_HOST: optionalString,
    SMTP_PORT: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.coerce.number().int().positive().optional(),
    ),

    // External CA Portal Webhook Outbox
    CA_PORTAL_WEBHOOK_URL: optionalUrl,
    CA_PORTAL_WEBHOOK_SECRET: optionalString,
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production') {
      if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
        ctx.addIssue({
          code: 'custom',
          path: ['JWT_SECRET'],
          message:
            'JWT_SECRET is required in production and must be at least 32 characters',
        });
      }
    }
  });

export type Env = z.infer<typeof EnvSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  return EnvSchema.parse(config);
}
