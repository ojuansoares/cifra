import express from 'express'
import cors from 'cors'
import { env } from './config/env'
import { AppError } from './shared/AppError'
import authRoutes from './modules/auth/auth.routes'
import establishmentsRoutes from './modules/establishments/establishments.routes'
import categoriesRoutes from './modules/categories/categories.routes'
import entriesRoutes from './modules/entries/entries.routes'
import { requireAuth } from './middlewares/auth.middleware'

const app = express()

app.use(express.json())
app.use(
  cors({
    origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN.split(','),
  })
)

app.use((req, res, next) => {
  const startedAt = Date.now()
  res.on('finish', () => {
    const durationMs = Date.now() - startedAt
    console.log(
      `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${durationMs}ms)`
    )
  })
  next()
})

app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'cifra-api',
    ts: new Date().toISOString(),
    supabaseConfigured: Boolean(env.SUPABASE_URL && env.SUPABASE_ANON_KEY),
  })
})

app.use('/auth', authRoutes)
app.use('/establishments', establishmentsRoutes)
app.use('/categories', categoriesRoutes)
app.use('/entries', entriesRoutes)

app.get('/me/protected', requireAuth, (req, res) => {
  res.json({ ok: true, auth: req.auth })
})

app.use((err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (err instanceof AppError) {
    console.error(`[${req.method} ${req.path}] AppError ${err.statusCode}: ${err.message}`)
    res.status(err.statusCode).json({ error: err.message, code: err.code })
    return
  }

  console.error(`[${req.method} ${req.path}] ERRO INESPERADO:`, err)
  res.status(500).json({ error: 'Erro interno inesperado' })
})

export default app
