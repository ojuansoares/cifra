import { Request, Response, NextFunction } from 'express'
import { z } from 'zod'
import { AppError } from '../../shared/AppError'
import {
  categoriesRepo,
  establishmentsRepo,
} from '../../shared/memoryStore'

const createSchema = z.object({
  establishment_id: z.string().min(1),
  name: z.string().trim().min(1, 'Nome é obrigatório'),
  type: z.enum(['custo', 'receita']),
  color: z.string().optional(),
  icon: z.string().optional(),
  is_default: z.boolean().optional(),
})

const updateSchema = z.object({
  name: z.string().trim().min(1).optional(),
  color: z.string().optional(),
  icon: z.string().optional(),
  is_active: z.boolean().optional(),
  sort_order: z.number().int().optional(),
})

function requireAuth(req: Request): string {
  if (!req.auth?.userId) {
    throw new AppError('Não autenticado', 401, 'UNAUTHORIZED')
  }
  return req.auth.userId
}

function assertCategoryAccess(categoryId: string, userId: string) {
  const cat = categoriesRepo.getById(categoryId)
  if (!cat) {
    throw new AppError('Categoria não encontrada', 404, 'NOT_FOUND')
  }
  establishmentsRepo.assertOwner(cat.establishment_id, userId)
  return cat
}

export const categoriesController = {
  list(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = requireAuth(req)
      const establishmentId = String(req.query.establishment_id ?? '')
      if (!establishmentId) {
        throw new AppError('establishment_id é obrigatório', 400, 'VALIDATION')
      }
      establishmentsRepo.assertOwner(establishmentId, userId)
      const items = categoriesRepo.listByEstablishment(establishmentId)
      res.json({ items })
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
      establishmentsRepo.assertOwner(parsed.data.establishment_id, userId)
      const item = categoriesRepo.create(parsed.data.establishment_id, parsed.data)
      res.status(201).json({ item })
    } catch (err) {
      next(err)
    }
  },

  update(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = requireAuth(req)
      assertCategoryAccess(String(req.params.id), userId)
      const parsed = updateSchema.safeParse(req.body)
      if (!parsed.success) {
        throw new AppError(parsed.error.issues[0]?.message ?? 'Dados inválidos', 400, 'VALIDATION')
      }
      const item = categoriesRepo.update(String(req.params.id), parsed.data)
      res.json({ item })
    } catch (err) {
      next(err)
    }
  },

  remove(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = requireAuth(req)
      assertCategoryAccess(String(req.params.id), userId)
      categoriesRepo.softRemove(String(req.params.id))
      res.status(204).send()
    } catch (err) {
      next(err)
    }
  },
}
