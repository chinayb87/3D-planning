import { Response } from 'express'
import { AuthRequest } from '../middlewares/auth'
import xlsx from 'xlsx'
import prisma from '../db/prisma'
import {
  getCumulativeShipment,
  getActualFailureRate,
  getMaterialFailureRate
} from '../services/calculation.service'

// 导出库存预警Excel
export const exportWarningReport = async (req: AuthRequest, res: Response) => {
  try {
    const productCode = req.query.productCode as string | undefined
    const warnings = await prisma.demandPlan.findMany({
      where: { planType: 'AFTER_LAUNCH', isBelowWarningLine: true },
      orderBy: { planDate: 'desc' },
      include: { product: { select: { productCode: true, productName: true } } }
    })

    const rows = []
    let firstProductCode = 'ALL'
    for (const w of warnings) {
      if (!firstProductCode || firstProductCode === 'ALL') firstProductCode = w.product.productCode
      const bomItem = await prisma.bOMItem.findFirst({
        where: { productId: w.productId, materialCode: w.materialCode }
      })
      rows.push({
        '产品编码': w.product.productCode,
        '产品名称': w.product.productName,
        '物料编码': w.materialCode,
        'ABC分类': bomItem?.abcClass || 'B',
        '当前库存': w.currentAvailableStock?.toFixed(0) || '0',
        '预警线': w.warningLine?.toFixed(1) || '0',
        '最低线': w.minimumLine?.toFixed(1) || '0',
        '建议补货量': w.finalReorderQuantity?.toFixed(0) || '0',
        '状态': w.isBelowMinimumLine ? '紧急缺货' : '低于预警',
        '计算日期': w.planDate?.toISOString().split('T')[0] || ''
      })
    }

    sendXlsx(res, rows, '库存预警', productCode || firstProductCode)
  } catch (error) {
    console.error('Export warning error:', error)
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: '导出失败' }, timestamp: new Date().toISOString() })
  }
}

// 导出呆滞物料Excel
export const exportStagnantReport = async (req: AuthRequest, res: Response) => {
  try {
    const stagnantDays = parseInt(req.query.days as string) || 180
    const productCode = req.query.productCode as string | undefined
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - stagnantDays)

    const bomItems = await prisma.bOMItem.findMany({
      include: { product: { select: { productCode: true, productName: true } } }
    })

    const rows: any[] = []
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

        const stock = latestCheck?.availableQuantity || 0
        rows.push({
          '产品编码': bom.product.productCode,
          '产品名称': bom.product.productName,
          '物料编码': bom.materialCode,
          '物料名称': bom.materialName,
          'ABC分类': bom.abcClass,
          '在库数量': stock,
          '单价': bom.unitPrice,
          '呆滞金额': (stock * bom.unitPrice).toFixed(0),
          '最后消耗日期': lastConsumption?.consumptionDate?.toISOString().split('T')[0] || '无消耗记录',
          '无消耗天数': lastConsumption
            ? Math.floor((Date.now() - lastConsumption.consumptionDate.getTime()) / (1000 * 60 * 60 * 24))
            : stagnantDays
        })
      }
    }

    sendXlsx(res, rows, '呆滞物料', productCode || 'ALL')
  } catch (error) {
    console.error('Export stagnant error:', error)
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: '导出失败' }, timestamp: new Date().toISOString() })
  }
}

// 导出故障率Excel
export const exportFailureRateReport = async (req: AuthRequest, res: Response) => {
  try {
    const { productCode } = req.query
    const where: any = { isArchived: false }
    if (productCode) where.productCode = productCode as string

    const products = await prisma.product.findMany({ where })

    const rows: any[] = []
    for (const product of products) {
      const { rate } = await getActualFailureRate(product.id)
      const cumulativeShipment = await getCumulativeShipment(product.id)

      const bomItems = await prisma.bOMItem.findMany({ where: { productId: product.id } })
      for (const bom of bomItems) {
        const mr = await getMaterialFailureRate(product.id, bom.materialCode)
        rows.push({
          '产品编码': product.productCode,
          '产品名称': product.productName,
          '累计出货量': cumulativeShipment,
          '整机故障率': `${(rate * 100).toFixed(2)}%`,
          '物料编码': bom.materialCode,
          '物料名称': bom.materialName,
          'ABC分类': bom.abcClass,
          '初始故障率': `${(bom.initialFailureRate * 100).toFixed(2)}%`,
          '实际故障率': mr.hasData ? `${(mr.rate * 100).toFixed(2)}%` : '数据不足'
        })
      }
    }

    sendXlsx(res, rows, '故障率', (productCode as string) || 'ALL')
  } catch (error) {
    console.error('Export failure rate error:', error)
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: '导出失败' }, timestamp: new Date().toISOString() })
  }
}

// 导出综合报表Excel
export const exportComprehensiveReport = async (req: AuthRequest, res: Response) => {
  try {
    const { productCode, abcClass } = req.query
    const where: any = { isArchived: false }
    if (productCode) where.productCode = productCode as string

    const products = await prisma.product.findMany({ where, include: { bomItems: true } })

    const rows: any[] = []
    for (const product of products) {
      for (const bom of product.bomItems) {
        if (abcClass && bom.abcClass !== abcClass) continue

        const cumulativeShipment = await getCumulativeShipment(product.id)
        const { rate: failureRate } = await getMaterialFailureRate(product.id, bom.materialCode)

        const latestCheck = await prisma.inventoryCheck.findFirst({
          where: { productId: product.id, materialCode: bom.materialCode },
          orderBy: { checkDate: 'desc' }
        })

        rows.push({
          '产品编码': product.productCode,
          '产品名称': product.productName,
          '产品状态': product.status,
          '物料编码': bom.materialCode,
          '物料名称': bom.materialName,
          'ABC分类': bom.abcClass,
          '单价': bom.unitPrice,
          '初始故障率': `${(bom.initialFailureRate * 100).toFixed(2)}%`,
          '实际故障率': failureRate ? `${(failureRate * 100).toFixed(2)}%` : '数据不足',
          '累计出货量': cumulativeShipment,
          '在库库存': latestCheck?.availableQuantity || 0,
          '在途库存': latestCheck?.inTransitQuantity || 0,
          'MOQ': bom.moq,
          '采购周期(天)': bom.leadTimeDays
        })
      }
    }

    sendXlsx(res, rows, '综合报表', (productCode as string) || 'ALL')
  } catch (error) {
    console.error('Export comprehensive error:', error)
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: '导出失败' }, timestamp: new Date().toISOString() })
  }
}

// Excel导出命名规范：产品代码_报表类型_YYYYMMDD.xlsx
function sendXlsx(res: Response, rows: any[], sheetName: string, productCode: string = 'ALL') {
  const wb = xlsx.utils.book_new()
  const ws = xlsx.utils.json_to_sheet(rows)
  xlsx.utils.book_append_sheet(wb, ws, sheetName)

  const date = new Date().toISOString().split('T')[0].replace(/-/g, '')
  const filename = `${productCode}_${sheetName}_${date}.xlsx`

  const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' })
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`)
  res.send(buffer)
}
