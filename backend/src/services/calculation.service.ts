import prisma from '../db/prisma'

// ============ 5.0 基础数据计算（全引擎共用，随数据上传自动刷新） ============

/**
 * 累计实际出货量 = 所有已上传的「实际出货数据」中该产品出货数量之和
 */
export async function getCumulativeShipment(productId: string): Promise<number> {
  const result = await prisma.shipment.aggregate({
    where: { productId },
    _sum: { shipmentQuantity: true }
  })
  return result._sum.shipmentQuantity || 0
}

/**
 * 剩余在保量滚动测算
 * 根据每批次出货日期 + 产品标准保修年限，逐批次计算保修到期时间
 * 当前日期在保修期内的出货量之和即为当前剩余在保量
 */
export async function getRemainingWarrantyQuantity(productId: string): Promise<number> {
  const product = await prisma.product.findUnique({ where: { id: productId } })
  if (!product) return 0

  const now = new Date()
  const warrantyMs = product.standardWarrantyYears * 365.25 * 24 * 60 * 60 * 1000

  const shipments = await prisma.shipment.findMany({ where: { productId } })
  let remaining = 0
  for (const s of shipments) {
    const expiryDate = new Date(s.shipmentDate.getTime() + warrantyMs)
    if (expiryDate > now) {
      remaining += s.shipmentQuantity
    }
  }
  return remaining
}

/**
 * 实际故障率（整机维度）
 * = 累计维修消耗件次（去除异常标记数据）÷ 累计实际出货量
 */
export async function getActualFailureRate(productId: string): Promise<{ rate: number; hasData: boolean }> {
  const cumulativeShipment = await getCumulativeShipment(productId)
  if (cumulativeShipment === 0) return { rate: 0, hasData: false }

  const normalConsumptions = await prisma.consumption.aggregate({
    where: { productId, isAbnormal: false },
    _sum: { consumptionQuantity: true }
  })
  const totalConsumption = normalConsumptions._sum.consumptionQuantity || 0

  return { rate: totalConsumption / cumulativeShipment, hasData: true }
}

/**
 * 各物料实际故障率
 * = 该物料累计消耗数量（去除异常标记数据）÷ 累计实际出货量
 */
export async function getMaterialFailureRate(productId: string, materialCode: string): Promise<{ rate: number; hasData: boolean }> {
  const cumulativeShipment = await getCumulativeShipment(productId)
  if (cumulativeShipment === 0) return { rate: 0, hasData: false }

  const normalConsumptions = await prisma.consumption.aggregate({
    where: { productId, materialCode, isAbnormal: false },
    _sum: { consumptionQuantity: true }
  })
  const totalConsumption = normalConsumptions._sum.consumptionQuantity || 0

  return { rate: totalConsumption / cumulativeShipment, hasData: true }
}

// ============ 读取系统配置 ============

async function getConfig(key: string, defaultVal: number): Promise<number> {
  const config = await prisma.systemConfig.findUnique({ where: { configKey: key } })
  return config ? parseFloat(config.configValue) : defaultVal
}

async function getABCMultiplier(abcClass: string): Promise<number> {
  const key = `abc_${abcClass.toLowerCase()}_safety_multiplier`
  const defaults: Record<string, number> = { a: 1.0, b: 1.2, c: 1.5 }
  return getConfig(key, defaults[abcClass.toLowerCase()] || 1.2)
}

// ============ 5.1 上市前首批备货测算 ============

export interface BeforeLaunchResult {
  materialCode: string
  materialName: string
  specification: string
  usagePerUnit: number
  failureRate: number
  abcClass: string
  baseDemand: number
  safetyStock: number
  originalSuggested: number
  finalSuggested: number
  moq: number
  unitPrice: number
  estimatedTotalCost: number
  note: string
}

/**
 * 上市前首批备货测算
 * 固定计算逻辑：
 * - 基础需求量 = 预计出货量 × 单台整机用量 × 预估故障率
 * - 安全库存量 = 日均预估消耗量 × 采购天数 × 安全库存系数 × ABC分类安全库存倍率
 * - 原始建议备货量 = 基础需求量 + 安全库存量
 * - 最终建议备货量 = 按物料MOQ向上取整；≤0时输出0并标注"库存充足"
 */
export async function calculateBeforeLaunch(productId: string): Promise<BeforeLaunchResult[]> {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: { bomItems: true }
  })
  if (!product) throw new Error('产品不存在')

  const safetyFactor = await getConfig('safety_stock_factor', 1.2)
  const results: BeforeLaunchResult[] = []

  for (const bom of product.bomItems) {
    const abcMultiplier = await getABCMultiplier(bom.abcClass)

    // 基础需求量 = 预计出货量 × 单台整机用量 × 预估故障率
    const baseDemand = product.estimatedTotalShipment * bom.usagePerUnit * bom.initialFailureRate

    // 日均预估消耗量 = 基础需求量 / 365
    const dailyDemand = baseDemand / 365

    // 安全库存量 = 日均预估消耗量 × 采购天数 × 安全库存系数 × ABC分类安全库存倍率
    const safetyStock = dailyDemand * bom.leadTimeDays * safetyFactor * abcMultiplier

    // 原始建议备货量
    const originalSuggested = baseDemand + safetyStock

    // 最终建议备货量：按MOQ向上取整
    let finalSuggested = 0
    let note = ''
    if (originalSuggested > 0) {
      finalSuggested = Math.ceil(originalSuggested / bom.moq) * bom.moq
    } else {
      finalSuggested = 0
      note = '库存充足，无需备货'
    }

    results.push({
      materialCode: bom.materialCode,
      materialName: bom.materialName,
      specification: bom.specification || '',
      usagePerUnit: bom.usagePerUnit,
      failureRate: bom.initialFailureRate,
      abcClass: bom.abcClass,
      baseDemand,
      safetyStock,
      originalSuggested,
      finalSuggested,
      moq: bom.moq,
      unitPrice: bom.unitPrice,
      estimatedTotalCost: finalSuggested * bom.unitPrice,
      note
    })
  }

  return results
}

// ============ 5.2 上市后滚动补货建议 & 库存预警 ============

export interface AfterLaunchResult {
  materialCode: string
  materialName: string
  abcClass: string
  currentAvailableStock: number
  inTransitStock: number
  safetyStockLevel: number
  warningLine: number
  minimumLine: number
  estimatedDailyConsumption: number
  estimatedMonthlyConsumption: number
  isBelowWarningLine: boolean
  isBelowMinimumLine: boolean
  originalReorderQuantity: number
  finalReorderQuantity: number
  moq: number
  note: string
  usingEstimatedRate: boolean // 是否使用预估故障率回退
}

/**
 * 上市后滚动补货建议
 * 固定计算逻辑：
 * - 故障率使用5.0中的实际故障率；数据不足时回退到BOM中的初始预估故障率
 * - 消耗量拟合：取最近N个月的月均消耗量，计算日均预估消耗量
 * - 安全库存水位 = 日均预估消耗量 × 采购天数 × 安全库存系数 × ABC分类安全库存倍率
 * - 库存预警线 = 安全库存水位 × 预警线倍数
 * - 最低库存线 = 安全库存水位 × 最低库存线倍数
 * - 补货触发：现有在库库存 + 在途库存 < 库存预警线
 * - 原始补货建议量 = 未来3个月预估总消耗量 - 现有在库库存 - 在途库存
 * - 最终补货建议量 = 按MOQ向上取整；≤0时输出0并标注"库存充足"
 */
export async function calculateAfterLaunch(productId: string): Promise<AfterLaunchResult[]> {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: { bomItems: true }
  })
  if (!product) throw new Error('产品不存在')

  const safetyFactor = await getConfig('safety_stock_factor', 1.2)
  const warningMultiplier = await getConfig('warning_line_multiplier', 1.5)
  const minimumMultiplier = await getConfig('minimum_line_multiplier', 0.8)
  const fitMonths = await getConfig('consumption_fit_months', 3)

  const cumulativeShipment = await getCumulativeShipment(productId)
  const results: AfterLaunchResult[] = []

  for (const bom of product.bomItems) {
    const abcMultiplier = await getABCMultiplier(bom.abcClass)

    // 获取该物料最近N个月的消耗数据
    const cutoffDate = new Date()
    cutoffDate.setMonth(cutoffDate.getMonth() - fitMonths)

    const recentConsumptions = await prisma.consumption.findMany({
      where: {
        productId,
        materialCode: bom.materialCode,
        consumptionDate: { gte: cutoffDate },
        isAbnormal: false
      }
    })

    const totalRecentConsumption = recentConsumptions.reduce(
      (sum, c) => sum + c.consumptionQuantity, 0
    )

    // 日均预估消耗量
    let estimatedDailyConsumption: number
    let usingEstimatedRate = false
    const daysInPeriod = fitMonths * 30

    if (recentConsumptions.length > 0 && totalRecentConsumption > 0) {
      // 有实际数据，使用最近N个月的月均消耗量
      estimatedDailyConsumption = totalRecentConsumption / daysInPeriod
    } else {
      // 数据不足，使用预估故障率回退
      usingEstimatedRate = true
      const monthlyConsumption = cumulativeShipment * bom.usagePerUnit * bom.initialFailureRate / 12
      estimatedDailyConsumption = monthlyConsumption / 30
    }

    const estimatedMonthlyConsumption = estimatedDailyConsumption * 30

    // 安全库存水位 = 日均预估消耗量 × 采购天数 × 安全库存系数 × ABC分类安全库存倍率
    const safetyStockLevel = estimatedDailyConsumption * bom.leadTimeDays * safetyFactor * abcMultiplier

    // 库存预警线 = 安全库存水位 × 预警线倍数
    const warningLine = safetyStockLevel * warningMultiplier

    // 最低库存线 = 安全库存水位 × 最低库存线倍数
    const minimumLine = safetyStockLevel * minimumMultiplier

    // 获取当前库存（取最新盘点数据，如无则取推算值）
    const latestCheck = await prisma.inventoryCheck.findFirst({
      where: { productId, materialCode: bom.materialCode },
      orderBy: { checkDate: 'desc' }
    })

    let currentAvailableStock = 0
    let inTransitStock = 0

    if (latestCheck) {
      // 以最新盘点数据为基准，往后叠加入库 - 消耗
      const afterCheckInbound = await prisma.purchaseInbound.aggregate({
        where: {
          productId, materialCode: bom.materialCode,
          inboundDate: { gt: latestCheck.checkDate }
        },
        _sum: { inboundQuantity: true }
      })
      const afterCheckConsumption = await prisma.consumption.aggregate({
        where: {
          productId, materialCode: bom.materialCode,
          consumptionDate: { gt: latestCheck.checkDate }
        },
        _sum: { consumptionQuantity: true }
      })

      currentAvailableStock = latestCheck.availableQuantity
        + (afterCheckInbound._sum.inboundQuantity || 0)
        - (afterCheckConsumption._sum.consumptionQuantity || 0)
      inTransitStock = latestCheck.inTransitQuantity
    } else {
      // 无盘点数据，用入库-消耗推算
      const totalInbound = await prisma.purchaseInbound.aggregate({
        where: { productId, materialCode: bom.materialCode },
        _sum: { inboundQuantity: true }
      })
      const totalConsumption = await prisma.consumption.aggregate({
        where: { productId, materialCode: bom.materialCode, isAbnormal: false },
        _sum: { consumptionQuantity: true }
      })
      currentAvailableStock = (totalInbound._sum.inboundQuantity || 0) - (totalConsumption._sum.consumptionQuantity || 0)
    }

    // 补货触发条件
    const isBelowWarningLine = (currentAvailableStock + inTransitStock) < warningLine
    const isBelowMinimumLine = (currentAvailableStock + inTransitStock) < minimumLine

    // 原始补货建议量 = 未来3个月预估总消耗量 - 现有在库库存 - 在途库存
    let originalReorderQuantity = 0
    if (isBelowWarningLine) {
      originalReorderQuantity = estimatedMonthlyConsumption * 3 - currentAvailableStock - inTransitStock
    }

    // 最终补货建议量：按MOQ向上取整
    let finalReorderQuantity = 0
    let note = ''
    if (originalReorderQuantity > 0) {
      finalReorderQuantity = Math.ceil(originalReorderQuantity / bom.moq) * bom.moq
    } else {
      finalReorderQuantity = 0
      note = '库存充足'
    }
    if (usingEstimatedRate) {
      note += (note ? '；' : '') + '实际数据不足，当前使用预估故障率'
    }

    results.push({
      materialCode: bom.materialCode,
      materialName: bom.materialName,
      abcClass: bom.abcClass,
      currentAvailableStock,
      inTransitStock,
      safetyStockLevel,
      warningLine,
      minimumLine,
      estimatedDailyConsumption,
      estimatedMonthlyConsumption,
      isBelowWarningLine,
      isBelowMinimumLine,
      originalReorderQuantity,
      finalReorderQuantity,
      moq: bom.moq,
      note,
      usingEstimatedRate
    })
  }

  return results
}

// ============ 5.3 LTB 最终备货测算 ============

export interface LTBCostPoint {
  quantity: number
  shortageRiskCost: number
  holdingCost: number
  totalCost: number
}

export interface LTBResult {
  materialCode: string
  materialName: string
  actualFailureRate: number
  cumulativeShipment: number
  ltbBaseShipment: number
  remainingWarrantyQuantity: number
  remainingWarrantyYears: number
  estimatedTotalConsumption: number
  currentAvailableStock: number
  inTransitStock: number
  shortageRiskCost: number
  holdingCost: number
  optimalQuantity: number
  finalSuggestedQuantity: number
  moq: number
  unitPrice: number
  note: string
  costCurve: LTBCostPoint[]
  usingEstimatedRate: boolean
}

/**
 * LTB最终备货测算
 * 固定计算逻辑：
 * - 基于产品真实消耗数据，按配置的拟合周期，使用5.0口径计算各物料实际故障率
 * - 拟合剩余保修周期内的总预估消耗量
 * - 原始LTB建议备货量 = 剩余保修周期总预估消耗量 - 现有在库库存 - 在途库存
 * - 缺货风险成本 = 缺货概率 × 预计缺货数量 × 单台缺货成本
 * - 呆滞成本 = 超额备货量 × 物料单价 × 呆滞年化成本率 × 剩余保修年限
 * - 最优备货量 = 使「缺货风险成本 + 呆滞成本」之和最小的备货量
 * - 最终建议备货量 = 在最优区间内满足MOQ要求
 */
export async function calculateLTB(
  productId: string,
  ltbEndDate: Date,
  plannedUnshippedQuantity: number = 0
): Promise<LTBResult[]> {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: { bomItems: true }
  })
  if (!product) throw new Error('产品不存在')

  const shortageUnitCost = await getConfig('shortage_unit_cost', 0)
  const stagnantCostRate = await getConfig('stagnant_annual_cost_rate', 0.1)
  const fitMonths = await getConfig('ltb_failure_rate_fit_months', 6)

  const cumulativeShipment = await getCumulativeShipment(productId)

  // LTB基础出货量 = 累计实际出货量 + 计划未出货量
  const ltbBaseShipment = cumulativeShipment + plannedUnshippedQuantity

  // 剩余在保量
  const remainingWarrantyQuantity = await getRemainingWarrantyQuantity(productId)

  // 剩余保修年限 = (LTB截止时间 - 当前时间) / 365.25
  const now = new Date()
  const remainingWarrantyYears = Math.max(0, (ltbEndDate.getTime() - now.getTime()) / (365.25 * 24 * 60 * 60 * 1000))

  const results: LTBResult[] = []

  for (const bom of product.bomItems) {
    // 计算物料实际故障率（5.0口径）
    const { rate: actualFailureRate, hasData } = await getMaterialFailureRate(productId, bom.materialCode)
    const usingEstimatedRate = !hasData

    // 数据不足时回退到BOM初始预估故障率
    const effectiveFailureRate = hasData ? actualFailureRate : bom.initialFailureRate

    // 获取库存
    const latestCheck = await prisma.inventoryCheck.findFirst({
      where: { productId, materialCode: bom.materialCode },
      orderBy: { checkDate: 'desc' }
    })

    let currentAvailableStock = 0
    let inTransitStock = 0
    if (latestCheck) {
      currentAvailableStock = latestCheck.availableQuantity
      inTransitStock = latestCheck.inTransitQuantity
    }

    // 剩余保修期预估总消耗量 = LTB基础出货量 × 单台用量 × 实际故障率 × 剩余保修年限/标准保修年限
    const estimatedTotalConsumption = ltbBaseShipment * bom.usagePerUnit * effectiveFailureRate * (remainingWarrantyYears / product.standardWarrantyYears)

    // 原始LTB建议备货量
    const rawLTBQuantity = estimatedTotalConsumption - currentAvailableStock - inTransitStock

    // 成本平衡优化：寻找缺货风险成本 + 呆滞成本之和最小的备货量
    let optimalQuantity = 0
    let minTotalCost = Infinity
    let bestShortageCost = 0
    let bestHoldingCost = 0

    // 生成成本曲线数据
    const costCurve: LTBCostPoint[] = []
    const maxQuantity = Math.max(Math.ceil(estimatedTotalConsumption * 1.5), bom.moq * 2)
    const step = Math.max(bom.moq, 1)

    for (let q = 0; q <= maxQuantity; q += step) {
      // 缺货概率简化：用正态近似
      const mean = estimatedTotalConsumption
      const std = mean * 0.3 // 标准差设为均值的30%
      let shortageProbability = 0
      if (mean > 0) {
        // P(X > q + currentStock + inTransit) 的近似
        const z = (q + currentAvailableStock + inTransitStock - mean) / std
        shortageProbability = z < 0 ? 1 : Math.max(0, Math.exp(-0.5 * z * z) / (z * Math.sqrt(2 * Math.PI)))
      }

      const expectedShortage = Math.max(0, mean - q - currentAvailableStock - inTransitStock)
      const shortageRiskCost = shortageProbability * expectedShortage * shortageUnitCost

      // 呆滞成本 = 超额备货量 × 物料单价 × 呆滞年化成本率 × 剩余保修年限
      const excessQuantity = Math.max(0, q + currentAvailableStock + inTransitStock - estimatedTotalConsumption)
      const holdingCost = excessQuantity * bom.unitPrice * stagnantCostRate * remainingWarrantyYears

      const totalCost = shortageRiskCost + holdingCost
      costCurve.push({ quantity: q, shortageRiskCost, holdingCost, totalCost })

      if (totalCost < minTotalCost) {
        minTotalCost = totalCost
        optimalQuantity = q
        bestShortageCost = shortageRiskCost
        bestHoldingCost = holdingCost
      }
    }

    // 最终建议备货量 = 在最优区间内满足MOQ要求
    let finalSuggestedQuantity = 0
    let note = ''
    if (optimalQuantity > 0) {
      finalSuggestedQuantity = Math.ceil(optimalQuantity / bom.moq) * bom.moq
    } else {
      finalSuggestedQuantity = 0
      note = '库存充足'
    }
    if (usingEstimatedRate) {
      note += (note ? '；' : '') + '实际数据不足，当前使用预估故障率'
    }

    results.push({
      materialCode: bom.materialCode,
      materialName: bom.materialName,
      actualFailureRate: effectiveFailureRate,
      cumulativeShipment,
      ltbBaseShipment,
      remainingWarrantyQuantity,
      remainingWarrantyYears,
      estimatedTotalConsumption,
      currentAvailableStock,
      inTransitStock,
      shortageRiskCost: bestShortageCost,
      holdingCost: bestHoldingCost,
      optimalQuantity,
      finalSuggestedQuantity,
      moq: bom.moq,
      unitPrice: bom.unitPrice,
      note,
      costCurve,
      usingEstimatedRate
    })
  }

  return results
}
