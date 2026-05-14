import { Response } from 'express'
import { AuthRequest } from '../middlewares/auth'
import prisma from '../db/prisma'
import {
  calculateBeforeLaunch,
  calculateAfterLaunch,
  calculateLTB,
  getCumulativeShipment,
  getRemainingWarrantyQuantity,
  getActualFailureRate
} from '../services/calculation.service'

// 5.0 基础数据查询
export const getBaseData = async (req: AuthRequest, res: Response) => {
  try {
    const productId = req.query.productId as string
    if (!productId) {
      return res.status(400).json({
        success: false,
        error: { code: 'MISSING_FIELD', message: '缺少productId参数' },
        timestamp: new Date().toISOString()
      })
    }

    const [cumulativeShipment, remainingWarranty, failureRate] = await Promise.all([
      getCumulativeShipment(productId),
      getRemainingWarrantyQuantity(productId),
      getActualFailureRate(productId)
    ])

    res.json({
      success: true,
      data: {
        cumulativeShipment,
        remainingWarrantyQuantity: remainingWarranty,
        actualFailureRate: failureRate.rate,
        hasActualData: failureRate.hasData
      },
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Get base data error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '获取基础数据失败' },
      timestamp: new Date().toISOString()
    })
  }
}

// 5.1 上市前首批备货测算
export const beforeLaunchForecast = async (req: AuthRequest, res: Response) => {
  try {
    const { productId } = req.body
    if (!productId) {
      return res.status(400).json({
        success: false,
        error: { code: 'MISSING_FIELD', message: '缺少productId' },
        timestamp: new Date().toISOString()
      })
    }

    const results = await calculateBeforeLaunch(productId)

    const enrichedResults = []
    for (const r of results) {
      const plan = await prisma.demandPlan.create({
        data: {
          productId,
          materialCode: r.materialCode,
          planType: 'BEFORE_LAUNCH',
          baseDemand: r.baseDemand,
          safetyStock: r.safetyStock,
          originalSuggestedQuantity: r.originalSuggested,
          finalSuggestedQuantity: r.finalSuggested,
          calculationRule: '5.1上市前首批备货',
          createdBy: req.user?.userId || 'admin'
        }
      })
      enrichedResults.push({ ...r, planId: plan.id })
    }

    res.json({
      success: true,
      data: enrichedResults,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Before launch forecast error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: (error as Error).message || '计算失败' },
      timestamp: new Date().toISOString()
    })
  }
}

// 5.2 上市后滚动补货建议
export const afterLaunchForecast = async (req: AuthRequest, res: Response) => {
  try {
    const { productId } = req.body
    if (!productId) {
      return res.status(400).json({
        success: false,
        error: { code: 'MISSING_FIELD', message: '缺少productId' },
        timestamp: new Date().toISOString()
      })
    }

    const results = await calculateAfterLaunch(productId)

    const enrichedResults = []
    for (const r of results) {
      const plan = await prisma.demandPlan.create({
        data: {
          productId,
          materialCode: r.materialCode,
          planType: 'AFTER_LAUNCH',
          currentAvailableStock: r.currentAvailableStock,
          inTransitStock: r.inTransitStock,
          safetyStockLevel: r.safetyStockLevel,
          warningLine: r.warningLine,
          minimumLine: r.minimumLine,
          estimatedDailyConsumption: r.estimatedDailyConsumption,
          estimatedMonthlyConsumption: r.estimatedMonthlyConsumption,
          isBelowWarningLine: r.isBelowWarningLine,
          isBelowMinimumLine: r.isBelowMinimumLine,
          originalReorderQuantity: r.originalReorderQuantity,
          finalReorderQuantity: r.finalReorderQuantity,
          calculationRule: '5.2上市后滚动补货',
          createdBy: req.user?.userId || 'admin'
        }
      })
      enrichedResults.push({ ...r, planId: plan.id })
    }

    res.json({
      success: true,
      data: enrichedResults,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('After launch forecast error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: (error as Error).message || '计算失败' },
      timestamp: new Date().toISOString()
    })
  }
}

// 5.3 LTB最终备货测算
export const ltbForecast = async (req: AuthRequest, res: Response) => {
  try {
    const { productId, ltbEndDate, plannedUnshippedQuantity } = req.body
    if (!productId || !ltbEndDate) {
      return res.status(400).json({
        success: false,
        error: { code: 'MISSING_FIELD', message: '缺少productId或ltbEndDate' },
        timestamp: new Date().toISOString()
      })
    }

    const results = await calculateLTB(productId, new Date(ltbEndDate), plannedUnshippedQuantity || 0)

    const enrichedResults = []
    for (const r of results) {
      const plan = await prisma.demandPlan.create({
        data: {
          productId,
          materialCode: r.materialCode,
          planType: 'LTB',
          ltbBaseShipment: r.ltbBaseShipment,
          remainingWarrantyQuantity: r.remainingWarrantyQuantity,
          remainingWarrantyYears: r.remainingWarrantyYears,
          actualFailureRate: r.actualFailureRate,
          estimatedTotalConsumption: r.estimatedTotalConsumption,
          currentAvailableStock: r.currentAvailableStock,
          inTransitStock: r.inTransitStock,
          shortageRiskCost: r.shortageRiskCost,
          holdingCost: r.holdingCost,
          optimalQuantity: r.optimalQuantity,
          finalSuggestedQuantity: r.finalSuggestedQuantity,
          calculationRule: '5.3 LTB最终备货',
          createdBy: req.user?.userId || 'admin'
        }
      })
      enrichedResults.push({ ...r, planId: plan.id })
    }

    res.json({
      success: true,
      data: enrichedResults,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('LTB forecast error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: (error as Error).message || '计算失败' },
      timestamp: new Date().toISOString()
    })
  }
}

// 人工调整备货建议量（模块8隐性规则）
export const manualAdjustDemandPlan = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    const { adjustedQuantity, reason } = req.body

    if (adjustedQuantity === undefined || !reason) {
      return res.status(400).json({
        success: false,
        error: { code: 'MISSING_FIELD', message: '调整数量和原因不能为空' },
        timestamp: new Date().toISOString()
      })
    }

    const plan = await prisma.demandPlan.findUnique({ where: { id } })
    if (!plan) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: '计划记录不存在' },
        timestamp: new Date().toISOString()
      })
    }

    // 保存原始值并更新
    const updateData: any = {
      isManuallyAdjusted: true,
      manualAdjustmentReason: reason,
      updatedAt: new Date()
    }

    if (plan.planType === 'BEFORE_LAUNCH') {
      updateData.finalSuggestedQuantity = adjustedQuantity
    } else if (plan.planType === 'AFTER_LAUNCH') {
      updateData.finalReorderQuantity = adjustedQuantity
    } else if (plan.planType === 'LTB') {
      updateData.finalSuggestedQuantity = adjustedQuantity
    }

    // 记录审计日志
    await prisma.auditLog.create({
      data: {
        action: 'ADJUST',
        entity: 'DemandPlan',
        entityId: id,
        oldValues: JSON.stringify({
          finalSuggestedQuantity: plan.finalSuggestedQuantity,
          finalReorderQuantity: plan.finalReorderQuantity
        }),
        newValues: JSON.stringify({ adjustedQuantity, reason }),
        details: `人工调整备货建议: ${reason}`
      }
    })

    const updated = await prisma.demandPlan.update({ where: { id }, data: updateData })

    res.json({
      success: true,
      data: updated,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Manual adjust error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '人工调整失败' },
      timestamp: new Date().toISOString()
    })
  }
}

// 标记/取消标记异常消耗数据（模块8隐性规则）
export const toggleAbnormalConsumption = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    const { isAbnormal } = req.body

    const consumption = await prisma.consumption.findUnique({ where: { id } })
    if (!consumption) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: '消耗记录不存在' },
        timestamp: new Date().toISOString()
      })
    }

    const updated = await prisma.consumption.update({
      where: { id },
      data: { isAbnormal: isAbnormal === true }
    })

    // 审计日志
    await prisma.auditLog.create({
      data: {
        action: isAbnormal ? 'MARK_ABNORMAL' : 'UNMARK_ABNORMAL',
        entity: 'Consumption',
        entityId: id,
        newValues: JSON.stringify({ isAbnormal }),
        details: `${isAbnormal ? '标记' : '取消标记'}异常消耗数据`
      }
    })

    res.json({
      success: true,
      data: updated,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Toggle abnormal error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '操作失败' },
      timestamp: new Date().toISOString()
    })
  }
}

// 查询历史计算结果
export const getDemandPlanHistory = async (req: AuthRequest, res: Response) => {
  try {
    const { productId, planType } = req.query
    const where: any = {}
    if (productId) where.productId = productId as string
    if (planType) where.planType = planType as string

    const plans = await prisma.demandPlan.findMany({
      where,
      orderBy: { planDate: 'desc' },
      take: 100
    })

    res.json({
      success: true,
      data: plans,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Get demand plan history error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '获取计算历史失败' },
      timestamp: new Date().toISOString()
    })
  }
}
