import { Response } from 'express'
import { AuthRequest } from '../middlewares/auth'
import prisma from '../db/prisma'

export const getProducts = async (req: AuthRequest, res: Response) => {
  try {
    const { page = '1', pageSize = '10', status, search } = req.query

    const pageNum = parseInt(page as string)
    const pageSizeNum = parseInt(pageSize as string)
    const skip = (pageNum - 1) * pageSizeNum

    const where: any = { isArchived: false }
    if (status) where.status = status
    if (search) {
      where.OR = [
        { productCode: { contains: search as string, mode: 'insensitive' } },
        { productName: { contains: search as string, mode: 'insensitive' } }
      ]
    }

    const products = await prisma.product.findMany({
      where,
      skip,
      take: pageSizeNum,
      orderBy: { createdAt: 'desc' as const },
      include: { _count: { select: { bomItems: true } } }
    })

    const total = await prisma.product.count({ where })

    const items = products.map(p => ({
      ...p,
      bomCount: p._count.bomItems
    }))

    res.json({
      success: true,
      data: {
        items,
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
    console.error('Get products error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '获取产品列表失败' },
      timestamp: new Date().toISOString()
    })
  }
}

export const getProduct = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    const product = await prisma.product.findUnique({
      where: { id },
      include: { bomItems: true, shipments: true }
    })

    if (!product) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: '产品不存在' },
        timestamp: new Date().toISOString()
      })
    }

    res.json({
      success: true,
      data: product,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Get product error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '获取产品详情失败' },
      timestamp: new Date().toISOString()
    })
  }
}

export const createProduct = async (req: AuthRequest, res: Response) => {
  try {
    const {
      productCode, productName, productModel,
      launchDate, estimatedTotalShipment,
      estimatedDiscontinueDate, lastShipmentDate,
      standardWarrantyYears, remarks
    } = req.body

    if (!productCode || !productName || !productModel || !launchDate ||
        !estimatedTotalShipment || !estimatedDiscontinueDate || !lastShipmentDate || !standardWarrantyYears) {
      return res.status(400).json({
        success: false,
        error: { code: 'MISSING_FIELDS', message: '产品编码、名称、型号、上市时间、预计总出货量、预计停产时间、最后出货时间、标准保修年限不能为空' },
        timestamp: new Date().toISOString()
      })
    }

    // 产品代码格式校验：字母、数字、连字符，≤32位
    if (!/^[a-zA-Z0-9-]{1,32}$/.test(productCode)) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_CODE', message: '产品代码仅支持字母、数字、连字符(-)，长度不超过32位' },
        timestamp: new Date().toISOString()
      })
    }

    const existing = await prisma.product.findUnique({ where: { productCode } })
    if (existing) {
      return res.status(400).json({
        success: false,
        error: { code: 'DUPLICATE_CODE', message: '产品代码已存在' },
        timestamp: new Date().toISOString()
      })
    }

    const product = await prisma.product.create({
      data: {
        productCode,
        productName,
        productModel,
        launchDate: new Date(launchDate),
        estimatedTotalShipment,
        estimatedDiscontinueDate: new Date(estimatedDiscontinueDate),
        lastShipmentDate: new Date(lastShipmentDate),
        standardWarrantyYears,
        remarks,
        createdBy: req.user?.userId || 'admin'
      }
    })

    res.json({
      success: true,
      data: product,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Create product error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '创建产品失败' },
      timestamp: new Date().toISOString()
    })
  }
}

export const updateProduct = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    const {
      productName, productModel, launchDate,
      estimatedTotalShipment, estimatedDiscontinueDate,
      lastShipmentDate, standardWarrantyYears, status, remarks
    } = req.body

    const data: any = { updatedAt: new Date() }
    if (productName !== undefined) data.productName = productName
    if (productModel !== undefined) data.productModel = productModel
    if (launchDate !== undefined) data.launchDate = new Date(launchDate)
    if (estimatedTotalShipment !== undefined) data.estimatedTotalShipment = estimatedTotalShipment
    if (estimatedDiscontinueDate !== undefined) data.estimatedDiscontinueDate = new Date(estimatedDiscontinueDate)
    if (lastShipmentDate !== undefined) data.lastShipmentDate = new Date(lastShipmentDate)
    if (standardWarrantyYears !== undefined) data.standardWarrantyYears = standardWarrantyYears
    if (remarks !== undefined) data.remarks = remarks
    if (status !== undefined) {
      const validStatuses = ['PRE_LAUNCH', 'ON_SALE', 'DISCONTINUED', 'OUT_OF_WARRANTY', 'CLOSED']
      if (!validStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          error: { code: 'INVALID_STATUS', message: '无效的状态值' },
          timestamp: new Date().toISOString()
        })
      }
      data.status = status
    }

    const product = await prisma.product.update({ where: { id }, data })

    res.json({
      success: true,
      data: product,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Update product error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '更新产品失败' },
      timestamp: new Date().toISOString()
    })
  }
}

export const archiveProduct = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string

    const product = await prisma.product.update({
      where: { id },
      data: { isArchived: true, updatedAt: new Date() }
    })

    res.json({
      success: true,
      data: product,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Archive product error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '归档产品失败' },
      timestamp: new Date().toISOString()
    })
  }
}

export const deleteProduct = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string
    await prisma.product.delete({ where: { id } })

    res.json({
      success: true,
      data: { message: '产品已删除' },
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Delete product error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '删除产品失败' },
      timestamp: new Date().toISOString()
    })
  }
}

export const getStatusLabels = (_req: AuthRequest, res: Response) => {
  res.json({
    success: true,
    data: {
      PRE_LAUNCH: '预上市',
      ON_SALE: '在售',
      DISCONTINUED: '停产',
      OUT_OF_WARRANTY: '过保',
      CLOSED: '关停'
    },
    timestamp: new Date().toISOString()
  })
}
