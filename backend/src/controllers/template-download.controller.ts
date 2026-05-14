import { Response } from 'express'
import { AuthRequest } from '../middlewares/auth'
import xlsx from 'xlsx'

const templates: Record<string, { name: string; sheets: { name: string; headers: string[]; sample: any[] }[] }> = {
  'product-initialize': {
    name: '新品初始化导入模板',
    sheets: [
      {
        name: '产品基础信息',
        headers: ['productCode', 'productName', 'productModel', 'launchDate', 'estimatedTotalShipment', 'estimatedDiscontinueDate', 'lastShipmentDate', 'standardWarrantyYears', 'remarks'],
        sample: [{
          productCode: '3DP-X1', productName: 'X1 3D打印机', productModel: 'X1-Carbon',
          launchDate: '2025-01-01', estimatedTotalShipment: 50000,
          estimatedDiscontinueDate: '2027-12-31', lastShipmentDate: '2028-06-30',
          standardWarrantyYears: 1, remarks: '示例数据'
        }]
      },
      {
        name: '产品BOM清单',
        headers: ['productCode', 'materialCode', 'materialName', 'specification', 'usagePerUnit', 'leadTimeDays', 'moq', 'unitPrice', 'initialFailureRate', 'abcClass', 'substituteCode', 'remarks'],
        sample: [{
          productCode: '3DP-X1', materialCode: 'MB-001', materialName: '主控板', specification: 'V2.0',
          usagePerUnit: 1, leadTimeDays: 45, moq: 100, unitPrice: 150, initialFailureRate: 0.02,
          abcClass: 'A', substituteCode: '', remarks: '示例'
        }]
      }
    ]
  },
  'consumption': {
    name: '物料消耗数据模板',
    sheets: [{
      name: '消耗数据',
      headers: ['productCode', 'materialCode', 'consumptionDate', 'consumptionQuantity', 'consumptionReason', 'remarks'],
      sample: [{ productCode: '3DP-X1', materialCode: 'MB-001', consumptionDate: '2025-06-01', consumptionQuantity: 5, consumptionReason: 'NORMAL_REPAIR', remarks: '' }]
    }]
  },
  'purchase-inbound': {
    name: '采购入库数据模板',
    sheets: [{
      name: '入库数据',
      headers: ['productCode', 'materialCode', 'inboundDate', 'inboundQuantity', 'purchaseOrderNo', 'expectedArrivalDate', 'remarks'],
      sample: [{ productCode: '3DP-X1', materialCode: 'MB-001', inboundDate: '2025-06-15', inboundQuantity: 100, purchaseOrderNo: 'PO-2025-001', expectedArrivalDate: '2025-06-20', remarks: '' }]
    }]
  },
  'inventory-check': {
    name: '库存盘点数据模板',
    sheets: [{
      name: '盘点数据',
      headers: ['productCode', 'materialCode', 'checkDate', 'availableQuantity', 'inTransitQuantity', 'remarks'],
      sample: [{ productCode: '3DP-X1', materialCode: 'MB-001', checkDate: '2025-06-30', availableQuantity: 50, inTransitQuantity: 10, remarks: '' }]
    }]
  },
  'shipment': {
    name: '实际出货数据模板',
    sheets: [{
      name: '出货数据',
      headers: ['productCode', 'shipmentDate', 'shipmentQuantity', 'remarks'],
      sample: [{ productCode: '3DP-X1', shipmentDate: '2025-06-01', shipmentQuantity: 500, remarks: '' }]
    }]
  }
}

export const downloadTemplate = async (req: AuthRequest, res: Response) => {
  try {
    const type = req.params.type as string
    const template = templates[type]

    if (!template) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: `模板类型 ${type} 不存在` },
        timestamp: new Date().toISOString()
      })
    }

    const workbook = xlsx.utils.book_new()

    for (const sheet of template.sheets) {
      // 创建表头行
      const headerRow = sheet.headers.reduce((acc, h) => ({ ...acc, [h]: h }), {} as any)
      const data = [headerRow, ...sheet.sample]
      const worksheet = xlsx.utils.json_to_sheet(data, { skipHeader: true })

      // 设置列宽
      worksheet['!cols'] = sheet.headers.map(() => ({ wch: 20 }))

      xlsx.utils.book_append_sheet(workbook, worksheet, sheet.name)
    }

    const buffer = xlsx.write(workbook, { type: 'buffer', bookType: 'xlsx' })

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(template.name)}.xlsx"`)
    res.send(buffer)
  } catch (error) {
    console.error('Download template error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '下载模板失败' },
      timestamp: new Date().toISOString()
    })
  }
}
