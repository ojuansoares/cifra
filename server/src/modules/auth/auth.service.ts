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

  /** Troca refresh token por nova sessão (local ou Supabase). */
  async refreshToken(refreshToken?: string) {
    if (!refreshToken) {
      throw new AppError('Refresh token é obrigatório', 400, 'VALIDATION')
    }

    if (useLocalAuth()) {
      let payload: { userId?: string; type?: string }
      try {
        payload = jwt.verify(refreshToken, env.JWT_SECRET) as {
          userId?: string
          type?: string
        }
      } catch {
        throw new AppError('Refresh token inválido ou expirado', 401, 'UNAUTHORIZED')
      }
      if (payload.type !== 'refresh' || !payload.userId) {
        throw new AppError('Refresh token inválido ou expirado', 401, 'UNAUTHORIZED')
      }
      for (const user of memoryUsers.values()) {
        if (user.id === payload.userId) {
          return { ...signLocalTokens(user), user: toPublicUser(user) }
        }
      }
      throw new AppError('Refresh token inválido ou expirado', 401, 'UNAUTHORIZED')
    }

    const supabase = getSupabase()!
    const { data, error } = await supabase.auth.refreshSession({
      refresh_token: refreshToken,
    })
    if (error || !data.session || !data.user) {
      throw new AppError('Refresh token inválido ou expirado', 401, 'UNAUTHORIZED')
    }
    return sessionResponse(data.session, data.user)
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

  /** Envia email de recuperação de senha (Supabase Auth). */
  async forgotPassword(email?: string) {
    const normalized = email?.trim().toLowerCase()
    if (!normalized) {
      throw new AppError('Email é obrigatório', 400, 'VALIDATION')
    }

    // Resposta uniforme (não revela se a conta existe).
    const generic = {
      message: 'Se o email existir, enviaremos as instruções de recuperação.',
    }

    if (useLocalAuth()) {
      if (memoryUsers.has(normalized)) {
        return { ...generic, message: 'Instruções enviadas (modo local).' }
      }
      return generic
    }

    const supabase = getSupabase()!
    const { error } = await supabase.auth.resetPasswordForEmail(normalized, {
      redirectTo: process.env.SUPABASE_RESET_REDIRECT ?? `${env.API_URL}/health`,
    })
    if (error && !/rate/i.test(error.message)) {
      // Erros de rate/infra não devem vazar; validação básica sim.
      if (error.message.toLowerCase().includes('invalid')) {
        throw new AppError('Email inválido', 400, 'VALIDATION')
      }
    }
    return generic
  },

  /** Reenvia email de confirmação de cadastro. */
  async resendConfirmation(email?: string) {
    const normalized = email?.trim().toLowerCase()
    if (!normalized) {
      throw new AppError('Email é obrigatório', 400, 'VALIDATION')
    }

    const generic = {
      message: 'Se o email existir e ainda não foi confirmado, enviaremos o link.',
    }

    if (useLocalAuth()) {
      return generic
    }

    const supabase = getSupabase()!
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: normalized,
      options: {
        emailRedirectTo: process.env.SUPABASE_RESET_REDIRECT ?? `${env.API_URL}/health`,
      },
    })
    if (error && error.message.toLowerCase().includes('invalid')) {
      throw new AppError('Email inválido', 400, 'VALIDATION')
    }
    return generic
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

  /**
   * Revoga a sessão no Supabase (refresh + access) usando o JWT do usuário.
   * POST /auth/v1/logout com Bearer — sem service role.
   * Local/test: stateless (nada a revogar).
   */
  async logout(accessToken?: string): Promise<{ ok: true }> {
    if (useLocalAuth() || !accessToken) {
      return { ok: true }
    }

    try {
      const res = await fetch(`${env.SUPABASE_URL}/auth/v1/logout`, {
        method: 'POST',
        headers: {
          apikey: env.SUPABASE_ANON_KEY,
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      })
      // 200/204 ok; 401/403 = token já inválido/expirado → ignora (idempotente)
      if (!res.ok && res.status !== 401 && res.status !== 403) {
        console.warn('[auth.logout] Supabase logout HTTP', res.status)
      }
    } catch (err) {
      console.warn('[auth.logout] falha ao revogar sessão:', (err as Error).message)
    }

    return { ok: true }
  },
}
