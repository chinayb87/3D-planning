import { Response } from 'express'
import { AuthRequest } from '../middlewares/auth'
import prisma from '../db/prisma'

// 系统配置默认值（按规格文档模块2）
const DEFAULT_CONFIGS: Record<string, { value: string; description: string; category: string }> = {
  // 通用计算参数
  safety_stock_factor: { value: '1.2', description: '安全库存系数', category: '通用计算参数' },
  warning_line_multiplier: { value: '1.5', description: '库存预警线倍数（倍安全库存）', category: '通用计算参数' },
  minimum_line_multiplier: { value: '0.8', description: '最低库存线倍数（倍安全库存）', category: '通用计算参数' },
  stagnant_days_threshold: { value: '180', description: '呆滞物料判定天数', category: '通用计算参数' },
  shortage_unit_cost: { value: '0', description: '缺货单位成本（需用户填写）', category: '通用计算参数' },
  stagnant_annual_cost_rate: { value: '0.1', description: '呆滞物料年化成本率', category: '通用计算参数' },
  consumption_fit_months: { value: '3', description: '消耗数据拟合月数N', category: '通用计算参数' },
  // LTB专用参数
  ltb_warranty_years: { value: '1', description: '产品标准保修年限', category: 'LTB专用参数' },
  ltb_failure_rate_fit_months: { value: '6', description: '故障率拟合周期（月）', category: 'LTB专用参数' },
  // ABC分类阈值
  abc_a_price_threshold: { value: '100', description: 'A类物料单价下限（元）', category: 'ABC分类阈值' },
  abc_c_price_threshold: { value: '20', description: 'C类物料单价上限（元）', category: 'ABC分类阈值' },
  // ABC备货倍率
  abc_a_safety_multiplier: { value: '1.0', description: 'A类安全库存倍率', category: 'ABC备货倍率' },
  abc_b_safety_multiplier: { value: '1.2', description: 'B类安全库存倍率', category: 'ABC备货倍率' },
  abc_c_safety_multiplier: { value: '1.5', description: 'C类安全库存倍率', category: 'ABC备货倍率' },
}

// 初始化默认配置（首次启动时调用）
export async function initDefaultConfigs() {
  for (const [key, config] of Object.entries(DEFAULT_CONFIGS)) {
    await prisma.systemConfig.upsert({
      where: { configKey: key },
      update: {},
      create: {
        configKey: key,
        configValue: config.value,
        description: config.description,
        category: config.category
      }
    })
  }
}

export const getAllConfigs = async (_req: AuthRequest, res: Response) => {
  try {
    await initDefaultConfigs()

    const configs = await prisma.systemConfig.findMany({ orderBy: [{ category: 'asc' }, { configKey: 'asc' }] })

    // 按分类组织
    const grouped: Record<string, any[]> = {}
    for (const config of configs) {
      if (!grouped[config.category]) grouped[config.category] = []
      grouped[config.category].push(config)
    }

    res.json({
      success: true,
      data: { configs, grouped },
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Get configs error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '获取系统配置失败' },
      timestamp: new Date().toISOString()
    })
  }
}

export const getConfig = async (req: AuthRequest, res: Response) => {
  try {
    const key = req.params.key as string
    const config = await prisma.systemConfig.findUnique({ where: { configKey: key } })

    if (!config) {
      return res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: '配置项不存在' },
        timestamp: new Date().toISOString()
      })
    }

    res.json({
      success: true,
      data: config,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Get config error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '获取配置项失败' },
      timestamp: new Date().toISOString()
    })
  }
}

export const updateConfig = async (req: AuthRequest, res: Response) => {
  try {
    const key = req.params.key as string
    const { configValue } = req.body

    if (configValue === undefined) {
      return res.status(400).json({
        success: false,
        error: { code: 'MISSING_FIELD', message: '配置值不能为空' },
        timestamp: new Date().toISOString()
      })
    }

    const config = await prisma.systemConfig.upsert({
      where: { configKey: key },
      update: { configValue, updatedAt: new Date() },
      create: {
        configKey: key,
        configValue,
        description: DEFAULT_CONFIGS[key]?.description || '',
        category: DEFAULT_CONFIGS[key]?.category || '自定义'
      }
    })

    res.json({
      success: true,
      data: config,
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Update config error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '更新配置失败' },
      timestamp: new Date().toISOString()
    })
  }
}

export const batchUpdateConfigs = async (req: AuthRequest, res: Response) => {
  try {
    const { configs } = req.body as { configs: { key: string; value: string }[] }

    if (!configs || !Array.isArray(configs)) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_DATA', message: '配置数据格式错误' },
        timestamp: new Date().toISOString()
      })
    }

    const results = await Promise.all(configs.map(({ key, value }) =>
      prisma.systemConfig.upsert({
        where: { configKey: key },
        update: { configValue: value, updatedAt: new Date() },
        create: {
          configKey: key,
          configValue: value,
          description: DEFAULT_CONFIGS[key]?.description || '',
          category: DEFAULT_CONFIGS[key]?.category || '自定义'
        }
      })
    ))

    res.json({
      success: true,
      data: { updated: results.length },
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('Batch update configs error:', error)
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: '批量更新配置失败' },
      timestamp: new Date().toISOString()
    })
  }
}
