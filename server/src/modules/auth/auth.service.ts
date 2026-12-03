import jwt from 'jsonwebtoken'
import type { Session, User } from '@supabase/supabase-js'
import { AppError } from '../../shared/AppError'
import { env, isSupabaseConfigured } from '../../config/env'
import { getSupabase } from '../../config/supabase'

// ─── Auth: Supabase Auth quando configurado; local em testes ─
// NODE_ENV=test → fallback em memória (Jest hermético, sem rede).
// Demais ambientes com SUPABASE_URL+ANON → Supabase Auth (users reais).

interface StoredUser {
  id: string
  name: string
  email: string
  passwordHash: string
}

const memoryUsers = new Map<string, StoredUser>()

function useLocalAuth(): boolean {
  return env.NODE_ENV === 'test' || !isSupabaseConfigured
}

function simpleHash(password: string): string {
  // Apenas para o scaffold local — NÃO usar em produção.
  let hash = 0
  for (let i = 0; i < password.length; i++) {
    hash = (hash << 5) - hash + password.charCodeAt(i)
    hash |= 0
  }
  return `dev_${Math.abs(hash)}_${password.length}`
}

function toPublicUser(user: { id: string; name?: string; email?: string }) {
  const email = user.email ?? ''
  return {
    id: user.id,
    name: user.name ?? email.split('@')[0] ?? 'Usuario',
    email,
  }
}

function nameFromMeta(user: User): string {
  const meta = user.user_metadata ?? {}
  const name =
    (meta.name as string | undefined) ||
    (meta.full_name as string | undefined) ||
    user.email?.split('@')[0] ||
    'Usuario'
  return name
}

function signLocalTokens(user: StoredUser): {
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

function sessionResponse(session: Session, user: User) {
  return {
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    user: toPublicUser({
      id: user.id,
      email: user.email,
      name: nameFromMeta(user),
    }),
  }
}

function mapSupabaseError(message: string): AppError {
  const lower = message.toLowerCase()
  if (lower.includes('already registered') || lower.includes('already been registered')) {
    return new AppError('Já existe uma conta com este email', 409, 'CONFLICT')
  }
  if (lower.includes('invalid login credentials')) {
    return new AppError('Credenciais inválidas', 401, 'UNAUTHORIZED')
  }
  if (lower.includes('email not confirmed')) {
    return new AppError('Confirme seu email antes de fazer login', 403, 'FORBIDDEN')
  }
  if (lower.includes('password should be at least')) {
    return new AppError('Senha deve ter ao menos 6 caracteres', 400, 'VALIDATION')
  }
  return new AppError(message, 400, 'VALIDATION')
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

    if (useLocalAuth()) {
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
        ...signLocalTokens(user),
        user: toPublicUser(user),
      }
    }

    const supabase = getSupabase()!
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name } },
    })

    if (error) throw mapSupabaseError(error.message)
    if (!data.user) throw new AppError('Falha ao criar conta', 400, 'VALIDATION')

    // Email confirmation OFF → session retornada; ON → só user (login após confirmar)
    if (data.session) {
      return sessionResponse(data.session, data.user)
    }

    if (!data.user.identities || data.user.identities.length === 0) {
      throw new AppError('Já existe uma conta com este email', 409, 'CONFLICT')
    }

    return {
      accessToken: null,
      refreshToken: null,
      user: toPublicUser({
        id: data.user.id,
        email: data.user.email,
        name,
      }),
      needsEmailConfirmation: true,
      message:
        'Cadastro criado. Confira seu email e confirme a conta antes de fazer login.',
    }
  },

  async login(payload: { email?: string; password?: string }) {
    const email = payload.email?.trim().toLowerCase()
    const password = payload.password

    if (!email || !password) {
      throw new AppError('Email e senha são obrigatórios', 400, 'VALIDATION')
    }

    if (useLocalAuth()) {
      const user = memoryUsers.get(email)
      if (!user || user.passwordHash !== simpleHash(password)) {
        throw new AppError('Credenciais inválidas', 401, 'UNAUTHORIZED')
      }
      return {
        ...signLocalTokens(user),
        user: toPublicUser(user),
      }
    }

    const supabase = getSupabase()!
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) throw mapSupabaseError(error.message)
    if (!data.session || !data.user) {
      throw new AppError('Credenciais inválidas', 401, 'UNAUTHORIZED')
    }

    return sessionResponse(data.session, data.user)
  },

  async me(userId: string, email?: string) {
    if (useLocalAuth()) {
      for (const user of memoryUsers.values()) {
        if (user.id === userId) return toPublicUser(user)
      }
      throw new AppError('Usuário não encontrado', 404, 'NOT_FOUND')
    }

    // Sem service role não há admin.getUserById — usa o payload do token (middleware).
    if (email) {
      return toPublicUser({ id: userId, email })
    }
    throw new AppError('Usuário não encontrado', 404, 'NOT_FOUND')
  },

  /** Usado pelo middleware quando o token é Supabase JWT. */
  async resolveSupabaseUser(token: string): Promise<{ userId: string; email: string } | null> {
    if (!isSupabaseConfigured) return null
    try {
      const supabase = getSupabase()!
      const { data, error } = await supabase.auth.getUser(token)
      if (error || !data.user) return null
      return {
        userId: data.user.id,
        email: data.user.email ?? '',
      }
    } catch {
      return null
    }
  },
}
