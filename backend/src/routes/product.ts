import { Router } from 'express'
import { authMiddleware } from '../middlewares/auth'
import {
  getProducts,
  getProduct,
  createProduct,
  updateProduct,
  archiveProduct,
  deleteProduct,
  getStatusLabels
} from '../controllers/product.controller'

const router = Router()

router.use(authMiddleware)

router.get('/', getProducts)
router.get('/status-labels', getStatusLabels)
router.get('/:id', getProduct)
router.post('/', createProduct)
router.put('/:id', updateProduct)
router.put('/:id/archive', archiveProduct)
router.delete('/:id', deleteProduct)

export const productRoutes = router
