import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function generateTestData() {
  // 清空现有数据
  await prisma.auditLog.deleteMany()
  await prisma.backupRecord.deleteMany()
  await prisma.businessRule.deleteMany()
  await prisma.demandPlan.deleteMany()
  await prisma.productionCapacity.deleteMany()
  await prisma.planForecast.deleteMany()
  await prisma.productionPlan.deleteMany()
  await prisma.actualConsumption.deleteMany()
  await prisma.bOMItem.deleteMany()
  await prisma.product.deleteMany()
  await prisma.systemConfig.deleteMany()

  // 创建系统配置
  await prisma.systemConfig.create({
    data: {
      configKey: 'DEFAULT_CALCULATION_RULES',
      configValue: JSON.stringify({
        safetyFactor: 1.5,
        comprehensiveFactor: 1.2,
        abcFactorA: 1.0,
        abcFactorB: 1.1,
        abcFactorC: 1.2,
        minStockDays: 30,
        turnoverRateTarget: 4.0
      }),
      description: '默认的计算规则参数'
    }
  })

  // 创建产品
  const products = []
  const productSeries = ['D系列', 'E系列', 'F系列']
  const productStatuses = ['LAUNCHED' as const, 'LAUNCHED' as const, 'SUSPENDED' as const]

  for (let i = 1; i <= 15; i++) {
    const seriesIndex = i % 3
    const product = await prisma.product.create({
      data: {
        productCode: `P${String(i).padStart(4, '0')}`,
        productName: `${productSeries[seriesIndex]}3D打印机${i}`,
        productSeries: productSeries[seriesIndex],
        status: productStatuses[i % 3],
        initialStock: 100 + Math.floor(Math.random() * 200),
        createdBy: 'system'
      }
    })
    products.push(product)
  }

  // 创建BOM明细
  const partTypes = ['打印喷头', '加热床', '控制板', '电机', '传感器', '挤出机', '风扇', '丝杆', '皮带', '电源']
  const bomItems = []

  for (const product of products) {
    const bomCount = Math.floor(Math.random() * 8) + 5
    for (let i = 0; i < bomCount; i++) {
      const abcClass = i < bomCount * 0.2 ? 'A' : i < bomCount * 0.5 ? 'B' : 'C'
      const partCode = `${product.productCode}-PART${String(i + 1).padStart(3, '0')}`

      const bomItem = await prisma.bOMItem.create({
        data: {
          productId: product.id,
          partCode,
          partName: `${product.productName.split('3D')[0]}${partTypes[i % partTypes.length]}`,
          partSpecification: `SPEC-${partCode}`,
          abcClass,
          usagePerUnit: 1 + Math.floor(Math.random() * 3),
          supplier: `供应商${String.fromCharCode(65 + (i % 5))}`,
          initialLeadTime: Math.floor(Math.random() * 15) + 5,
          minLeadTime: Math.floor(Math.random() * 10) + 3,
          maxLeadTime: Math.floor(Math.random() * 20) + 10,
          initialForecast: Math.floor(Math.random() * 50) + 20,
          remarks: `${abcClass}类备件，${i % 3 === 0 ? '关键部件' : '常规部件'}`
        }
      })
      bomItems.push(bomItem)
    }
  }

  // 生成过去6个月的实际消耗数据
  const startDate = new Date()
  startDate.setMonth(startDate.getMonth() - 6)

  for (const bomItem of bomItems) {
    for (let i = 0; i < 6; i++) {
      const date = new Date(startDate)
      date.setMonth(date.getMonth() + i)

      let baseConsumption = bomItem.abcClass === 'A' ? 30 : bomItem.abcClass === 'B' ? 20 : 10
      const monthVariation = Math.random() * 10 - 5
      const actualConsumption = Math.max(0, Math.floor(baseConsumption + monthVariation))

      await prisma.actualConsumption.create({
        data: {
          bomId: bomItem.id,
          productId: bomItem.productId,
          partCode: bomItem.partCode,
          consumptionDate: date,
          consumptionQuantity: actualConsumption,
          remarks: `${bomItem.abcClass}类备件消耗`
        }
      })
    }
  }

  // 生成生产计划数据
  for (const product of products) {
    for (let i = 0; i < 6; i++) {
      const date = new Date(startDate)
      date.setMonth(date.getMonth() + i)

      const isLaunched = product.status === 'LAUNCHED'
      const production = isLaunched ? Math.floor(Math.random() * 50) + 20 : Math.floor(Math.random() * 10) + 5

      await prisma.productionPlan.create({
        data: {
          productId: product.id,
          planDate: date,
          planQuantity: production,
          remarks: product.status === 'SUSPENDED' ? '生产暂停' : '正常生产'
        }
      })
    }
  }

  // 生成计划预测数据（未来3个月）
  const planDate = new Date()
  planDate.setMonth(planDate.getMonth() + 1)

  for (const product of products) {
    if (product.status !== 'DISCONTINUED' && product.status !== 'ARCHIVED') {
      for (let i = 0; i < 3; i++) {
        const date = new Date(planDate)
        date.setMonth(date.getMonth() + i)

        const baseForecast = Math.floor(Math.random() * 40) + 20
        const variation = Math.floor(Math.random() * 20) - 10

        await prisma.planForecast.create({
          data: {
            productId: product.id,
            forecastDate: date,
            forecastValue: Math.max(0, baseForecast + variation),
            remarks: `${date.getFullYear()}年${date.getMonth() + 1}月预测`
          }
        })
      }
    }
  }

  // 生成产能信息数据
  const capacityDate = new Date()
  capacityDate.setMonth(capacityDate.getMonth() + 2)

  for (const product of products) {
    if (product.status === 'LAUNCHED') {
      const productBomItems = bomItems.filter(b => b.productId === product.id)
      if (productBomItems.length > 0) {
        const bomItem = productBomItems[0]
        await prisma.productionCapacity.create({
          data: {
            productId: product.id,
            partCode: bomItem.partCode,
            capacityDate,
            capacity: Math.floor(Math.random() * 60) + 40,
            remarks: '产能充足'
          }
        })
      }
    }
  }

  // 生成需求计划数据
  const planDate1 = new Date()
  planDate1.setMonth(planDate1.getMonth() + 1)

  for (const bomItem of bomItems.slice(0, 20)) {
    // 计划前预测
    const beforeForecast = Math.floor(Math.random() * 30) + 10
    await prisma.demandPlan.create({
      data: {
        bomId: bomItem.id,
        productId: bomItem.productId,
        partCode: bomItem.partCode,
        planType: 'BEFORE_FORECAST',
        planDate: planDate1,
        theoreticalDemand: beforeForecast,
        safetyStock: Math.floor(beforeForecast * 0.3),
        originalSuggestedQuantity: beforeForecast * 1.3,
        finalSuggestedQuantity: Math.ceil(beforeForecast * 1.3),
        remainingStock: Math.floor(Math.random() * 200) + 50,
        actualUsageRate: Math.random() * 0.5 + 0.5,
        createdBy: 'system'
      }
    })

    // 计划后预测
    const afterForecast = Math.floor(beforeForecast * (1 + Math.random() * 0.2))
    await prisma.demandPlan.create({
      data: {
        bomId: bomItem.id,
        productId: bomItem.productId,
        partCode: bomItem.partCode,
        planType: 'AFTER_FORECAST',
        planDate: planDate1,
        theoreticalDemand: afterForecast,
        safetyStock: Math.floor(afterForecast * 0.25),
        originalSuggestedQuantity: afterForecast * 1.25,
        finalSuggestedQuantity: Math.ceil(afterForecast * 1.25),
        inTransit: Math.floor(Math.random() * 20),
        forecastDemand: Math.floor(afterForecast * 0.9),
        reorderDemand: Math.floor(afterForecast * 0.4),
        isLowStock: Math.random() > 0.7,
        remainingStock: Math.floor(Math.random() * 200) + 50,
        actualUsageRate: Math.random() * 0.5 + 0.5,
        createdBy: 'system'
      }
    })
  }

  // 生成LTB尾件计划数据
  for (let i = 0; i < 5; i++) {
    const bomItem = bomItems[i]
    const totalLtbDemand = Math.floor(Math.random() * 50) + 20
    const unitPrice = 200 + Math.floor(Math.random() * 300)

    await prisma.demandPlan.create({
      data: {
        bomId: bomItem.id,
        productId: bomItem.productId,
        partCode: bomItem.partCode,
        planType: 'LTB',
        planDate: planDate1,
        ltbQuantity: totalLtbDemand,
        pendingShipments: Math.floor(totalLtbDemand * 0.3),
        shortageCost: Math.floor(totalLtbDemand * 0.1 * unitPrice),
        holdingCost: Math.floor(totalLtbDemand * 0.05 * unitPrice * 0.1),
        optimalQuantity: Math.floor(Math.sqrt(2 * totalLtbDemand * 100 / (unitPrice * 0.1))),
        finalSuggestedQuantity: Math.ceil(totalLtbDemand * 1.2),
        inTransit: Math.floor(Math.random() * 15),
        remainingStock: Math.floor(Math.random() * 200) + 50,
        actualUsageRate: Math.random() * 0.5 + 0.5,
        createdBy: 'system'
      }
    })
  }

  // 创建业务规则
  await prisma.businessRule.create({
    data: {
      ruleName: 'ABC分类规则v1.0',
      ruleType: 'ABC_CLASSIFICATION',
      ruleVersion: '1.0',
      ruleConfig: JSON.stringify({
        classA: { minPercent: 80, description: '高价值备件' },
        classB: { minPercent: 60, maxPercent: 80, description: '中价值备件' },
        classC: { maxPercent: 60, description: '低价值备件' }
      }),
      description: '基于累积百分比的ABC分类规则',
      createdBy: 'system'
    }
  })

  return {
    products: products.length,
    bomItems: bomItems.length
  }
}

generateTestData()
  .then(result => {
    console.log('✅ 测试数据生成完成！')
    console.log(`   - 产品数量: ${result.products}`)
    console.log(`   - BOM明细数量: ${result.bomItems}`)
  })
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect()
  })