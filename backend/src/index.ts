import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import prisma from './db/prisma'
import { authRoutes } from './routes/auth'
import { demandPlanRoutes } from './routes/demand-plan'
import { shipmentRoutes } from './routes/shipment'
import { productRoutes } from './routes/product'
import { bomRoutes } from './routes/bom'
import { systemConfigRoutes } from './routes/system-config'
import { dataImportRoutes } from './routes/data-import'
import { reportRoutes } from './routes/report'
import { userRoutes } from './routes/user'
import { backupRoutes } from './routes/backup'
import { auditLogRoutes } from './routes/audit-log'
import { initDefaultConfigs } from './controllers/system-config.controller'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 5000

app.use(cors())
app.use(express.json())

app.use('/api/v1/auth', authRoutes)
app.use('/api/v1/demand-plan', demandPlanRoutes)
app.use('/api/v1/shipments', shipmentRoutes)
app.use('/api/v1/products', productRoutes)
app.use('/api/v1/bom', bomRoutes)
app.use('/api/v1/system-config', systemConfigRoutes)
app.use('/api/v1/data-import', dataImportRoutes)
app.use('/api/v1/reports', reportRoutes)
app.use('/api/v1/users', userRoutes)
app.use('/api/v1/backup', backupRoutes)
app.use('/api/v1/audit-logs', auditLogRoutes)

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', message: '3D售后备件需求计划系统后端服务运行中' })
})

app.listen(PORT, async () => {
  console.log(`Server is running on http://localhost:${PORT}`)

  try {
    // 首次启动自动同步数据库Schema（仅限首次，跳过已同步的库）
    if (process.env.AUTO_MIGRATE === 'true') {
      console.log('Auto-migrate enabled, syncing database schema...')
      const { execSync } = await import('child_process')
      try {
        execSync('npx prisma db push --accept-data-loss 2>&1', { timeout: 30000 })
        console.log('Database schema synced')
      } catch {
        console.warn('Schema sync skipped (may already be up to date)')
      }
    }

    await prisma.$connect()
    console.log('Database connected successfully')

    // 初始化系统默认配置
    await initDefaultConfigs()
    console.log('System configs initialized')
  } catch (error) {
    console.error('Database connection failed:', error)
    process.exit(1)
  }
})
