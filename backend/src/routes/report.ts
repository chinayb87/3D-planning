import { Router } from 'express'
import { authMiddleware } from '../middlewares/auth'
import {
  getDashboard,
  getComprehensiveReport,
  getFailureRateReport,
  getWarningReport,
  getStagnantReport,
  getConsumptionTrend
} from '../controllers/report.controller'
import {
  exportWarningReport,
  exportStagnantReport,
  exportFailureRateReport,
  exportComprehensiveReport
} from '../controllers/report-export.controller'

const router = Router()

router.use(authMiddleware)

router.get('/dashboard', getDashboard)
router.get('/comprehensive', getComprehensiveReport)
router.get('/failure-rate', getFailureRateReport)
router.get('/warning', getWarningReport)
router.get('/stagnant', getStagnantReport)
router.get('/consumption-trend', getConsumptionTrend)
router.get('/export/warning', exportWarningReport)
router.get('/export/stagnant', exportStagnantReport)
router.get('/export/failure-rate', exportFailureRateReport)
router.get('/export/comprehensive', exportComprehensiveReport)

export const reportRoutes = router
