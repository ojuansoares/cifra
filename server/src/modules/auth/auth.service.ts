import jwt from 'jsonwebtoken'
import { AppError } from '../../shared/AppError'
import { env } from '../../config/env'

// ─── Auth offline-first (stub com JWT real) ──────────────────
// Ainda sem banco: guarda usuários em memória para o scaffold subir.
// Tokens são JWT assinados com JWT_SECRET (compatível com requireAuth).
// Substituir por Supabase Auth + Postgres no próximo passo.

interface StoredUser {
  id: string
  name: string
  email: string
  passwordHash: string
}

const memoryUsers = new Map<string, StoredUser>()

function simpleHash(password: string): string {
  // Apenas para o scaffold local — NÃO usar em produção.
  let hash = 0
  for (let i = 0; i < password.length; i++) {
    hash = (hash << 5) - hash + password.charCodeAt(i)
    hash |= 0
  }
  return `dev_${Math.abs(hash)}_${password.length}`
}

function toPublicUser(user: StoredUser) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
  }
}

function signTokens(user: StoredUser): {
  accessToken: string
  refreshToken: string
} {
  const payload = { userId: user.id, email: user.email }
  const accessToken = jwt.sign(payload, env.JWT_SECRET, { expiresIn: '7d' })
  const refreshToken = jwt.sign(
    { userId: user.id, type: 'refresh' },
    env.JWT_SECRET,
    { expiresIn: '30d' }
  )
  return { accessToken, refreshToken }
}

export const authService = {
  async register(payload: { name?: string; email?: string; password?: string }) {
    const name = payload.name?.trim()
    const email = payload.email?.trim().toLowerCase()
    const password = payload.password

    if (!name || !email || !password) {
      throw new AppError('Nome, email e senha são obrigatórios', 400, 'VALIDATION')
    }
    if (password.length < 6) {
      throw new AppError('Senha deve ter ao menos 6 caracteres', 400, 'VALIDATION')
    }
    if (memoryUsers.has(email)) {
      throw new AppError('Já existe uma conta com este email', 409, 'CONFLICT')
    }

    const user: StoredUser = {
      id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name,
      email,
      passwordHash: simpleHash(password),
    }
    memoryUsers.set(email, user)

    return {
      ...signTokens(user),
      user: toPublicUser(user),
    }
  },

  async login(payload: { email?: string; password?: string }) {
    const email = payload.email?.trim().toLowerCase()
    const password = payload.password

    if (!email || !password) {
      throw new AppError('Email e senha são obrigatórios', 400, 'VALIDATION')
    }

    const user = memoryUsers.get(email)
    if (!user || user.passwordHash !== simpleHash(password)) {
      throw new AppError('Credenciais inválidas', 401, 'UNAUTHORIZED')
    }

    return {
      ...signTokens(user),
      user: toPublicUser(user),
    }
  },

  async me(userId: string) {
    for (const user of memoryUsers.values()) {
      if (user.id === userId) return toPublicUser(user)
    }
    throw new AppError('Usuário não encontrado', 404, 'NOT_FOUND')
  },
}
