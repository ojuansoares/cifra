import { Request, Response, NextFunction } from 'express'
import { z } from 'zod'
import { AppError } from '../../shared/AppError'
import {
  establishmentsRepo,
  Establishment,
} from '../../shared/memoryStore'

const createSchema = z.object({
  name: z.string().trim().min(1, 'Nome é obrigatório'),
  business_type: z
    .enum(['restaurante', 'bar', 'loja', 'servicos', 'outro'])
    .optional(),
  document: z.string().optional(),
})

const updateSchema = z.object({
  name: z.string().trim().min(1).optional(),
  business_type: z
    .enum(['restaurante', 'bar', 'loja', 'servicos', 'outro'])
    .optional(),
  document: z.string().nullable().optional(),
  is_active: z.boolean().optional(),
})

function requireAuth(req: Request): string {
  if (!req.auth?.userId) {
    throw new AppError('Não autenticado', 401, 'UNAUTHORIZED')
  }
  return req.auth.userId
}

export const establishmentsController = {
  list(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = requireAuth(req)
      const items = establishmentsRepo.listByOwner(userId)
      res.json({ items })
    } catch (err) {
      next(err)
    }
  },

  getById(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = requireAuth(req)
      const est = establishmentsRepo.assertOwner(String(req.params.id), userId)
      res.json({ item: est })
    } catch (err) {
      next(err)
    }
  },

  create(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = requireAuth(req)
      const parsed = createSchema.safeParse(req.body)
      if (!parsed.success) {
        throw new AppError(parsed.error.issues[0]?.message ?? 'Dados inválidos', 400, 'VALIDATION')
      }
      const item = establishmentsRepo.create(userId, parsed.data)
      res.status(201).json({ item })
    } catch (err) {
      next(err)
    }
  },

  update(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = requireAuth(req)
      const parsed = updateSchema.safeParse(req.body)
      if (!parsed.success) {
        throw new AppError(parsed.error.issues[0]?.message ?? 'Dados inválidos', 400, 'VALIDATION')
      }
      const item = establishmentsRepo.update(String(req.params.id), userId, parsed.data)
      res.json({ item })
    } catch (err) {
      next(err)
    }
  },

  remove(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = requireAuth(req)
      establishmentsRepo.remove(String(req.params.id), userId)
      res.status(204).send()
    } catch (err) {
      next(err)
    }
  },
}
