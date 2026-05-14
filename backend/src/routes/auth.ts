import { Router } from 'express'

const router = Router()

// 一期本地运行无需登录，提供默认管理员token
router.post('/login', (_req, res) => {
  res.json({
    success: true,
    data: {
      user: {
        id: '1',
        username: 'admin',
        email: 'admin@example.com',
        role: 'ADMIN'
      },
      token: 'local-admin-token'
    },
    timestamp: new Date().toISOString()
  })
})

export const authRoutes = router
