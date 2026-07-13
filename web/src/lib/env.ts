// Environment variable validation. Throw early with a clear message if anything is wrong.
// Import this in any server-side code that needs config.

import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z.string().min(1).default("file:./dev.db"),
  LLM_PROVIDER: z.enum(["mock", "openai", "anthropic"]).default("mock"),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default("gpt-4o-mini"),
  ANTHROPIC_API_KEY: z.string().optional(),
  ANTHROPIC_MODEL: z.string().default("claude-sonnet-4-5"),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_PRICE_ID: z.string().optional(),
  STRIPE_PUBLISHABLE_KEY: z.string().optional(),
  REDIS_URL: z.string().optional(),
  // Defaults to "false": the paywall bypass is a dev-only affordance and must
  // never be the production default. A production boot with it enabled throws
  // in getEnv() below.
  DEV_PAYWALL_BYPASS: z.enum(["true", "false"]).default("false"),
});

export type Env = z.infer<typeof envSchema>;

let cached: Env | null = null;

export function getEnv(): Env {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("\n  ");
    throw new Error(`Invalid environment variables:\n  ${issues}`);
  }
  // Hard production guard: the dev paywall bypass must never be live in prod.
  if (
    parsed.data.NODE_ENV === "production" &&
    parsed.data.DEV_PAYWALL_BYPASS === "true"
  ) {
    throw new Error(
      "Invalid environment: DEV_PAYWALL_BYPASS must be 'false' in production.",
    );
  }
  cached = parsed.data;
  return cached;
}

// Checkout uses inline price_data, so only the secret key is required to run
// real Stripe. The webhook additionally needs STRIPE_WEBHOOK_SECRET.
export function isStripeConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.STRIPE_SECRET_KEY);
}
