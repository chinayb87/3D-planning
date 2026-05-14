import { Router } from 'express'
import { authMiddleware } from '../middlewares/auth'

const router = Router()

router.use(authMiddleware)

// 出货数据路由 - 将在模块4中完善
router.get('/', async (_req, res) => {
  res.json({ success: true, data: { items: [], pagination: { page: 1, pageSize: 10, total: 0, totalPages: 0 } }, timestamp: new Date().toISOString() })
})
router.post('/', async (_req, res) => {
  res.json({ success: true, data: { message: '出货数据导入功能开发中' }, timestamp: new Date().toISOString() })
})

export const shipmentRoutes = router
