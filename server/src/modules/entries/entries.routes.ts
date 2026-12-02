import { Router } from 'express'
import { entriesController } from './entries.controller'
import { requireAuth } from '../../middlewares/auth.middleware'

const router = Router()

router.use(requireAuth)
router.get('/', entriesController.list)
router.get('/:id', entriesController.getById)
router.post('/', entriesController.create)
router.patch('/:id', entriesController.update)
router.delete('/:id', entriesController.remove)

export default router
