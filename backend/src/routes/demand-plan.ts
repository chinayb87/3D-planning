import { Router } from 'express'
import { authMiddleware } from '../middlewares/auth'
import {
  getBaseData,
  beforeLaunchForecast,
  afterLaunchForecast,
  ltbForecast,
  manualAdjustDemandPlan,
  toggleAbnormalConsumption,
  getDemandPlanHistory
} from '../controllers/demand-plan.controller'

const router = Router()

router.use(authMiddleware)

// 5.0 基础数据
router.get('/base-data', getBaseData)

// 5.1 上市前首批备货
router.post('/before-launch', beforeLaunchForecast)

// 5.2 上市后滚动补货
router.post('/after-launch', afterLaunchForecast)

// 5.3 LTB最终备货
router.post('/ltb', ltbForecast)

// 模块8：人工调整备货建议
router.put('/:id/adjust', manualAdjustDemandPlan)

// 模块8：异常数据标记
router.put('/consumption/:id/abnormal', toggleAbnormalConsumption)

// 历史记录
router.get('/history', getDemandPlanHistory)

export const demandPlanRoutes = router
