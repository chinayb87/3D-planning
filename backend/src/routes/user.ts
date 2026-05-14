import { Router } from 'express'

// 一期跳过用户管理
const router = Router()

router.get('/', (_req, res) => {
  res.json({ success: true, data: { items: [{ id: '1', username: 'admin', role: 'ADMIN', isActive: true }] }, timestamp: new Date().toISOString() })
})

export const userRoutes = router
