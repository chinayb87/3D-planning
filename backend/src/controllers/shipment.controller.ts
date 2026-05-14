import { Response } from 'express'
import { AuthRequest } from '../middlewares/auth'

export const getShipments = async (req: AuthRequest, res: Response) => {
  try {
    const { page = '1', pageSize = '10', productId, startDate, endDate } = req.query

    const pageNum = parseInt(page as string)
    const pageSizeNum = parseInt(pageSize as string)
    const skip = (pageNum - 1) * pageSizeNum

    const where: any = {}
    if (productId) where.productId = productId
    if (startDate) {
      where.shipmentDate = { ...where.shipmentDate, gte: new Date(startDate as string) }
    }
    if (endDate) {
      where.shipmentDate = { ...where.shipmentDate, lte: new Date(endDate as string) }
    }

    const [shipments, total] = await Promise.all([
      (globalThis as any).prisma?.shipment.findMany({
        where,
        skip,
        take: pageSizeNum,
        orderBy: { shipmentDate: 'desc' },
        include: { product: true }
      }) || [],
      (globalThis as any).prisma?.shipment.count({ where }) || 0
    ])

    res.json({
      success: true,
      data: {
        items: shipments,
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
    console.error('Get shipments error:', error)
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: '获取出货数据失败'
      },
      timestamp: new Date().toISOString()
    })
  }
}

export const createShipment = async (req: AuthRequest, res: Response) => {
  try {
    const { productId, shipmentDate, shipmentQuantity, remarks } = req.body

    if (!productId || !shipmentDate || !shipmentQuantity) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_FIELDS',
          message: '产品ID、出货日期和出货数量不能为空'
        },
        timestamp: new Date().toISOString()
      })
    }

    const shipment = await (globalThis as any).prisma?.shipment.create({
      data: {
        productId,
        shipmentDate: new Date(shipmentDate),
        shipmentQuantity: parseInt(shipmentQuantity),
        remarks
      },
      include: { product: true }
    })

    res.json({
      success: true,
      data: shipment,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Create shipment error:', error)
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: '创建出货记录失败'
      },
      timestamp: new Date().toISOString()
    })
  }
}

export const getShipmentStats = async (req: AuthRequest, res: Response) => {
  try {
    const { productId } = req.query

    const where: any = {}
    if (productId) where.productId = productId

    const stats = await (globalThis as any).prisma?.shipment.aggregate({
      where,
      _count: { id: true },
      _sum: { shipmentQuantity: true }
    })

    const productStats = await (globalThis as any).prisma?.shipment.groupBy({
      by: ['productId'],
      where,
      _sum: { shipmentQuantity: true },
      _count: { id: true },
      orderBy: { _sum: { shipmentQuantity: 'desc' } }
    })

    res.json({
      success: true,
      data: {
        totalShipments: stats._count.id,
        totalQuantity: stats._sum.shipmentQuantity || 0,
        productStats
      },
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Get shipment stats error:', error)
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: '获取出货统计失败'
      },
      timestamp: new Date().toISOString()
    })
  }
}