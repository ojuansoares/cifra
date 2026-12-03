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

  async refresh(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.refreshToken(req.body?.refreshToken)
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

  async forgotPassword(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.forgotPassword(req.body?.email)
      res.json(result)
    } catch (err) {
      next(err)
    }
  },

  async resendConfirmation(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.resendConfirmation(req.body?.email)
      res.json(result)
    } catch (err) {
      next(err)
    }
  },

  async logout(req: Request, res: Response, next: NextFunction) {
    try {
      const header = req.headers.authorization
      const accessToken = header?.startsWith('Bearer ') ? header.slice(7) : undefined
      const result = await authService.logout(accessToken)
      res.json(result)
    } catch (err) {
      next(err)
    }
  },
}
