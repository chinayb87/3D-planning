import { Router } from 'express'
import { authMiddleware } from '../middlewares/auth'
import {
  createBackup,
  getAllBackups,
  restoreBackup,
  deleteBackup
} from '../controllers/backup.controller'

const router = Router()

router.use(authMiddleware)

// 备份管理
router.post('/', createBackup)
router.get('/', getAllBackups)
router.post('/:id/restore', restoreBackup)
router.delete('/:id', deleteBackup)

export const backupRoutes = router
