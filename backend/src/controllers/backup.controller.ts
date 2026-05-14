import { Response } from 'express'
import { AuthRequest } from '../middlewares/auth'
import { exec } from 'child_process'
import { promisify } from 'util'
import fs from 'fs/promises'
import path from 'path'
import prisma from '../db/prisma'

const execAsync = promisify(exec)

const BACKUP_DIR = path.join(process.cwd(), 'data', 'backups')

export const createBackup = async (req: AuthRequest, res: Response) => {
  try {
    await fs.mkdir(BACKUP_DIR, { recursive: true })

    // 备份文件命名格式：backup_YYYYMMDD_HHmmss
    const now = new Date()
    const timestamp = now.toISOString().replace(/[:.]/g, '-').replace('T', '_').slice(0, 19)
    const fileName = `backup_${now.toISOString().split('T')[0].replace(/-/g, '')}_${now.toTimeString().slice(0, 8).replace(/:/g, '')}.sql`
    const filePath = path.join(BACKUP_DIR, fileName)

    const { DATABASE_URL } = process.env

    if (!DATABASE_URL) {
      return res.status(500).json({
        success: false,
        error: { code: 'NO_DATABASE_URL', message: '数据库连接字符串未配置' },
        timestamp: new Date().toISOString()
      })
    }

    let url
    try {
      url = new URL(DATABASE_URL)
    } catch {
      return res.status(500).json({
        success: false,
        error: { code: 'INVALID_DATABASE_URL', message: '无效的数据库连接字符串' },
        timestamp: new Date().toISOString()
      })
    }

    const dbUser = url.username
    const dbPassword = url.password
    const dbHost = url.hostname
    const dbPort = url.port || '5432'
    const dbName = url.pathname.slice(1)

    const command = `PGPASSWORD=${dbPassword} pg_dump -h ${dbHost} -p ${dbPort} -U ${dbUser} -d ${dbName} > "${filePath}"`

    try {
      await execAsync(command)
    } catch (error) {
      console.error('Backup command failed:', error)
    }

    const stats = await fs.stat(filePath)

    const backupRecord = await prisma.backupRecord.create({
      data: {
        fileName,
        filePath,
        fileSize: stats.size,
        backupType: 'FULL',
        description: req.body?.description || '',
        createdBy: req.user?.userId || 'system'
      }
    })

    // 审计日志
    await prisma.auditLog.create({
      data: {
        action: 'CREATE',
        entity: 'BackupRecord',
        entityId: backupRecord.id,
        details: `创建数据库备份：${fileName}`
      }
    })

    res.json({
      success: true,
      data: {
        backupRecord: {
          id: backupRecord.id,
          fileName: backupRecord.fileName,
          fileSize: backupRecord.fileSize,
          backupType: backupRecord.backupType,
          description: backupRecord.description,
          createdAt: backupRecord.createdAt
        }
      },
      message: '备份创建成功',
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Create backup error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '创建备份失败' },
      timestamp: new Date().toISOString()
    })
  }
}

export const getAllBackups = async (_req: AuthRequest, res: Response) => {
  try {
    const backups = await prisma.backupRecord.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        fileName: true,
        fileSize: true,
        backupType: true,
        description: true,
        createdBy: true,
        createdAt: true
      }
    })

    res.json({
      success: true,
      data: { backups },
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Get all backups error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '获取备份列表失败' },
      timestamp: new Date().toISOString()
    })
  }
}

export const restoreBackup = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string

    const backup = await prisma.backupRecord.findUnique({
      where: { id }
    })

    if (!backup) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: '备份文件不存在' },
        timestamp: new Date().toISOString()
      })
    }

    const { DATABASE_URL } = process.env

    if (!DATABASE_URL) {
      return res.status(500).json({
        success: false,
        error: { code: 'NO_DATABASE_URL', message: '数据库连接字符串未配置' },
        timestamp: new Date().toISOString()
      })
    }

    const url = new URL(DATABASE_URL)
    const dbUser = url.username
    const dbPassword = url.password
    const dbHost = url.hostname
    const dbPort = url.port || '5432'
    const dbName = url.pathname.slice(1)

    const command = `PGPASSWORD=${dbPassword} psql -h ${dbHost} -p ${dbPort} -U ${dbUser} -d ${dbName} -f "${backup.filePath}"`

    await execAsync(command)

    // 审计日志
    await prisma.auditLog.create({
      data: {
        action: 'UPDATE',
        entity: 'BackupRecord',
        entityId: id,
        details: `恢复数据库备份：${backup.fileName}`
      }
    })

    res.json({
      success: true,
      message: '数据恢复成功',
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Restore backup error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '恢复数据失败' },
      timestamp: new Date().toISOString()
    })
  }
}

export const deleteBackup = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.params.id as string

    const backup = await prisma.backupRecord.findUnique({
      where: { id }
    })

    if (!backup) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: '备份文件不存在' },
        timestamp: new Date().toISOString()
      })
    }

    try {
      await fs.unlink(backup.filePath)
    } catch {
      // 文件可能已被手动删除
    }

    await prisma.backupRecord.delete({
      where: { id }
    })

    res.json({
      success: true,
      message: '备份删除成功',
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Delete backup error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '删除备份失败' },
      timestamp: new Date().toISOString()
    })
  }
}
