import { Router } from 'express'
import { authController } from './auth.controller'
import { requireAuth } from '../../middlewares/auth.middleware'

const router = Router()

router.post('/register', authController.register)
router.post('/login', authController.login)
router.post('/refresh', authController.refresh)
router.get('/me', requireAuth, authController.me)
router.post('/logout', authController.logout)
router.post('/forgot-password', authController.forgotPassword)
router.post('/resend-confirmation', authController.resendConfirmation)

export default router
