import { Router } from 'express'
import { establishmentsController } from './establishments.controller'
import { requireAuth } from '../../middlewares/auth.middleware'

const router = Router()

router.use(requireAuth)
router.get('/', establishmentsController.list)
router.get('/:id', establishmentsController.getById)
router.post('/', establishmentsController.create)
router.patch('/:id', establishmentsController.update)
router.delete('/:id', establishmentsController.remove)

export default router
