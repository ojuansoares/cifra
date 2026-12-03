import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { env, isSupabaseConfigured } from '../config/env'
import { AppError } from '../shared/AppError'
import { authService } from '../modules/auth/auth.service'

export interface AuthPayload {
  userId: string
  email: string
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthPayload
    }
  }
}

/**
 * Aceita:
 * 1) JWT local assinado com JWT_SECRET (testes / modo local)
 * 2) JWT do Supabase Auth (validado via auth.getUser) quando configurado
 */
export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) {
    return next(new AppError('Token ausente', 401, 'UNAUTHORIZED'))
  }

  const token = header.slice(7)

  // 1) JWT local (rápido — cobre Jest e modo sem Supabase)
  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as AuthPayload
    if (payload?.userId) {
      req.auth = { userId: payload.userId, email: payload.email ?? '' }
      return next()
    }
  } catch {
    // segue para Supabase
  }

  // 2) Supabase Auth
  if (isSupabaseConfigured) {
    const resolved = await authService.resolveSupabaseUser(token)
    if (resolved) {
      req.auth = resolved
      return next()
    }
  }

  return next(new AppError('Token inválido ou expirado', 401, 'UNAUTHORIZED'))
}
