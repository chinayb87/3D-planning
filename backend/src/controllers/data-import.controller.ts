import { Response } from 'express'
import { AuthRequest } from '../middlewares/auth'
import prisma from '../db/prisma'
import xlsx from 'xlsx'
import { calculateAfterLaunch } from '../services/calculation.service'

interface ImportResult {
  success: number
  failed: number
  errors: { row: number; error: string; data?: any }[]
  duplicates?: { row: number; type: string; key: string; data: any }[]
}

function makeResult(): ImportResult {
  return { success: 0, failed: 0, errors: [], duplicates: [] }
}

function parseWorkbook(buffer: Buffer) {
  const workbook = xlsx.read(buffer, { type: 'buffer' })
  return workbook
}

// 导入后自动触发对应产品的滚动补货重算
async function triggerRecalculation(productId: string) {
  try {
    await calculateAfterLaunch(productId)
  } catch (e) {
    console.warn(`自动重算产品 ${productId} 失败:`, (e as Error).message)
  }
}

// 收集导入涉及的产品ID，用于批量触发重算
function collectProductIds(): Set<string> {
  return new Set<string>()
}

// ============ 新品初始化导入（含2个工作表：产品基础信息 + BOM清单） ============

export const importProductsInitialize = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: { code: 'MISSING_FILE', message: '未上传文件' }, timestamp: new Date().toISOString() })
    }

    const workbook = parseWorkbook(req.file.buffer)
    const result = makeResult()

    // 工作表1：产品基础信息
    if (workbook.SheetNames.length >= 1) {
      const productSheet = workbook.Sheets[workbook.SheetNames[0]]
      const productRows = xlsx.utils.sheet_to_json(productSheet) as any[]

      for (let i = 0; i < productRows.length; i++) {
        const row = productRows[i]
        try {
          const { productCode, productName, productModel, launchDate, estimatedTotalShipment, estimatedDiscontinueDate, lastShipmentDate, standardWarrantyYears, remarks } = row

          if (!productCode || !productName || !productModel || !launchDate) {
            result.failed++
            result.errors.push({ row: i + 2, error: '产品代码/名称/型号/上市时间不能为空', data: row })
            continue
          }

          if (!/^[a-zA-Z0-9-]{1,32}$/.test(String(productCode))) {
            result.failed++
            result.errors.push({ row: i + 2, error: '产品代码格式不正确', data: row })
            continue
          }

          const existing = await prisma.product.findUnique({ where: { productCode: String(productCode) } })
          if (existing) {
            result.failed++
            result.errors.push({ row: i + 2, error: `产品代码 ${productCode} 已存在`, data: row })
            continue
          }

          await prisma.product.create({
            data: {
              productCode: String(productCode),
              productName: String(productName),
              productModel: String(productModel),
              launchDate: new Date(launchDate),
              estimatedTotalShipment: parseInt(estimatedTotalShipment) || 0,
              estimatedDiscontinueDate: new Date(estimatedDiscontinueDate),
              lastShipmentDate: new Date(lastShipmentDate),
              standardWarrantyYears: parseInt(standardWarrantyYears) || 1,
              remarks: remarks ? String(remarks) : null,
              createdBy: req.user?.userId || 'admin'
            }
          })
          result.success++
        } catch (error) {
          result.failed++
          result.errors.push({ row: i + 2, error: (error as Error).message, data: row })
        }
      }
    }

    // 工作表2：BOM清单
    if (workbook.SheetNames.length >= 2) {
      const bomSheet = workbook.Sheets[workbook.SheetNames[1]]
      const bomRows = xlsx.utils.sheet_to_json(bomSheet) as any[]

      for (let i = 0; i < bomRows.length; i++) {
        const row = bomRows[i]
        try {
          const { productCode, materialCode, materialName, specification, usagePerUnit, leadTimeDays, moq, unitPrice, initialFailureRate, abcClass, substituteCode, remarks } = row

          if (!productCode || !materialCode || !materialName) {
            result.failed++
            result.errors.push({ row: i + 2, error: '产品代码/物料编码/物料名称不能为空', data: row })
            continue
          }

          // 校验产品代码必须在工作表1中存在
          const product = await prisma.product.findUnique({ where: { productCode: String(productCode) } })
          if (!product) {
            result.failed++
            result.errors.push({ row: i + 2, error: `产品代码 ${productCode} 在产品基础信息中不存在`, data: row })
            continue
          }

          // 同一产品内物料编码唯一性校验
          const existingBOM = await prisma.bOMItem.findFirst({
            where: { productId: product.id, materialCode: String(materialCode) }
          })
          if (existingBOM) {
            result.failed++
            result.errors.push({ row: i + 2, error: `产品 ${productCode} 下物料 ${materialCode} 已存在`, data: row })
            continue
          }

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
          result.success++
        } catch (error) {
          result.failed++
          result.errors.push({ row: i + 2, error: (error as Error).message, data: row })
        }
      }
    }

    res.json({
      success: true,
      data: { message: `成功导入 ${result.success} 条，失败 ${result.failed} 条`, result },
      timestamp: new Date().toISOString()
    })

    // 审计日志
    await prisma.auditLog.create({
      data: {
        action: 'IMPORT',
        entity: 'Product',
        details: `新品初始化导入：成功${result.success}条，失败${result.failed}条`
      }
    })
  } catch (error) {
    console.error('Import product initialize error:', error)
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: '导入新品初始化数据失败' }, timestamp: new Date().toISOString() })
  }
}

// ============ 物料消耗数据导入 ============

export const importConsumption = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: { code: 'MISSING_FILE', message: '未上传文件' }, timestamp: new Date().toISOString() })
    }

    const overwrite = req.query.overwrite === 'true' // 覆盖模式
    const workbook = parseWorkbook(req.file.buffer)
    const sheet = workbook.Sheets[workbook.SheetNames[0]]
    const rows = xlsx.utils.sheet_to_json(sheet) as any[]
    const result = makeResult()
    const affectedProductIds = new Set<string>()

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      try {
        const { productCode, materialCode, consumptionDate, consumptionQuantity, consumptionReason, remarks } = row

        if (!productCode || !materialCode || !consumptionDate || !consumptionQuantity) {
          result.failed++
          result.errors.push({ row: i + 2, error: '产品代码/物料编码/日期/数量不能为空' })
          continue
        }

        const product = await prisma.product.findUnique({ where: { productCode: String(productCode) } })
        if (!product) {
          result.failed++
          result.errors.push({ row: i + 2, error: `产品 ${productCode} 不存在` })
          continue
        }

        const reason = String(consumptionReason || 'NORMAL_REPAIR')
        const validReasons = ['NORMAL_REPAIR', 'DEFECTIVE', 'OTHER']

        // 检查重复数据：同一日期、同一产品、同一物料
        const duplicate = await prisma.consumption.findFirst({
          where: {
            productId: product.id,
            materialCode: String(materialCode),
            consumptionDate: new Date(consumptionDate)
          }
        })

        if (duplicate) {
          if (overwrite) {
            // 覆盖模式：更新已有记录
            await prisma.consumption.update({
              where: { id: duplicate.id },
              data: {
                consumptionQuantity: parseFloat(consumptionQuantity),
                consumptionReason: validReasons.includes(reason) ? reason as any : 'OTHER',
                remarks: remarks ? String(remarks) : null
              }
            })
            result.success++
          } else {
            // 非覆盖模式：记录重复数据供前端选择
            result.duplicates!.push({
              row: i + 2,
              type: 'consumption',
              key: `${productCode}/${materialCode}/${consumptionDate}`,
              data: { productId: product.id, materialCode, consumptionDate, consumptionQuantity, consumptionReason: reason, remarks }
            })
            continue
          }
        } else {
          await prisma.consumption.create({
            data: {
              productId: product.id,
              materialCode: String(materialCode),
              consumptionDate: new Date(consumptionDate),
              consumptionQuantity: parseFloat(consumptionQuantity),
              consumptionReason: validReasons.includes(reason) ? reason as any : 'OTHER',
              isAbnormal: false,
              remarks: remarks ? String(remarks) : null
            }
          })
          result.success++
        }
        affectedProductIds.add(product.id)
      } catch (error) {
        result.failed++
        result.errors.push({ row: i + 2, error: (error as Error).message })
      }
    }

    // 导入成功后自动触发重算
    for (const pid of affectedProductIds) {
      await triggerRecalculation(pid)
    }

    // 如果有重复数据且非覆盖模式，返回特殊状态提示前端
    const hasDuplicates = result.duplicates!.length > 0
    res.json({
      success: true,
      data: {
        message: hasDuplicates
          ? `成功导入 ${result.success} 条消耗记录，发现 ${result.duplicates!.length} 条重复数据`
          : `成功导入 ${result.success} 条消耗记录，失败 ${result.failed} 条`,
        result,
        hasDuplicates
      },
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Import consumption error:', error)
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: '导入消耗数据失败' }, timestamp: new Date().toISOString() })
  }
}

// ============ 采购入库数据导入 ============

export const importPurchaseInbound = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: { code: 'MISSING_FILE', message: '未上传文件' }, timestamp: new Date().toISOString() })
    }

    const overwrite = req.query.overwrite === 'true'
    const workbook = parseWorkbook(req.file.buffer)
    const sheet = workbook.Sheets[workbook.SheetNames[0]]
    const rows = xlsx.utils.sheet_to_json(sheet) as any[]
    const result = makeResult()
    const affectedProductIds = new Set<string>()

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      try {
        const { productCode, materialCode, inboundDate, inboundQuantity, purchaseOrderNo, expectedArrivalDate, remarks } = row

        if (!productCode || !materialCode || !inboundDate || !inboundQuantity) {
          result.failed++
          result.errors.push({ row: i + 2, error: '产品代码/物料编码/日期/数量不能为空' })
          continue
        }

        const product = await prisma.product.findUnique({ where: { productCode: String(productCode) } })
        if (!product) {
          result.failed++
          result.errors.push({ row: i + 2, error: `产品 ${productCode} 不存在` })
          continue
        }

        // 检查重复数据
        const duplicate = await prisma.purchaseInbound.findFirst({
          where: {
            productId: product.id,
            materialCode: String(materialCode),
            inboundDate: new Date(inboundDate)
          }
        })

        if (duplicate) {
          if (overwrite) {
            await prisma.purchaseInbound.update({
              where: { id: duplicate.id },
              data: {
                inboundQuantity: parseFloat(inboundQuantity),
                purchaseOrderNo: purchaseOrderNo ? String(purchaseOrderNo) : null,
                expectedArrivalDate: expectedArrivalDate ? String(expectedArrivalDate) : null,
                remarks: remarks ? String(remarks) : null
              }
            })
            result.success++
          } else {
            result.duplicates!.push({
              row: i + 2,
              type: 'purchase-inbound',
              key: `${productCode}/${materialCode}/${inboundDate}`,
              data: { productId: product.id, materialCode, inboundDate, inboundQuantity, purchaseOrderNo, expectedArrivalDate, remarks }
            })
            continue
          }
        } else {
          await prisma.purchaseInbound.create({
            data: {
              productId: product.id,
              materialCode: String(materialCode),
              inboundDate: new Date(inboundDate),
              inboundQuantity: parseFloat(inboundQuantity),
              purchaseOrderNo: purchaseOrderNo ? String(purchaseOrderNo) : null,
              expectedArrivalDate: expectedArrivalDate ? String(expectedArrivalDate) : null,
              remarks: remarks ? String(remarks) : null
            }
          })
          result.success++
        }
        affectedProductIds.add(product.id)
      } catch (error) {
        result.failed++
        result.errors.push({ row: i + 2, error: (error as Error).message })
      }
    }

    for (const pid of affectedProductIds) {
      await triggerRecalculation(pid)
    }

    const hasDuplicates = result.duplicates!.length > 0
    res.json({
      success: true,
      data: {
        message: hasDuplicates
          ? `成功导入 ${result.success} 条入库记录，发现 ${result.duplicates!.length} 条重复数据`
          : `成功导入 ${result.success} 条入库记录，失败 ${result.failed} 条`,
        result,
        hasDuplicates
      },
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Import purchase inbound error:', error)
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: '导入采购入库数据失败' }, timestamp: new Date().toISOString() })
  }
}

// ============ 库存盘点数据导入 ============

export const importInventoryCheck = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: { code: 'MISSING_FILE', message: '未上传文件' }, timestamp: new Date().toISOString() })
    }

    const overwrite = req.query.overwrite === 'true'
    const workbook = parseWorkbook(req.file.buffer)
    const sheet = workbook.Sheets[workbook.SheetNames[0]]
    const rows = xlsx.utils.sheet_to_json(sheet) as any[]
    const result = makeResult()
    const affectedProductIds = new Set<string>()

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      try {
        const { productCode, materialCode, checkDate, availableQuantity, inTransitQuantity, remarks } = row

        if (!productCode || !materialCode || !checkDate || availableQuantity === undefined) {
          result.failed++
          result.errors.push({ row: i + 2, error: '产品代码/物料编码/日期/在库数量不能为空' })
          continue
        }

        const product = await prisma.product.findUnique({ where: { productCode: String(productCode) } })
        if (!product) {
          result.failed++
          result.errors.push({ row: i + 2, error: `产品 ${productCode} 不存在` })
          continue
        }

        // 检查重复数据：同一日期、同一产品、同一物料
        const duplicate = await prisma.inventoryCheck.findFirst({
          where: {
            productId: product.id,
            materialCode: String(materialCode),
            checkDate: new Date(checkDate)
          }
        })

        if (duplicate) {
          if (overwrite) {
            await prisma.inventoryCheck.update({
              where: { id: duplicate.id },
              data: {
                availableQuantity: parseFloat(availableQuantity),
                inTransitQuantity: parseFloat(inTransitQuantity) || 0,
                remarks: remarks ? String(remarks) : null
              }
            })
            result.success++
          } else {
            result.duplicates!.push({
              row: i + 2,
              type: 'inventory-check',
              key: `${productCode}/${materialCode}/${checkDate}`,
              data: { productId: product.id, materialCode, checkDate, availableQuantity, inTransitQuantity, remarks }
            })
            continue
          }
        } else {
          await prisma.inventoryCheck.create({
            data: {
              productId: product.id,
              materialCode: String(materialCode),
              checkDate: new Date(checkDate),
              availableQuantity: parseFloat(availableQuantity),
              inTransitQuantity: parseFloat(inTransitQuantity) || 0,
              remarks: remarks ? String(remarks) : null
            }
          })
          result.success++
        }
        affectedProductIds.add(product.id)
      } catch (error) {
        result.failed++
        result.errors.push({ row: i + 2, error: (error as Error).message })
      }
    }

    for (const pid of affectedProductIds) {
      await triggerRecalculation(pid)
    }

    const hasDuplicates = result.duplicates!.length > 0
    res.json({
      success: true,
      data: {
        message: hasDuplicates
          ? `成功导入 ${result.success} 条盘点记录，发现 ${result.duplicates!.length} 条重复数据`
          : `成功导入 ${result.success} 条盘点记录，失败 ${result.failed} 条`,
        result,
        hasDuplicates
      },
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Import inventory check error:', error)
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: '导入库存盘点数据失败' }, timestamp: new Date().toISOString() })
  }
}

// ============ 实际出货数据导入 ============

export const importShipment = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: { code: 'MISSING_FILE', message: '未上传文件' }, timestamp: new Date().toISOString() })
    }

    const overwrite = req.query.overwrite === 'true'
    const workbook = parseWorkbook(req.file.buffer)
    const sheet = workbook.Sheets[workbook.SheetNames[0]]
    const rows = xlsx.utils.sheet_to_json(sheet) as any[]
    const result = makeResult()
    const affectedProductIds = new Set<string>()

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]
      try {
        const { productCode, shipmentDate, shipmentQuantity, remarks } = row

        if (!productCode || !shipmentDate || !shipmentQuantity) {
          result.failed++
          result.errors.push({ row: i + 2, error: '产品代码/出货日期/数量不能为空' })
          continue
        }

        const product = await prisma.product.findUnique({ where: { productCode: String(productCode) } })
        if (!product) {
          result.failed++
          result.errors.push({ row: i + 2, error: `产品 ${productCode} 不存在` })
          continue
        }

        // 检查重复数据：同一日期、同一产品
        const duplicate = await prisma.shipment.findFirst({
          where: {
            productId: product.id,
            shipmentDate: new Date(shipmentDate)
          }
        })

        if (duplicate) {
          if (overwrite) {
            await prisma.shipment.update({
              where: { id: duplicate.id },
              data: {
                shipmentQuantity: parseInt(shipmentQuantity),
                remarks: remarks ? String(remarks) : null
              }
            })
            result.success++
          } else {
            result.duplicates!.push({
              row: i + 2,
              type: 'shipment',
              key: `${productCode}/${shipmentDate}`,
              data: { productId: product.id, shipmentDate, shipmentQuantity, remarks }
            })
            continue
          }
        } else {
          await prisma.shipment.create({
            data: {
              productId: product.id,
              shipmentDate: new Date(shipmentDate),
              shipmentQuantity: parseInt(shipmentQuantity),
              remarks: remarks ? String(remarks) : null
            }
          })
          result.success++
        }
        affectedProductIds.add(product.id)
      } catch (error) {
        result.failed++
        result.errors.push({ row: i + 2, error: (error as Error).message })
      }
    }

    for (const pid of affectedProductIds) {
      await triggerRecalculation(pid)
    }

    const hasDuplicates = result.duplicates!.length > 0
    res.json({
      success: true,
      data: {
        message: hasDuplicates
          ? `成功导入 ${result.success} 条出货记录，发现 ${result.duplicates!.length} 条重复数据`
          : `成功导入 ${result.success} 条出货记录，失败 ${result.failed} 条`,
        result,
        hasDuplicates
      },
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Import shipment error:', error)
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: '导入出货数据失败' }, timestamp: new Date().toISOString() })
  }
}
