import { Router } from 'express'
import { authMiddleware } from '../middlewares/auth'
import { uploadSingle } from '../middlewares/upload'
import {
  getBOMItems,
  getBOMItem,
  createBOMItem,
  updateBOMItem,
  deleteBOMItem,
  suggestABCClass,
  exportBOM,
  importBOM
} from '../controllers/bom.controller'

const router = Router()

router.use(authMiddleware)

router.get('/', getBOMItems)
router.get('/export', exportBOM)
router.post('/import', uploadSingle, importBOM)
router.get('/:id', getBOMItem)
router.post('/', createBOMItem)
router.post('/suggest-abc', suggestABCClass)
router.put('/:id', updateBOMItem)
router.delete('/:id', deleteBOMItem)

export const bomRoutes = router
