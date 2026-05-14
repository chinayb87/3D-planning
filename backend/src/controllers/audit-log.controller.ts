import { Response } from 'express'
import { AuthRequest } from '../middlewares/auth'
import prisma from '../db/prisma'

// 查询操作日志（支持按日期、操作类型、操作对象筛选）
export const getAuditLogs = async (req: AuthRequest, res: Response) => {
  try {
    const { page = '1', pageSize = '20', action, entity, startDate, endDate } = req.query

    const pageNum = parseInt(page as string)
    const pageSizeNum = parseInt(pageSize as string)
    const skip = (pageNum - 1) * pageSizeNum

    const where: any = {}
    if (action) where.action = action as string
    if (entity) where.entity = entity as string
    if (startDate || endDate) {
      where.createdAt = {}
      if (startDate) where.createdAt.gte = new Date(startDate as string)
      if (endDate) where.createdAt.lte = new Date(endDate as string)
    }

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        skip,
        take: pageSizeNum,
        orderBy: { createdAt: 'desc' },
      }),
      prisma.auditLog.count({ where })
    ])

    res.json({
      success: true,
      data: {
        items: logs,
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
    console.error('Get audit logs error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '获取操作日志失败' },
      timestamp: new Date().toISOString()
    })
  }
}

// 获取操作类型和对象列表（用于筛选下拉框）
export const getAuditLogMeta = async (_req: AuthRequest, res: Response) => {
  try {
    const [actions, entities] = await Promise.all([
      prisma.auditLog.findMany({ select: { action: true }, distinct: ['action'] }),
      prisma.auditLog.findMany({ select: { entity: true }, distinct: ['entity'] })
    ])

    res.json({
      success: true,
      data: {
        actions: actions.map(a => a.action),
        entities: entities.map(e => e.entity)
      },
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Get audit log meta error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '获取日志元数据失败' },
      timestamp: new Date().toISOString()
    })
  }
}
