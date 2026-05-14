import { Response } from 'express'
import { AuthRequest } from '../middlewares/auth'
import prisma from '../db/prisma'
import {
  getCumulativeShipment,
  getRemainingWarrantyQuantity,
  getActualFailureRate,
  getMaterialFailureRate
} from '../services/calculation.service'

// 核心数据总览看板
export const getDashboard = async (_req: AuthRequest, res: Response) => {
  try {
    const totalProducts = await prisma.product.count({ where: { isArchived: false } })
    const totalMaterials = await prisma.bOMItem.count()
    const warningDemandPlans = await prisma.demandPlan.findMany({
      where: { isBelowWarningLine: true },
      select: { id: true }
    })
    const shortageDemandPlans = await prisma.demandPlan.findMany({
      where: { isBelowMinimumLine: true },
      select: { id: true }
    })

    // 计算在库总金额（最新盘点 × 单价）
    const latestChecks = await prisma.inventoryCheck.findMany({
      distinct: ['productId', 'materialCode'],
      orderBy: { checkDate: 'desc' }
    })

    let totalInventoryValue = 0
    for (const check of latestChecks) {
      const bomItem = await prisma.bOMItem.findFirst({
        where: { productId: check.productId, materialCode: check.materialCode }
      })
      if (bomItem) {
        totalInventoryValue += check.availableQuantity * bomItem.unitPrice
      }
    }

    res.json({
      success: true,
      data: {
        totalProducts,
        totalMaterials,
        warningCount: warningDemandPlans.length,
        shortageCount: shortageDemandPlans.length,
        totalInventoryValue,
        estimatedConsumptionValue: 0
      },
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Get dashboard error:', error)
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: '获取看板数据失败' }, timestamp: new Date().toISOString() })
  }
}

// 综合报表
export const getComprehensiveReport = async (req: AuthRequest, res: Response) => {
  try {
    const { productCode, abcClass } = req.query
    const where: any = { isArchived: false }
    if (productCode) where.productCode = productCode as string

    const products = await prisma.product.findMany({
      where,
      include: { bomItems: true }
    })

    const reportData = []
    for (const product of products) {
      for (const bom of product.bomItems) {
        if (abcClass && bom.abcClass !== abcClass) continue

        const cumulativeShipment = await getCumulativeShipment(product.id)
        const { rate: failureRate } = await getMaterialFailureRate(product.id, bom.materialCode)

        // 当前库存
        const latestCheck = await prisma.inventoryCheck.findFirst({
          where: { productId: product.id, materialCode: bom.materialCode },
          orderBy: { checkDate: 'desc' }
        })

        reportData.push({
          productCode: product.productCode,
          productName: product.productName,
          productStatus: product.status,
          materialCode: bom.materialCode,
          materialName: bom.materialName,
          abcClass: bom.abcClass,
          unitPrice: bom.unitPrice,
          initialFailureRate: bom.initialFailureRate,
          actualFailureRate: failureRate,
          cumulativeShipment,
          currentStock: latestCheck?.availableQuantity || 0,
          inTransitStock: latestCheck?.inTransitQuantity || 0,
          moq: bom.moq,
          leadTimeDays: bom.leadTimeDays
        })
      }
    }

    res.json({ success: true, data: reportData, timestamp: new Date().toISOString() })
  } catch (error) {
    console.error('Get comprehensive report error:', error)
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: '获取综合报表失败' }, timestamp: new Date().toISOString() })
  }
}

// 故障率看板数据
export const getFailureRateReport = async (req: AuthRequest, res: Response) => {
  try {
    const { productCode } = req.query
    const where: any = { isArchived: false }
    if (productCode) where.productCode = productCode as string

    const products = await prisma.product.findMany({ where })

    const results = []
    for (const product of products) {
      const { rate, hasData } = await getActualFailureRate(product.id)
      const cumulativeShipment = await getCumulativeShipment(product.id)

      // 各物料故障占比
      const bomItems = await prisma.bOMItem.findMany({ where: { productId: product.id } })
      const materialRates = []
      for (const bom of bomItems) {
        const mr = await getMaterialFailureRate(product.id, bom.materialCode)
        materialRates.push({
          materialCode: bom.materialCode,
          materialName: bom.materialName,
          abcClass: bom.abcClass,
          failureRate: mr.rate,
          hasData: mr.hasData
        })
      }

      results.push({
        productCode: product.productCode,
        productName: product.productName,
        cumulativeShipment,
        overallFailureRate: rate,
        hasData,
        materials: materialRates
      })
    }

    res.json({ success: true, data: results, timestamp: new Date().toISOString() })
  } catch (error) {
    console.error('Get failure rate report error:', error)
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: '获取故障率看板失败' }, timestamp: new Date().toISOString() })
  }
}

// 库存预警表
export const getWarningReport = async (_req: AuthRequest, res: Response) => {
  try {
    const warnings = await prisma.demandPlan.findMany({
      where: {
        planType: 'AFTER_LAUNCH',
        isBelowWarningLine: true
      },
      orderBy: { planDate: 'desc' },
      include: { product: { select: { productCode: true, productName: true } } }
    })

    const data = []
    for (const w of warnings) {
      const bomItem = await prisma.bOMItem.findFirst({
        where: { productId: w.productId, materialCode: w.materialCode }
      })
      data.push({
        productCode: w.product.productCode,
        productName: w.product.productName,
        materialCode: w.materialCode,
        abcClass: bomItem?.abcClass || 'B',
        currentStock: w.currentAvailableStock,
        warningLine: w.warningLine,
        minimumLine: w.minimumLine,
        isBelowMinimumLine: w.isBelowMinimumLine,
        suggestedReorder: w.finalReorderQuantity,
        planDate: w.planDate
      })
    }

    res.json({ success: true, data, timestamp: new Date().toISOString() })
  } catch (error) {
    console.error('Get warning report error:', error)
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: '获取库存预警失败' }, timestamp: new Date().toISOString() })
  }
}

// 呆滞物料预警
export const getStagnantReport = async (req: AuthRequest, res: Response) => {
  try {
    const stagnantDays = parseInt(req.query.days as string) || 180
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - stagnantDays)

    const bomItems = await prisma.bOMItem.findMany({
      include: { product: { select: { productCode: true, productName: true } } }
    })

    const stagnantItems = []
    for (const bom of bomItems) {
      const lastConsumption = await prisma.consumption.findFirst({
        where: { productId: bom.productId, materialCode: bom.materialCode },
        orderBy: { consumptionDate: 'desc' }
      })

      if (!lastConsumption || lastConsumption.consumptionDate < cutoffDate) {
        const latestCheck = await prisma.inventoryCheck.findFirst({
          where: { productId: bom.productId, materialCode: bom.materialCode },
          orderBy: { checkDate: 'desc' }
        })

        stagnantItems.push({
          productCode: bom.product.productCode,
          productName: bom.product.productName,
          materialCode: bom.materialCode,
          materialName: bom.materialName,
          abcClass: bom.abcClass,
          currentStock: latestCheck?.availableQuantity || 0,
          unitPrice: bom.unitPrice,
          stagnantValue: (latestCheck?.availableQuantity || 0) * bom.unitPrice,
          lastConsumptionDate: lastConsumption?.consumptionDate || null,
          daysSinceLastConsumption: lastConsumption
            ? Math.floor((Date.now() - lastConsumption.consumptionDate.getTime()) / (1000 * 60 * 60 * 24))
            : stagnantDays
        })
      }
    }

    res.json({ success: true, data: stagnantItems, timestamp: new Date().toISOString() })
  } catch (error) {
    console.error('Get stagnant report error:', error)
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: '获取呆滞物料预警失败' }, timestamp: new Date().toISOString() })
  }
}

// 消耗趋势图数据
export const getConsumptionTrend = async (req: AuthRequest, res: Response) => {
  try {
    const { productId, materialCode } = req.query

    const where: any = {}
    if (productId) where.productId = productId as string
    if (materialCode) where.materialCode = materialCode as string

    const consumptions = await prisma.consumption.findMany({
      where,
      orderBy: { consumptionDate: 'asc' }
    })

    // 按月聚合
    const monthlyData = new Map<string, { date: string; quantity: number }>()
    for (const c of consumptions) {
      const monthKey = c.consumptionDate.toISOString().substring(0, 7)
      const existing = monthlyData.get(monthKey)
      if (existing) {
        existing.quantity += c.consumptionQuantity
      } else {
        monthlyData.set(monthKey, { date: monthKey, quantity: c.consumptionQuantity })
      }
    }

    const chartData = Array.from(monthlyData.values()).sort((a, b) => a.date.localeCompare(b.date))

    res.json({ success: true, data: chartData, timestamp: new Date().toISOString() })
  } catch (error) {
    console.error('Get consumption trend error:', error)
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: '获取消耗趋势失败' }, timestamp: new Date().toISOString() })
  }
}
