import { Request, Response, NextFunction } from 'express'
import { z } from 'zod'
import { AppError } from '../../shared/AppError'
import {
  categoriesRepo,
  entriesRepo,
  establishmentsRepo,
} from '../../shared/memoryStore'

const createSchema = z.object({
  establishment_id: z.string().min(1),
  type: z.enum(['custo', 'receita']),
  description: z.string().trim().min(1, 'Descrição é obrigatória'),
  amount: z.number().positive('Valor deve ser > 0'),
  entry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use yyyy-MM-dd'),
  category_id: z.string().nullable().optional(),
  recurrence: z.enum(['unica', 'diaria', 'semanal', 'mensal']).optional(),
  status: z.enum(['pendente', 'pago', 'cancelado']).optional(),
  payment_method: z
    .enum([
      'dinheiro',
      'pix',
      'cartao',
      'boleto',
      'transferencia',
      'outro',
    ])
    .nullable()
    .optional(),
  notes: z.string().nullable().optional(),
})

const updateSchema = createSchema
  .omit({ establishment_id: true })
  .partial()

const listQuerySchema = z.object({
  establishment_id: z.string().min(1),
  type: z.enum(['custo', 'receita', 'todos']).optional(),
  month: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  status: z.enum(['pendente', 'pago', 'cancelado', 'todos']).optional(),
})

function requireAuth(req: Request): string {
  if (!req.auth?.userId) {
    throw new AppError('Não autenticado', 401, 'UNAUTHORIZED')
  }
  return req.auth.userId
}

function ensureEntryAccess(req: Request, userId: string) {
  const entry = entriesRepo.getById(String(req.params.id))
  if (!entry) {
    throw new AppError('Lançamento não encontrado', 404, 'NOT_FOUND')
  }
  establishmentsRepo.assertOwner(entry.establishment_id, userId)
  return entry
}

export const entriesController = {
  list(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = requireAuth(req)
      const parsed = listQuerySchema.safeParse(req.query)
      if (!parsed.success) {
        throw new AppError(
          parsed.error.issues[0]?.message ?? 'Filtros inválidos',
          400,
          'VALIDATION'
        )
      }
      const { establishment_id, ...filters } = parsed.data
      establishmentsRepo.assertOwner(establishment_id, userId)
      entriesRepo.generateRecurring(establishment_id)
      const items = entriesRepo.list(establishment_id, filters)
      res.json({ items })
    } catch (err) {
      next(err)
    }
  },

  getById(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = requireAuth(req)
      const entry = ensureEntryAccess(req, userId)
      res.json({ item: entry })
    } catch (err) {
      next(err)
    }
  },

  create(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = requireAuth(req)
      const parsed = createSchema.safeParse(req.body)
      if (!parsed.success) {
        throw new AppError(
          parsed.error.issues[0]?.message ?? 'Dados inválidos',
          400,
          'VALIDATION'
        )
      }
      const { establishment_id, category_id, ...rest } = parsed.data
      establishmentsRepo.assertOwner(establishment_id, userId)

      if (category_id) {
        const cat = categoriesRepo.getById(category_id)
        if (!cat || cat.establishment_id !== establishment_id) {
          throw new AppError('Categoria inválida para este estabelecimento', 400, 'VALIDATION')
        }
      }

      const item = entriesRepo.create(establishment_id, userId, {
        ...rest,
        category_id: category_id ?? null,
      })
      if (item.recurrence !== 'unica') {
        entriesRepo.generateRecurring(establishment_id)
      }
      res.status(201).json({ item })
    } catch (err) {
      next(err)
    }
  },

  update(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = requireAuth(req)
      ensureEntryAccess(req, userId)
      const parsed = updateSchema.safeParse(req.body)
      if (!parsed.success) {
        throw new AppError(
          parsed.error.issues[0]?.message ?? 'Dados inválidos',
          400,
          'VALIDATION'
        )
      }
      const item = entriesRepo.update(String(req.params.id), parsed.data)
      res.json({ item })
    } catch (err) {
      next(err)
    }
  },

  remove(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = requireAuth(req)
      ensureEntryAccess(req, userId)
      entriesRepo.remove(String(req.params.id))
      res.status(204).send()
    } catch (err) {
      next(err)
    }
  },
}
