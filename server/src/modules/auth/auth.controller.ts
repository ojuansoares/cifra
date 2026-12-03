import { Request, Response, NextFunction } from 'express'
import { authService } from './auth.service'
import { AppError } from '../../shared/AppError'

export const authController = {
  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.register(req.body)
      res.status(201).json(result)
    } catch (err) {
      next(err)
    }
  },

  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.login(req.body)
      res.json(result)
    } catch (err) {
      next(err)
    }
  },

  async me(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.auth) throw new AppError('Não autenticado', 401, 'UNAUTHORIZED')
      const user = await authService.me(req.auth.userId, req.auth.email)
      res.json({ user })
    } catch (err) {
      next(err)
    }
  },

  async logout(_req: Request, res: Response) {
    res.json({ ok: true })
  },
}
