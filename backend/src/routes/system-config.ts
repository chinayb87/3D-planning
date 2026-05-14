import { Router } from 'express'
import { authMiddleware } from '../middlewares/auth'
import {
  getAllConfigs,
  getConfig,
  updateConfig,
  batchUpdateConfigs
} from '../controllers/system-config.controller'

const router = Router()

router.use(authMiddleware)

router.get('/', getAllConfigs)
router.get('/:key', getConfig)
router.put('/:key', updateConfig)
router.put('/batch', batchUpdateConfigs)

export const systemConfigRoutes = router
