import { Router } from 'express'
import { categoriesController } from './categories.controller'
import { requireAuth } from '../../middlewares/auth.middleware'

const router = Router()

router.use(requireAuth)
router.get('/', categoriesController.list)
router.post('/', categoriesController.create)
router.patch('/:id', categoriesController.update)
router.delete('/:id', categoriesController.remove)

export default router
