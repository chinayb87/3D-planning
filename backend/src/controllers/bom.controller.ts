import { Response } from 'express'
import { AuthRequest } from '../middlewares/auth'
import prisma from '../db/prisma'
import xlsx from 'xlsx'
import { calculateAfterLaunch } from '../services/calculation.service'

export const getBOMItems = async (req: AuthRequest, res: Response) => {
  try {
    const { page = '1', pageSize = '10', productCode, abcClass } = req.query

    const pageNum = parseInt(page as string)
    const pageSizeNum = parseInt(pageSize as string)
    const skip = (pageNum - 1) * pageSizeNum

    const where: any = {}
    if (abcClass) where.abcClass = abcClass
    if (productCode) {
      where.product = { productCode: productCode as string }
    }

    const [bomItems, total] = await Promise.all([
      prisma.bOMItem.findMany({
        where,
        skip,
        take: pageSizeNum,
        orderBy: { createdAt: 'desc' },
        include: { product: { select: { productCode: true, productName: true } } }
      }),
      prisma.bOMItem.count({ where })
    ])

    res.json({
      success: true,
      data: {
        items: bomItems.map(item => ({
          ...item,
          productCode: item.product.productCode,
          productName: item.product.productName
        })),
        pagination: {
          page: pageNum,
          pageSize: pageSizeNum,
          total,
          totalPages: Math.ceil(total / pageSizeNum)
        }
      },
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Get BOM items error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '获取BOM列表失败' },
      timestamp: new Date().toISOString()
    })
  }
}

export const getBOMItem = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    const bomItem = await prisma.bOMItem.findUnique({
      where: { id },
      include: { product: { select: { productCode: true, productName: true } } }
    })

    if (!bomItem) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'BOM项不存在' },
        timestamp: new Date().toISOString()
      })
    }

    res.json({
      success: true,
      data: bomItem,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Get BOM item error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '获取BOM详情失败' },
      timestamp: new Date().toISOString()
    })
  }
}

export const createBOMItem = async (req: AuthRequest, res: Response) => {
  try {
    const {
      productId, materialCode, materialName, specification,
      usagePerUnit, leadTimeDays, moq, unitPrice,
      initialFailureRate, abcClass, substituteCode, remarks
    } = req.body

    if (!productId || !materialCode || !materialName || !usagePerUnit ||
        !leadTimeDays || !moq || !unitPrice || initialFailureRate === undefined) {
      return res.status(400).json({
        success: false,
        error: { code: 'MISSING_FIELDS', message: '必填字段不能为空' },
        timestamp: new Date().toISOString()
      })
    }

    // 同一产品内物料编码唯一性校验
    const existing = await prisma.bOMItem.findFirst({
      where: { productId, materialCode }
    })
    if (existing) {
      return res.status(400).json({
        success: false,
        error: { code: 'DUPLICATE_CODE', message: '该产品下已存在此物料编码' },
        timestamp: new Date().toISOString()
      })
    }

    const bomItem = await prisma.bOMItem.create({
      data: {
        productId,
        materialCode,
        materialName,
        specification,
        usagePerUnit,
        leadTimeDays,
        moq,
        unitPrice,
        initialFailureRate,
        abcClass: abcClass || 'B',
        substituteCode,
        remarks
      }
    })

    res.json({
      success: true,
      data: bomItem,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Create BOM item error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '创建BOM项失败' },
      timestamp: new Date().toISOString()
    })
  }
}

export const updateBOMItem = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    const oldItem = await prisma.bOMItem.findUnique({ where: { id } })
    if (!oldItem) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'BOM项不存在' },
        timestamp: new Date().toISOString()
      })
    }

    const {
      materialName, specification, usagePerUnit, leadTimeDays,
      moq, unitPrice, initialFailureRate, abcClass,
      substituteCode, remarks
    } = req.body

    const data: any = { updatedAt: new Date() }
    if (materialName !== undefined) data.materialName = materialName
    if (specification !== undefined) data.specification = specification
    if (usagePerUnit !== undefined) data.usagePerUnit = usagePerUnit
    if (leadTimeDays !== undefined) data.leadTimeDays = leadTimeDays
    if (moq !== undefined) data.moq = moq
    if (unitPrice !== undefined) data.unitPrice = unitPrice
    if (initialFailureRate !== undefined) data.initialFailureRate = initialFailureRate
    if (substituteCode !== undefined) data.substituteCode = substituteCode
    if (remarks !== undefined) data.remarks = remarks

    // ABC分类变更时记录并自动触发重算
    if (abcClass !== undefined && abcClass !== oldItem.abcClass) {
      data.abcClass = abcClass

      // 记录ABC分类变更审计日志（保留前后分类和计算结果，支持回溯）
      await prisma.auditLog.create({
        data: {
          action: 'UPDATE',
          entity: 'BOMItem',
          entityId: id,
          oldValues: JSON.stringify({ abcClass: oldItem.abcClass }),
          newValues: JSON.stringify({ abcClass }),
          details: `物料${oldItem.materialCode} ABC分类从 ${oldItem.abcClass} 变更为 ${abcClass}`
        }
      })

      // ABC分类变更后自动重新计算该产品滚动补货（安全库存/补货建议）
      try {
        await calculateAfterLaunch(oldItem.productId)
      } catch (e) {
        console.warn(`ABC变更触发重算失败:`, (e as Error).message)
      }
    }

    const bomItem = await prisma.bOMItem.update({ where: { id }, data })

    res.json({
      success: true,
      data: bomItem,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Update BOM item error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '更新BOM项失败' },
      timestamp: new Date().toISOString()
    })
  }
}

export const deleteBOMItem = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    await prisma.bOMItem.delete({ where: { id } })

    res.json({
      success: true,
      data: { message: 'BOM项已删除' },
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Delete BOM item error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '删除BOM项失败' },
      timestamp: new Date().toISOString()
    })
  }
}

// 根据系统配置中心的阈值自动建议ABC分类
export const suggestABCClass = async (req: AuthRequest, res: Response) => {
  try {
    const { productId } = req.body

    // 读取ABC分类阈值
    const aThreshold = await prisma.systemConfig.findUnique({ where: { configKey: 'abc_a_price_threshold' } })
    const cThreshold = await prisma.systemConfig.findUnique({ where: { configKey: 'abc_c_price_threshold' } })
    const aPrice = parseFloat(aThreshold?.configValue || '100')
    const cPrice = parseFloat(cThreshold?.configValue || '20')

    const bomItems = await prisma.bOMItem.findMany({
      where: productId ? { productId } : {}
    })

    const results = await Promise.all(bomItems.map(async (item) => {
      let suggestedClass = 'B'
      if (item.unitPrice >= aPrice) suggestedClass = 'A'
      else if (item.unitPrice <= cPrice) suggestedClass = 'C'

      // 仅建议，不自动覆盖
      return { id: item.id, materialCode: item.materialCode, unitPrice: item.unitPrice, suggestedClass, currentClass: item.abcClass }
    }))

    res.json({
      success: true,
      data: { results, aPrice, cPrice },
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Suggest ABC class error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '建议ABC分类失败' },
      timestamp: new Date().toISOString()
    })
  }
}

// 导出单款产品BOM为Excel
export const exportBOM = async (req: AuthRequest, res: Response) => {
  try {
    const productCode = req.query.productCode as string

    const where: any = {}
    if (productCode) where.product = { productCode }

    const bomItems = await prisma.bOMItem.findMany({
      where,
      include: { product: { select: { productCode: true, productName: true } } },
      orderBy: { createdAt: 'desc' }
    })

    const rows = bomItems.map(item => ({
      '产品代码': item.product.productCode,
      '产品名称': item.product.productName,
      '物料编码': item.materialCode,
      '物料名称': item.materialName,
      '规格型号': item.specification || '',
      '单台用量': item.usagePerUnit,
      '采购周期(天)': item.leadTimeDays,
      'MOQ': item.moq,
      '单价(元)': item.unitPrice,
      '预估故障率': item.initialFailureRate,
      'ABC分类': item.abcClass,
      '替代物料编码': item.substituteCode || '',
      '备注': item.remarks || ''
    }))

    const wb = xlsx.utils.book_new()
    const ws = xlsx.utils.json_to_sheet(rows)
    xlsx.utils.book_append_sheet(wb, ws, 'BOM清单')

    const date = new Date().toISOString().split('T')[0].replace(/-/g, '')
    const code = productCode || 'ALL'
    const filename = `${code}_BOM清单_${date}.xlsx`

    const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' })
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`)
    res.send(buffer)
  } catch (error) {
    console.error('Export BOM error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '导出BOM失败' },
      timestamp: new Date().toISOString()
    })
  }
}

// 导入单款产品BOM（Excel上传）
export const importBOM = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: { code: 'MISSING_FILE', message: '未上传文件' }, timestamp: new Date().toISOString() })
    }

    const overwrite = req.query.overwrite === 'true'
    const workbook = xlsx.read(req.file.buffer, { type: 'buffer' })
    const sheet = workbook.Sheets[workbook.SheetNames[0]]
    const rows = xlsx.utils.sheet_to_json(sheet) as any[]

    let success = 0
    let failed = 0
    const errors: { row: number; error: string }[] = []
    const affectedProductIds = new Set<string>()

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      try {
        const { productCode, materialCode, materialName, specification, usagePerUnit, leadTimeDays, moq, unitPrice, initialFailureRate, abcClass, substituteCode, remarks } = row

        if (!productCode || !materialCode || !materialName) {
          failed++
          errors.push({ row: i + 2, error: '产品代码/物料编码/物料名称不能为空' })
          continue
        }

        const product = await prisma.product.findUnique({ where: { productCode: String(productCode) } })
        if (!product) {
          failed++
          errors.push({ row: i + 2, error: `产品 ${productCode} 不存在` })
          continue
        }

        // 检查重复
        const existing = await prisma.bOMItem.findFirst({
          where: { productId: product.id, materialCode: String(materialCode) }
        })

        if (existing) {
          if (overwrite) {
            await prisma.bOMItem.update({
              where: { id: existing.id },
              data: {
                materialName: String(materialName),
                specification: specification ? String(specification) : null,
                usagePerUnit: parseFloat(usagePerUnit) || 1,
                leadTimeDays: parseInt(leadTimeDays) || 30,
                moq: parseInt(moq) || 50,
                unitPrice: parseFloat(unitPrice) || 0,
                initialFailureRate: parseFloat(initialFailureRate) || 0,
                abcClass: ['A', 'B', 'C'].includes(String(abcClass)) ? String(abcClass) as any : 'B',
                substituteCode: substituteCode ? String(substituteCode) : null,
                remarks: remarks ? String(remarks) : null
              }
            })
            success++
          } else {
            failed++
            errors.push({ row: i + 2, error: `产品${productCode}下物料${materialCode}已存在` })
            continue
          }
        } else {
          await prisma.bOMItem.create({
            data: {
              productId: product.id,
              materialCode: String(materialCode),
              materialName: String(materialName),
              specification: specification ? String(specification) : null,
              usagePerUnit: parseFloat(usagePerUnit) || 1,
              leadTimeDays: parseInt(leadTimeDays) || 30,
              moq: parseInt(moq) || 50,
              unitPrice: parseFloat(unitPrice) || 0,
              initialFailureRate: parseFloat(initialFailureRate) || 0,
              abcClass: ['A', 'B', 'C'].includes(String(abcClass)) ? String(abcClass) as any : 'B',
              substituteCode: substituteCode ? String(substituteCode) : null,
              remarks: remarks ? String(remarks) : null
            }
          })
          success++
        }
        affectedProductIds.add(product.id)
      } catch (error) {
        failed++
        errors.push({ row: i + 2, error: (error as Error).message })
      }
    }

    // BOM导入后自动触发重算
    for (const pid of affectedProductIds) {
      try { await calculateAfterLaunch(pid) } catch {}
    }

    // 审计日志
    await prisma.auditLog.create({
      data: {
        action: 'IMPORT',
        entity: 'BOMItem',
        details: `BOM导入：成功${success}条，失败${failed}条`
      }
    })

    res.json({
      success: true,
      data: { message: `成功导入 ${success} 条BOM记录，失败 ${failed} 条`, result: { success, failed, errors } },
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Import BOM error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '导入BOM失败' },
      timestamp: new Date().toISOString()
    })
  }
}
