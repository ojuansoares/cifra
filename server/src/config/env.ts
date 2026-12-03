import 'dotenv/config'
import { z } from 'zod'

/** Aceita string vazia do .env como "não definido". */
const optionalNonEmpty = z.preprocess(
  (value) => (value === '' || value === null ? undefined : value),
  z.string().min(1).optional()
)

const envSchema = z.object({
  PORT: z.coerce.number().default(3000),
  API_URL: z.string().default('http://localhost:3000'),
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  // Supabase — optional até a Fase 8/9
  SUPABASE_URL: z.preprocess(
    (value) => (value === '' || value === null ? undefined : value),
    z.string().url().optional()
  ),
  SUPABASE_ANON_KEY: optionalNonEmpty,
  SUPABASE_SERVICE_ROLE_KEY: optionalNonEmpty,
  /** Valida JWT do Supabase Auth (quando trocar o auth local). */
  SUPABASE_JWT_SECRET: optionalNonEmpty,
  JWT_SECRET: z.string().default('dev-secret-change-me'),
  CORS_ORIGIN: z.string().default('*'),
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  console.error('[CIFRA][ENV] Variáveis inválidas:', parsed.error.flatten().fieldErrors)
  process.exit(1)
}

export const env = parsed.data

export const isSupabaseConfigured = Boolean(env.SUPABASE_URL && env.SUPABASE_ANON_KEY)
