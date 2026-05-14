import { Router } from 'express'
import { authMiddleware } from '../middlewares/auth'
import { getAuditLogs, getAuditLogMeta } from '../controllers/audit-log.controller'

const router = Router()

router.use(authMiddleware)

router.get('/', getAuditLogs)
router.get('/meta', getAuditLogMeta)

export const auditLogRoutes = router
