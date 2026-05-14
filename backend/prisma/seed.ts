import { PrismaClient, ProductStatus, ABCClass, ConsumptionReason, PlanType, BackupType } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 开始生成测试数据...')

  // 清空已有数据（按依赖顺序）
  await prisma.auditLog.deleteMany()
  await prisma.demandPlan.deleteMany()
  await prisma.backupRecord.deleteMany()
  await prisma.inventoryCheck.deleteMany()
  await prisma.purchaseInbound.deleteMany()
  await prisma.consumption.deleteMany()
  await prisma.shipment.deleteMany()
  await prisma.bOMItem.deleteMany()
  await prisma.product.deleteMany()
  await prisma.user.deleteMany()
  await prisma.systemConfig.deleteMany()
  console.log('  已清空旧数据')

  // ========== 1. 用户（4个不同角色） ==========
  const admin = await prisma.user.create({
    data: { username: 'admin', password: 'admin123', email: 'admin@3d-planning.com', role: 'ADMIN' }
  })
  const operator = await prisma.user.create({
    data: { username: 'operator', password: 'operator123', email: 'operator@3d-planning.com', role: 'OPERATOR', isActive: true }
  })
  await prisma.user.create({
    data: { username: 'viewer', password: 'viewer123', email: 'viewer@3d-planning.com', role: 'VIEWER', isActive: true }
  })
  await prisma.user.create({
    data: { username: 'old_employee', password: 'old123', email: 'old@3d-planning.com', role: 'VIEWER', isActive: false }
  })
  console.log('  创建4个用户（管理员/操作员/只读/已禁用）')

  // ========== 2. 产品（7个覆盖全生命周期） ==========
  const products = [
    {
      productCode: '3D-PRO-001',
      productName: '智能扫描仪 Pro',
      productModel: 'SP-2000',
      launchDate: new Date('2024-01-15'),
      estimatedTotalShipment: 5000,
      estimatedDiscontinueDate: new Date('2027-01-15'),
      lastShipmentDate: new Date('2028-01-15'),
      standardWarrantyYears: 3,
      status: ProductStatus.ON_SALE,
      remarks: '主力在售产品'
    },
    {
      productCode: '3D-PRO-002',
      productName: '便携式扫描仪 Lite',
      productModel: 'SL-1000',
      launchDate: new Date('2023-06-01'),
      estimatedTotalShipment: 3000,
      estimatedDiscontinueDate: new Date('2025-12-31'),
      lastShipmentDate: new Date('2026-12-31'),
      standardWarrantyYears: 2,
      status: ProductStatus.DISCONTINUED,
      remarks: '已停产，进入LTB阶段'
    },
    {
      productCode: '3D-PRO-003',
      productName: '高精度扫描仪 Ultra',
      productModel: 'SU-3000',
      launchDate: new Date('2026-06-01'),
      estimatedTotalShipment: 8000,
      estimatedDiscontinueDate: new Date('2029-06-01'),
      lastShipmentDate: new Date('2030-06-01'),
      standardWarrantyYears: 3,
      status: ProductStatus.PRE_LAUNCH,
      remarks: '即将上市，需做首批备货'
    },
    {
      productCode: '3D-PRO-004',
      productName: '工业级3D扫描仪 Max',
      productModel: 'SM-5000',
      launchDate: new Date('2022-03-01'),
      estimatedTotalShipment: 2000,
      estimatedDiscontinueDate: new Date('2024-03-01'),
      lastShipmentDate: new Date('2025-03-01'),
      standardWarrantyYears: 5,
      status: ProductStatus.OUT_OF_WARRANTY,
      remarks: '已过保，不再提供免费维修备件'
    },
    {
      productCode: '3D-PRO-005',
      productName: '入门级扫描仪 Mini',
      productModel: 'SM-500',
      launchDate: new Date('2021-06-15'),
      estimatedTotalShipment: 10000,
      estimatedDiscontinueDate: new Date('2023-06-15'),
      lastShipmentDate: new Date('2024-06-15'),
      standardWarrantyYears: 1,
      status: ProductStatus.CLOSED,
      remarks: '已关停，无售后备件需求'
    },
    {
      productCode: '3D-PRO-006',
      productName: '无线扫描仪 Air',
      productModel: 'SA-1500',
      launchDate: new Date('2025-09-01'),
      estimatedTotalShipment: 6000,
      estimatedDiscontinueDate: new Date('2028-09-01'),
      lastShipmentDate: new Date('2029-09-01'),
      standardWarrantyYears: 2,
      status: ProductStatus.ON_SALE,
      remarks: '新款无线产品，出货量快速增长'
    },
    {
      productCode: '3D-PRO-007',
      productName: '手持式扫描仪 Go',
      productModel: 'SG-800',
      launchDate: new Date('2026-05-20'),
      estimatedTotalShipment: 12000,
      estimatedDiscontinueDate: new Date('2029-05-20'),
      lastShipmentDate: new Date('2030-05-20'),
      standardWarrantyYears: 2,
      status: ProductStatus.PRE_LAUNCH,
      remarks: '即将上市，轻量化设计，预计销量最高'
    },
  ]

  const createdProducts: any[] = []
  for (const p of products) {
    const prod = await prisma.product.create({
      data: { ...p, createdBy: admin.id }
    })
    createdProducts.push(prod)
  }
  const [productA, productB, productC, productD, productE, productF, productG] = createdProducts
  console.log(`  创建${createdProducts.length}个产品（覆盖全部5种状态）`)

  // ========== 3. BOM物料（35个物料） ==========
  const allMaterials = [
    // 产品A (8个)
    { productId: productA.id, materialCode: 'MAT-A001', materialName: '主控芯片', specification: 'ARM Cortex-M7', usagePerUnit: 1, leadTimeDays: 60, moq: 100, unitPrice: 85.0, initialFailureRate: 0.008, abcClass: ABCClass.A, substituteCode: null },
    { productId: productA.id, materialCode: 'MAT-A002', materialName: '激光模组', specification: 'Class-1 650nm', usagePerUnit: 1, leadTimeDays: 45, moq: 50, unitPrice: 120.0, initialFailureRate: 0.012, abcClass: ABCClass.A, substituteCode: null },
    { productId: productA.id, materialCode: 'MAT-A003', materialName: '步进电机', specification: 'NEMA-17 1.8°', usagePerUnit: 2, leadTimeDays: 30, moq: 200, unitPrice: 25.0, initialFailureRate: 0.015, abcClass: ABCClass.B, substituteCode: 'MAT-A003S' },
    { productId: productA.id, materialCode: 'MAT-A004', materialName: '驱动板', specification: 'DRV8825', usagePerUnit: 1, leadTimeDays: 21, moq: 100, unitPrice: 35.0, initialFailureRate: 0.010, abcClass: ABCClass.B, substituteCode: null },
    { productId: productA.id, materialCode: 'MAT-A005', materialName: '连接线束', specification: 'FPC 20Pin', usagePerUnit: 3, leadTimeDays: 14, moq: 500, unitPrice: 3.5, initialFailureRate: 0.020, abcClass: ABCClass.C, substituteCode: null },
    { productId: productA.id, materialCode: 'MAT-A006', materialName: '散热片', specification: '铝制 40x40mm', usagePerUnit: 2, leadTimeDays: 10, moq: 1000, unitPrice: 2.0, initialFailureRate: 0.005, abcClass: ABCClass.C, substituteCode: null },
    { productId: productA.id, materialCode: 'MAT-A007', materialName: '外壳组件', specification: 'ABS注塑', usagePerUnit: 1, leadTimeDays: 35, moq: 200, unitPrice: 45.0, initialFailureRate: 0.006, abcClass: ABCClass.B, substituteCode: null },
    { productId: productA.id, materialCode: 'MAT-A008', materialName: '电源模块', specification: '24V 5A', usagePerUnit: 1, leadTimeDays: 25, moq: 100, unitPrice: 65.0, initialFailureRate: 0.009, abcClass: ABCClass.A, substituteCode: 'MAT-A008S' },
    // 产品A 替代物料
    { productId: productA.id, materialCode: 'MAT-A003S', materialName: '步进电机(替代)', specification: 'NEMA-17 1.2°', usagePerUnit: 2, leadTimeDays: 35, moq: 150, unitPrice: 28.0, initialFailureRate: 0.012, abcClass: ABCClass.B, substituteCode: null },
    { productId: productA.id, materialCode: 'MAT-A008S', materialName: '电源模块(替代)', specification: '24V 6A', usagePerUnit: 1, leadTimeDays: 30, moq: 80, unitPrice: 72.0, initialFailureRate: 0.007, abcClass: ABCClass.A, substituteCode: null },

    // 产品B (4个)
    { productId: productB.id, materialCode: 'MAT-B001', materialName: '主控芯片', specification: 'ARM Cortex-M4', usagePerUnit: 1, leadTimeDays: 45, moq: 100, unitPrice: 45.0, initialFailureRate: 0.010, abcClass: ABCClass.A, substituteCode: null },
    { productId: productB.id, materialCode: 'MAT-B002', materialName: '激光模组', specification: 'Class-1 635nm', usagePerUnit: 1, leadTimeDays: 40, moq: 50, unitPrice: 80.0, initialFailureRate: 0.018, abcClass: ABCClass.A, substituteCode: null },
    { productId: productB.id, materialCode: 'MAT-B003', materialName: '连接线束', specification: 'FPC 16Pin', usagePerUnit: 2, leadTimeDays: 14, moq: 500, unitPrice: 2.8, initialFailureRate: 0.025, abcClass: ABCClass.C, substituteCode: null },
    { productId: productB.id, materialCode: 'MAT-B004', materialName: '外壳组件', specification: 'ABS注塑 小型', usagePerUnit: 1, leadTimeDays: 30, moq: 200, unitPrice: 30.0, initialFailureRate: 0.008, abcClass: ABCClass.B, substituteCode: null },

    // 产品C (6个)
    { productId: productC.id, materialCode: 'MAT-C001', materialName: '主控芯片', specification: 'ARM Cortex-M7 Pro', usagePerUnit: 1, leadTimeDays: 90, moq: 50, unitPrice: 150.0, initialFailureRate: 0.005, abcClass: ABCClass.A, substituteCode: null },
    { productId: productC.id, materialCode: 'MAT-C002', materialName: '激光模组', specification: 'Class-1 670nm', usagePerUnit: 1, leadTimeDays: 60, moq: 50, unitPrice: 200.0, initialFailureRate: 0.008, abcClass: ABCClass.A, substituteCode: null },
    { productId: productC.id, materialCode: 'MAT-C003', materialName: '精密步进电机', specification: 'NEMA-14 0.9°', usagePerUnit: 3, leadTimeDays: 45, moq: 100, unitPrice: 55.0, initialFailureRate: 0.010, abcClass: ABCClass.B, substituteCode: null },
    { productId: productC.id, materialCode: 'MAT-C004', materialName: 'FPGA模块', specification: 'XC7A35T', usagePerUnit: 1, leadTimeDays: 90, moq: 25, unitPrice: 180.0, initialFailureRate: 0.006, abcClass: ABCClass.A, substituteCode: null },
    { productId: productC.id, materialCode: 'MAT-C005', materialName: '连接线束', specification: 'FPC 30Pin', usagePerUnit: 4, leadTimeDays: 14, moq: 500, unitPrice: 4.5, initialFailureRate: 0.018, abcClass: ABCClass.C, substituteCode: null },
    { productId: productC.id, materialCode: 'MAT-C006', materialName: '钛合金外壳', specification: 'CNC加工', usagePerUnit: 1, leadTimeDays: 60, moq: 100, unitPrice: 280.0, initialFailureRate: 0.003, abcClass: ABCClass.B, substituteCode: null },

    // 产品D - 过保产品 (3个)
    { productId: productD.id, materialCode: 'MAT-D001', materialName: '主控芯片', specification: 'ARM Cortex-A72', usagePerUnit: 1, leadTimeDays: 60, moq: 50, unitPrice: 180.0, initialFailureRate: 0.006, abcClass: ABCClass.A, substituteCode: null },
    { productId: productD.id, materialCode: 'MAT-D002', materialName: '激光模组(工业级)', specification: 'Class-4 850nm', usagePerUnit: 2, leadTimeDays: 60, moq: 20, unitPrice: 350.0, initialFailureRate: 0.015, abcClass: ABCClass.A, substituteCode: null },
    { productId: productD.id, materialCode: 'MAT-D003', materialName: '散热模组', specification: '水冷 120mm', usagePerUnit: 1, leadTimeDays: 30, moq: 50, unitPrice: 95.0, initialFailureRate: 0.010, abcClass: ABCClass.B, substituteCode: null },

    // 产品E - 已关停 (2个)
    { productId: productE.id, materialCode: 'MAT-E001', materialName: '主控芯片', specification: 'ARM Cortex-M3', usagePerUnit: 1, leadTimeDays: 30, moq: 200, unitPrice: 25.0, initialFailureRate: 0.015, abcClass: ABCClass.A, substituteCode: null },
    { productId: productE.id, materialCode: 'MAT-E002', materialName: '基础激光头', specification: 'Class-1 650nm 低功率', usagePerUnit: 1, leadTimeDays: 20, moq: 300, unitPrice: 30.0, initialFailureRate: 0.025, abcClass: ABCClass.B, substituteCode: null },

    // 产品F - 新款在售 (5个)
    { productId: productF.id, materialCode: 'MAT-F001', materialName: '主控芯片', specification: 'ARM Cortex-M85', usagePerUnit: 1, leadTimeDays: 75, moq: 50, unitPrice: 110.0, initialFailureRate: 0.004, abcClass: ABCClass.A, substituteCode: null },
    { productId: productF.id, materialCode: 'MAT-F002', materialName: '无线模块', specification: 'WiFi6 BLE5.3', usagePerUnit: 1, leadTimeDays: 45, moq: 100, unitPrice: 45.0, initialFailureRate: 0.008, abcClass: ABCClass.A, substituteCode: null },
    { productId: productF.id, materialCode: 'MAT-F003', materialName: '锂电池组', specification: '7.4V 5000mAh', usagePerUnit: 1, leadTimeDays: 50, moq: 100, unitPrice: 88.0, initialFailureRate: 0.006, abcClass: ABCClass.A, substituteCode: null },
    { productId: productF.id, materialCode: 'MAT-F004', materialName: '天线模组', specification: '双频 2.4G/5G', usagePerUnit: 2, leadTimeDays: 21, moq: 200, unitPrice: 8.5, initialFailureRate: 0.012, abcClass: ABCClass.C, substituteCode: null },
    { productId: productF.id, materialCode: 'MAT-F005', materialName: '外壳组件', specification: 'PC+ABS 白色', usagePerUnit: 1, leadTimeDays: 35, moq: 200, unitPrice: 38.0, initialFailureRate: 0.005, abcClass: ABCClass.B, substituteCode: null },

    // 产品G - 预上市 (5个)
    { productId: productG.id, materialCode: 'MAT-G001', materialName: '主控芯片', specification: 'AI加速 NPU 6TOPS', usagePerUnit: 1, leadTimeDays: 90, moq: 100, unitPrice: 220.0, initialFailureRate: 0.003, abcClass: ABCClass.A, substituteCode: null },
    { productId: productG.id, materialCode: 'MAT-G002', materialName: '微型激光模组', specification: 'Class-1 638nm MEMS', usagePerUnit: 1, leadTimeDays: 60, moq: 100, unitPrice: 160.0, initialFailureRate: 0.006, abcClass: ABCClass.A, substituteCode: null },
    { productId: productG.id, materialCode: 'MAT-G003', materialName: 'IMU传感器', specification: '6轴 BMI323', usagePerUnit: 1, leadTimeDays: 30, moq: 200, unitPrice: 12.0, initialFailureRate: 0.010, abcClass: ABCClass.C, substituteCode: null },
    { productId: productG.id, materialCode: 'MAT-G004', materialName: '轻量化外壳', specification: '镁合金 压铸', usagePerUnit: 1, leadTimeDays: 45, moq: 200, unitPrice: 72.0, initialFailureRate: 0.004, abcClass: ABCClass.B, substituteCode: null },
    { productId: productG.id, materialCode: 'MAT-G005', materialName: '触控屏模组', specification: '3.5寸 IPS 480x320', usagePerUnit: 1, leadTimeDays: 50, moq: 100, unitPrice: 55.0, initialFailureRate: 0.008, abcClass: ABCClass.B, substituteCode: null },
  ]

  for (const m of allMaterials) {
    await prisma.bOMItem.create({ data: m })
  }
  console.log(`  创建${allMaterials.length}个BOM物料`)

  // ========== 4. 出货数据（大量历史数据） ==========
  interface ShipmentDef { productId: string; year: number; month: number; qty: number }

  const shipmentDefs: ShipmentDef[] = [
    // 产品A: 2024-01 ~ 2026-04 逐月出货
    ...[2024, 2025, 2026].flatMap(year =>
      Array.from({ length: year === 2026 ? 4 : 12 }, (_, i) => {
        const month = i + 1
        // 模拟生命周期曲线：2024初增长→高峰→2025下半年下降
        let base: number
        if (year === 2024) base = month <= 3 ? 150 + month * 50 : 250 + (month - 3) * 30
        else if (year === 2025) base = Math.max(50, 400 - month * 25)
        else base = Math.max(20, 60 - month * 10)
        // 加入随机波动
        const variance = Math.round((Math.random() - 0.5) * 60)
        return { productId: productA.id, year, month, qty: Math.max(10, base + variance) }
      })
    ).flat(),

    // 产品B: 2023-06 ~ 2025-12 逐月出货（已停产）
    ...[2023, 2024, 2025].flatMap(year => {
      const months = year === 2023 ? Array.from({ length: 7 }, (_, i) => i + 6) :
                     year === 2025 ? Array.from({ length: 12 }, (_, i) => i + 1) :
                     Array.from({ length: 12 }, (_, i) => i + 1)
      return months.map(month => {
        let base: number
        if (year === 2023) base = 150 + (month - 6) * 40
        else if (year === 2024) base = Math.max(60, 350 - month * 18)
        else base = Math.max(10, 120 - month * 8)
        const variance = Math.round((Math.random() - 0.5) * 40)
        return { productId: productB.id, year, month, qty: Math.max(5, base + variance) }
      })
    }).flat(),

    // 产品D（过保）: 2022-03 ~ 2025-02
    ...[2022, 2023, 2024, 2025].flatMap(year => {
      const months = year === 2022 ? Array.from({ length: 10 }, (_, i) => i + 3) :
                     year === 2025 ? [1, 2] :
                     Array.from({ length: 12 }, (_, i) => i + 1)
      return months.map(month => {
        const base = Math.max(5, 80 - month * 3 - (year - 2022) * 15)
        const variance = Math.round((Math.random() - 0.5) * 20)
        return { productId: productD.id, year, month, qty: Math.max(3, base + variance) }
      })
    }).flat(),

    // 产品E（关停）: 2021-06 ~ 2024-06
    ...[2021, 2022, 2023, 2024].flatMap(year => {
      const months = year === 2021 ? Array.from({ length: 7 }, (_, i) => i + 6) :
                     year === 2024 ? Array.from({ length: 6 }, (_, i) => i + 1) :
                     Array.from({ length: 12 }, (_, i) => i + 1)
      return months.map(month => {
        const base = Math.max(5, 200 - month * 8 - (year - 2021) * 25)
        const variance = Math.round((Math.random() - 0.5) * 30)
        return { productId: productE.id, year, month, qty: Math.max(5, base + variance) }
      })
    }).flat(),

    // 产品F（新款在售）: 2025-09 ~ 2026-04
    ...[2025, 2026].flatMap(year => {
      const months = year === 2025 ? Array.from({ length: 4 }, (_, i) => i + 9) :
                     Array.from({ length: 4 }, (_, i) => i + 1)
      return months.map(month => {
        const base = year === 2025 ? 80 + (month - 9) * 40 : 200 + month * 30
        const variance = Math.round((Math.random() - 0.5) * 50)
        return { productId: productF.id, year, month, qty: Math.max(10, base + variance) }
      })
    }).flat(),
  ]

  for (const s of shipmentDefs) {
    await prisma.shipment.create({
      data: {
        productId: s.productId,
        shipmentDate: new Date(`${s.year}-${String(s.month).padStart(2, '0')}-15`),
        shipmentQuantity: s.qty,
        remarks: Math.random() < 0.1 ? '加急出货' : undefined
      }
    })
  }
  console.log(`  创建${shipmentDefs.length}条出货记录`)

  // ========== 5. 消耗数据（24个月历史 + 异常数据） ==========
  function generateConsumption(
    productId: string,
    materials: { code: string; baseQty: number; usagePerUnit: number }[],
    startYear: number, startMonth: number, months: number
  ) {
    const records: any[] = []
    for (let i = 0; i < months; i++) {
      const m = startMonth + i
      const year = startYear + Math.floor((m - 1) / 12)
      const month = ((m - 1) % 12) + 1
      const dateStr = `${year}-${String(month).padStart(2, '0')}-10`

      for (const mat of materials) {
        // 随时间推移，消耗量趋势跟随出货量变化
        const trendFactor = 1 + Math.sin(i / months * Math.PI) * 0.3
        const qty = Math.round(mat.baseQty * mat.usagePerUnit * trendFactor * (0.8 + Math.random() * 0.4))
        const reason = Math.random() < 0.15 ? ConsumptionReason.DEFECTIVE :
                       Math.random() < 0.05 ? ConsumptionReason.OTHER :
                       ConsumptionReason.NORMAL_REPAIR

        records.push({
          productId,
          materialCode: mat.code,
          consumptionDate: new Date(dateStr),
          consumptionQuantity: Math.max(1, qty),
          consumptionReason: reason,
          isAbnormal: Math.random() < 0.03,
          remarks: Math.random() < 0.05 ? '异常波动' : undefined
        })
      }
    }
    return records
  }

  const consMatA = [
    { code: 'MAT-A001', baseQty: 3, usagePerUnit: 1 },
    { code: 'MAT-A002', baseQty: 5, usagePerUnit: 1 },
    { code: 'MAT-A003', baseQty: 6, usagePerUnit: 2 },
    { code: 'MAT-A004', baseQty: 4, usagePerUnit: 1 },
    { code: 'MAT-A005', baseQty: 6, usagePerUnit: 3 },
    { code: 'MAT-A006', baseQty: 4, usagePerUnit: 2 },
    { code: 'MAT-A007', baseQty: 2, usagePerUnit: 1 },
    { code: 'MAT-A008', baseQty: 3, usagePerUnit: 1 },
  ]
  const consMatB = [
    { code: 'MAT-B001', baseQty: 3, usagePerUnit: 1 },
    { code: 'MAT-B002', baseQty: 6, usagePerUnit: 1 },
    { code: 'MAT-B003', baseQty: 5, usagePerUnit: 2 },
    { code: 'MAT-B004', baseQty: 2, usagePerUnit: 1 },
  ]
  const consMatD = [
    { code: 'MAT-D001', baseQty: 2, usagePerUnit: 1 },
    { code: 'MAT-D002', baseQty: 1, usagePerUnit: 2 },
    { code: 'MAT-D003', baseQty: 2, usagePerUnit: 1 },
  ]
  const consMatE = [
    { code: 'MAT-E001', baseQty: 2, usagePerUnit: 1 },
    { code: 'MAT-E002', baseQty: 3, usagePerUnit: 1 },
  ]
  const consMatF = [
    { code: 'MAT-F001', baseQty: 2, usagePerUnit: 1 },
    { code: 'MAT-F002', baseQty: 3, usagePerUnit: 1 },
    { code: 'MAT-F003', baseQty: 1, usagePerUnit: 1 },
    { code: 'MAT-F004', baseQty: 2, usagePerUnit: 2 },
    { code: 'MAT-F005', baseQty: 1, usagePerUnit: 1 },
  ]

  const allConsumptions = [
    ...generateConsumption(productA.id, consMatA, 2024, 5, 24),
    ...generateConsumption(productB.id, consMatB, 2023, 8, 22),
    ...generateConsumption(productD.id, consMatD, 2022, 5, 24),
    ...generateConsumption(productE.id, consMatE, 2021, 8, 24),
    ...generateConsumption(productF.id, consMatF, 2025, 10, 7),
  ]

  // 批量插入消耗数据（分小批次防止单条过大）
  const BATCH_SIZE = 100
  for (let i = 0; i < allConsumptions.length; i += BATCH_SIZE) {
    const batch = allConsumptions.slice(i, i + BATCH_SIZE)
    await prisma.consumption.createMany({ data: batch })
  }
  // 额外创建一些明显的异常数据
  const spikeConsumptions = [
    { productId: productA.id, materialCode: 'MAT-A001', consumptionDate: new Date('2025-11-10'), consumptionQuantity: 50, consumptionReason: ConsumptionReason.DEFECTIVE, isAbnormal: true, remarks: '批次缺陷导致消耗量异常激增' },
    { productId: productA.id, materialCode: 'MAT-A005', consumptionDate: new Date('2026-01-15'), consumptionQuantity: 80, consumptionReason: ConsumptionReason.OTHER, isAbnormal: true, remarks: '产线问题导致大批量替换' },
    { productId: productB.id, materialCode: 'MAT-B002', consumptionDate: new Date('2025-06-20'), consumptionQuantity: 30, consumptionReason: ConsumptionReason.DEFECTIVE, isAbnormal: true, remarks: '供应商来料不良' },
  ]
  for (const c of spikeConsumptions) {
    await prisma.consumption.create({ data: { ...c, productId: c.productId } })
  }
  console.log(`  创建${allConsumptions.length + spikeConsumptions.length}条消耗记录（含${spikeConsumptions.length}条特殊异常标记）`)

  // ========== 6. 采购入库数据（含在途） ==========
  const purchaseRecords = [
    // 产品A
    { productId: productA.id, materialCode: 'MAT-A001', date: '2025-01-10', qty: 80, po: 'PO-2025-001' },
    { productId: productA.id, materialCode: 'MAT-A001', date: '2025-04-15', qty: 60, po: 'PO-2025-007' },
    { productId: productA.id, materialCode: 'MAT-A001', date: '2025-07-20', qty: 50, po: 'PO-2025-013' },
    { productId: productA.id, materialCode: 'MAT-A002', date: '2025-02-05', qty: 40, po: 'PO-2025-002' },
    { productId: productA.id, materialCode: 'MAT-A002', date: '2025-06-18', qty: 35, po: 'PO-2025-008' },
    { productId: productA.id, materialCode: 'MAT-A002', date: '2025-11-12', qty: 30, po: 'PO-2025-014' },
    { productId: productA.id, materialCode: 'MAT-A003', date: '2025-03-20', qty: 200, po: 'PO-2025-003' },
    { productId: productA.id, materialCode: 'MAT-A003', date: '2025-09-05', qty: 180, po: 'PO-2025-009' },
    { productId: productA.id, materialCode: 'MAT-A004', date: '2025-01-25', qty: 100, po: 'PO-2025-004' },
    { productId: productA.id, materialCode: 'MAT-A004', date: '2025-08-01', qty: 80, po: 'PO-2025-010' },
    { productId: productA.id, materialCode: 'MAT-A005', date: '2025-04-10', qty: 500, po: 'PO-2025-005' },
    { productId: productA.id, materialCode: 'MAT-A005', date: '2025-12-10', qty: 400, po: 'PO-2025-015' },
    { productId: productA.id, materialCode: 'MAT-A007', date: '2025-05-15', qty: 60, po: 'PO-2025-006' },
    { productId: productA.id, materialCode: 'MAT-A008', date: '2025-03-10', qty: 50, po: 'PO-2025-011' },
    { productId: productA.id, materialCode: 'MAT-A008', date: '2025-10-25', qty: 40, po: 'PO-2025-016' },
    // 产品A 在途（已下单未到货）
    { productId: productA.id, materialCode: 'MAT-A001', date: '2026-04-01', qty: 50, po: 'PO-2026-001', expected: '2026-05-20' },
    { productId: productA.id, materialCode: 'MAT-A002', date: '2026-03-25', qty: 40, po: 'PO-2026-002', expected: '2026-05-10' },
    { productId: productA.id, materialCode: 'MAT-A008', date: '2026-04-10', qty: 30, po: 'PO-2026-003', expected: '2026-05-25' },
    // 产品B
    { productId: productB.id, materialCode: 'MAT-B001', date: '2025-03-15', qty: 60, po: 'PO-2025-020' },
    { productId: productB.id, materialCode: 'MAT-B001', date: '2025-08-15', qty: 50, po: 'PO-2025-025' },
    { productId: productB.id, materialCode: 'MAT-B002', date: '2025-04-10', qty: 40, po: 'PO-2025-021' },
    { productId: productB.id, materialCode: 'MAT-B002', date: '2025-09-10', qty: 30, po: 'PO-2025-026' },
    { productId: productB.id, materialCode: 'MAT-B003', date: '2025-05-05', qty: 200, po: 'PO-2025-022' },
    { productId: productB.id, materialCode: 'MAT-B004', date: '2025-06-20', qty: 30, po: 'PO-2025-023' },
    // 产品F（新款）
    { productId: productF.id, materialCode: 'MAT-F001', date: '2025-10-01', qty: 30, po: 'PO-2025-030' },
    { productId: productF.id, materialCode: 'MAT-F002', date: '2025-10-15', qty: 50, po: 'PO-2025-031' },
    { productId: productF.id, materialCode: 'MAT-F003', date: '2025-11-01', qty: 40, po: 'PO-2025-032' },
    { productId: productF.id, materialCode: 'MAT-F004', date: '2025-12-05', qty: 200, po: 'PO-2025-033' },
    { productId: productF.id, materialCode: 'MAT-F005', date: '2026-01-10', qty: 50, po: 'PO-2026-010' },
    // 产品F 在途
    { productId: productF.id, materialCode: 'MAT-F001', date: '2026-04-05', qty: 40, po: 'PO-2026-011', expected: '2026-05-30' },
    { productId: productF.id, materialCode: 'MAT-F002', date: '2026-04-12', qty: 60, po: 'PO-2026-012', expected: '2026-05-15' },
  ]

  for (const p of purchaseRecords) {
    await prisma.purchaseInbound.create({
      data: {
        productId: p.productId,
        materialCode: p.materialCode,
        inboundDate: new Date(p.date),
        inboundQuantity: p.qty,
        purchaseOrderNo: p.po,
        expectedArrivalDate: (p as any).expected || null
      }
    })
  }
  console.log(`  创建${purchaseRecords.length}条采购入库记录（含${purchaseRecords.filter(p => (p as any).expected).length}条在途）`)

  // ========== 7. 库存盘点数据（多时间点，展示趋势） ==========
  const inventoryDates = ['2025-06-20', '2025-09-20', '2025-12-20', '2026-03-20']
  const inventoryData: any[] = []

  // 产品A 各物料各时间点库存（模拟逐渐消耗的趋势）
  const invMatA = [
    { code: 'MAT-A001', base: 30, trend: -2 },
    { code: 'MAT-A002', base: 20, trend: -3 },
    { code: 'MAT-A003', base: 80, trend: -10 },
    { code: 'MAT-A004', base: 40, trend: -5 },
    { code: 'MAT-A005', base: 250, trend: -30 },
    { code: 'MAT-A006', base: 300, trend: -25 },
    { code: 'MAT-A007', base: 30, trend: -5 },
    { code: 'MAT-A008', base: 25, trend: -3 },
  ]
  for (const mat of invMatA) {
    inventoryDates.forEach((date, idx) => {
      const avail = Math.max(0, mat.base + mat.trend * idx + Math.round((Math.random() - 0.5) * 10))
      const inTransit = idx === 3 ? Math.round(Math.random() * 20) + 5 : 0
      inventoryData.push({ productId: productA.id, materialCode: mat.code, date, available: avail, inTransit })
    })
  }

  // 产品B 各物料各时间点库存
  const invMatB = [
    { code: 'MAT-B001', base: 20, trend: -3 },
    { code: 'MAT-B002', base: 15, trend: -4 },
    { code: 'MAT-B003', base: 120, trend: -20 },
    { code: 'MAT-B004', base: 20, trend: -4 },
  ]
  for (const mat of invMatB) {
    inventoryDates.forEach((date, idx) => {
      const avail = Math.max(0, mat.base + mat.trend * idx + Math.round((Math.random() - 0.5) * 8))
      inventoryData.push({ productId: productB.id, materialCode: mat.code, date, available: avail, inTransit: 0 })
    })
  }

  // 产品F 各物料库存（较新，库存较充足）
  const invMatF = [
    { code: 'MAT-F001', base: 25, trend: -1 },
    { code: 'MAT-F002', base: 40, trend: -2 },
    { code: 'MAT-F003', base: 35, trend: -2 },
    { code: 'MAT-F004', base: 180, trend: -10 },
    { code: 'MAT-F005', base: 45, trend: -3 },
  ]
  for (const mat of invMatF) {
    inventoryDates.forEach((date, idx) => {
      const avail = Math.max(5, mat.base + mat.trend * idx + Math.round((Math.random() - 0.5) * 8))
      const inTransit = idx >= 2 ? Math.round(Math.random() * 15) + 5 : 0
      inventoryData.push({ productId: productF.id, materialCode: mat.code, date, available: avail, inTransit })
    })
  }

  for (const inv of inventoryData) {
    await prisma.inventoryCheck.create({
      data: {
        productId: inv.productId,
        materialCode: inv.materialCode,
        checkDate: new Date(inv.date),
        availableQuantity: inv.available,
        inTransitQuantity: inv.inTransit
      }
    })
  }
  console.log(`  创建${inventoryData.length}条库存盘点记录（4个时间点）`)

  // ========== 8. 需求计划数据（预计算结果用于展示） ==========
  const demandPlans = [
    // 产品A - 上市后滚动补货（在售产品主数据）
    { productId: productA.id, materialCode: 'MAT-A001', planType: PlanType.AFTER_LAUNCH, planDate: new Date('2026-04-01'),
      currentAvailableStock: 15, inTransitStock: 20, safetyStockLevel: 24, warningLine: 36, minimumLine: 19,
      estimatedDailyConsumption: 0.1, estimatedMonthlyConsumption: 3.2,
      isBelowWarningLine: true, isBelowMinimumLine: true,
      originalReorderQuantity: 36, finalReorderQuantity: 100,
      baseDemand: 0, safetyStock: 0, originalSuggestedQuantity: 0, finalSuggestedQuantity: 0,
      createdBy: admin.id, remarks: '库存已低于最低线，建议紧急补货' },
    { productId: productA.id, materialCode: 'MAT-A002', planType: PlanType.AFTER_LAUNCH, planDate: new Date('2026-04-01'),
      currentAvailableStock: 8, inTransitStock: 10, safetyStockLevel: 30, warningLine: 45, minimumLine: 24,
      estimatedDailyConsumption: 0.18, estimatedMonthlyConsumption: 5.4,
      isBelowWarningLine: true, isBelowMinimumLine: true,
      originalReorderQuantity: 54, finalReorderQuantity: 100,
      baseDemand: 0, safetyStock: 0, originalSuggestedQuantity: 0, finalSuggestedQuantity: 0,
      createdBy: admin.id, remarks: '激光模组消耗量大，需确保供应' },
    { productId: productA.id, materialCode: 'MAT-A005', planType: PlanType.AFTER_LAUNCH, planDate: new Date('2026-04-01'),
      currentAvailableStock: 120, inTransitStock: 0, safetyStockLevel: 150, warningLine: 225, minimumLine: 120,
      estimatedDailyConsumption: 0.6, estimatedMonthlyConsumption: 18,
      isBelowWarningLine: true, isBelowMinimumLine: false,
      originalReorderQuantity: 200, finalReorderQuantity: 500,
      baseDemand: 0, safetyStock: 0, originalSuggestedQuantity: 0, finalSuggestedQuantity: 0,
      createdBy: admin.id, remarks: 'C类物料，MOQ较高' },
    { productId: productA.id, materialCode: 'MAT-A003', planType: PlanType.AFTER_LAUNCH, planDate: new Date('2026-04-01'),
      currentAvailableStock: 45, inTransitStock: 0, safetyStockLevel: 50, warningLine: 75, minimumLine: 40,
      estimatedDailyConsumption: 0.4, estimatedMonthlyConsumption: 12,
      isBelowWarningLine: true, isBelowMinimumLine: false,
      originalReorderQuantity: 100, finalReorderQuantity: 200,
      baseDemand: 0, safetyStock: 0, originalSuggestedQuantity: 0, finalSuggestedQuantity: 0,
      createdBy: admin.id },
    // 产品B - LTB最终备货
    { productId: productB.id, materialCode: 'MAT-B001', planType: PlanType.LTB, planDate: new Date('2026-01-15'),
      baseDemand: 0, safetyStock: 0, originalSuggestedQuantity: 0, finalSuggestedQuantity: 0,
      currentAvailableStock: 10, inTransitStock: 0, safetyStockLevel: 0, warningLine: 0, minimumLine: 0,
      estimatedDailyConsumption: 0, estimatedMonthlyConsumption: 0,
      isBelowWarningLine: false, isBelowMinimumLine: false,
      originalReorderQuantity: 0, finalReorderQuantity: 0,
      ltbBaseShipment: 2800, remainingWarrantyQuantity: 200, remainingWarrantyYears: 1,
      actualFailureRate: 0.012, estimatedTotalConsumption: 50,
      shortageRiskCost: 25000, holdingCost: 3375, optimalQuantity: 85,
      createdBy: admin.id, remarks: '该产品已停产，建议按LTB方案备货' },
    { productId: productB.id, materialCode: 'MAT-B002', planType: PlanType.LTB, planDate: new Date('2026-01-15'),
      baseDemand: 0, safetyStock: 0, originalSuggestedQuantity: 0, finalSuggestedQuantity: 0,
      currentAvailableStock: 5, inTransitStock: 0, safetyStockLevel: 0, warningLine: 0, minimumLine: 0,
      estimatedDailyConsumption: 0, estimatedMonthlyConsumption: 0,
      isBelowWarningLine: false, isBelowMinimumLine: false,
      originalReorderQuantity: 0, finalReorderQuantity: 0,
      ltbBaseShipment: 2800, remainingWarrantyQuantity: 200, remainingWarrantyYears: 1,
      actualFailureRate: 0.018, estimatedTotalConsumption: 72,
      shortageRiskCost: 36000, holdingCost: 5400, optimalQuantity: 120,
      createdBy: admin.id },
    // 产品C - 上市前首批备货
    { productId: productC.id, materialCode: 'MAT-C001', planType: PlanType.BEFORE_LAUNCH, planDate: new Date('2026-05-01'),
      baseDemand: 200, safetyStock: 30, originalSuggestedQuantity: 230, finalSuggestedQuantity: 250,
      currentAvailableStock: 0, inTransitStock: 0, safetyStockLevel: 0, warningLine: 0, minimumLine: 0,
      estimatedDailyConsumption: 0, estimatedMonthlyConsumption: 0,
      isBelowWarningLine: false, isBelowMinimumLine: false,
      originalReorderQuantity: 0, finalReorderQuantity: 0,
      createdBy: admin.id, remarks: '首批备货，按预计出货量5%预估' },
    { productId: productC.id, materialCode: 'MAT-C002', planType: PlanType.BEFORE_LAUNCH, planDate: new Date('2026-05-01'),
      baseDemand: 200, safetyStock: 30, originalSuggestedQuantity: 230, finalSuggestedQuantity: 200,
      currentAvailableStock: 0, inTransitStock: 0, safetyStockLevel: 0, warningLine: 0, minimumLine: 0,
      estimatedDailyConsumption: 0, estimatedMonthlyConsumption: 0,
      isBelowWarningLine: false, isBelowMinimumLine: false,
      originalReorderQuantity: 0, finalReorderQuantity: 0,
      createdBy: admin.id },
    // 产品F - 上市后滚动补货
    { productId: productF.id, materialCode: 'MAT-F001', planType: PlanType.AFTER_LAUNCH, planDate: new Date('2026-04-15'),
      currentAvailableStock: 18, inTransitStock: 20, safetyStockLevel: 25, warningLine: 38, minimumLine: 20,
      estimatedDailyConsumption: 0.08, estimatedMonthlyConsumption: 2.5,
      isBelowWarningLine: true, isBelowMinimumLine: false,
      originalReorderQuantity: 28, finalReorderQuantity: 50,
      baseDemand: 0, safetyStock: 0, originalSuggestedQuantity: 0, finalSuggestedQuantity: 0,
      createdBy: admin.id, remarks: '新款产品，出货量快速增长中' },
    { productId: productF.id, materialCode: 'MAT-F002', planType: PlanType.AFTER_LAUNCH, planDate: new Date('2026-04-15'),
      currentAvailableStock: 25, inTransitStock: 30, safetyStockLevel: 30, warningLine: 45, minimumLine: 24,
      estimatedDailyConsumption: 0.1, estimatedMonthlyConsumption: 3.0,
      isBelowWarningLine: true, isBelowMinimumLine: false,
      originalReorderQuantity: 35, finalReorderQuantity: 100,
      baseDemand: 0, safetyStock: 0, originalSuggestedQuantity: 0, finalSuggestedQuantity: 0,
      createdBy: admin.id },
    // 产品G - 上市前首批备货
    { productId: productG.id, materialCode: 'MAT-G001', planType: PlanType.BEFORE_LAUNCH, planDate: new Date('2026-05-01'),
      baseDemand: 300, safetyStock: 45, originalSuggestedQuantity: 345, finalSuggestedQuantity: 400,
      currentAvailableStock: 0, inTransitStock: 0, safetyStockLevel: 0, warningLine: 0, minimumLine: 0,
      estimatedDailyConsumption: 0, estimatedMonthlyConsumption: 0,
      isBelowWarningLine: false, isBelowMinimumLine: false,
      originalReorderQuantity: 0, finalReorderQuantity: 0,
      createdBy: admin.id, remarks: '旗舰产品，首批备货量较高' },
    { productId: productG.id, materialCode: 'MAT-G002', planType: PlanType.BEFORE_LAUNCH, planDate: new Date('2026-05-01'),
      baseDemand: 300, safetyStock: 45, originalSuggestedQuantity: 345, finalSuggestedQuantity: 300,
      currentAvailableStock: 0, inTransitStock: 0, safetyStockLevel: 0, warningLine: 0, minimumLine: 0,
      estimatedDailyConsumption: 0, estimatedMonthlyConsumption: 0,
      isBelowWarningLine: false, isBelowMinimumLine: false,
      originalReorderQuantity: 0, finalReorderQuantity: 0,
      createdBy: admin.id },
  ]

  for (const plan of demandPlans) {
    await prisma.demandPlan.create({ data: plan })
  }
  console.log(`  创建${demandPlans.length}条需求计划记录（覆盖3种计划类型）`)

  // ========== 9. 系统配置 ==========
  const configs = [
    { configKey: 'safety_stock_factor', configValue: '1.5', description: '安全库存系数', category: '通用计算参数' },
    { configKey: 'warning_line_multiplier', configValue: '1.5', description: '库存预警线倍数（倍安全库存）', category: '通用计算参数' },
    { configKey: 'minimum_line_multiplier', configValue: '0.8', description: '最低库存线倍数（倍安全库存）', category: '通用计算参数' },
    { configKey: 'stagnant_days_threshold', configValue: '180', description: '呆滞物料判定天数', category: '通用计算参数' },
    { configKey: 'shortage_unit_cost', configValue: '500', description: '缺货单位成本（元）', category: '通用计算参数' },
    { configKey: 'stagnant_annual_cost_rate', configValue: '0.15', description: '呆滞物料年化成本率', category: '通用计算参数' },
    { configKey: 'consumption_fit_months', configValue: '6', description: '消耗数据拟合月数N', category: '通用计算参数' },
    { configKey: 'ltb_warranty_years', configValue: '1', description: '产品标准保修年限', category: 'LTB专用参数' },
    { configKey: 'ltb_failure_rate_fit_months', configValue: '6', description: '故障率拟合周期（月）', category: 'LTB专用参数' },
    { configKey: 'abc_a_price_threshold', configValue: '80', description: 'A类物料单价下限（元）', category: 'ABC分类阈值' },
    { configKey: 'abc_c_price_threshold', configValue: '20', description: 'C类物料单价上限（元）', category: 'ABC分类阈值' },
    { configKey: 'abc_a_safety_multiplier', configValue: '1.5', description: 'A类安全库存倍率', category: 'ABC备货倍率' },
    { configKey: 'abc_b_safety_multiplier', configValue: '1.2', description: 'B类安全库存倍率', category: 'ABC备货倍率' },
    { configKey: 'abc_c_safety_multiplier', configValue: '1.0', description: 'C类安全库存倍率', category: 'ABC备货倍率' },
  ]

  for (const c of configs) {
    await prisma.systemConfig.upsert({
      where: { configKey: c.configKey },
      update: { configValue: c.configValue },
      create: c
    })
  }
  console.log('  初始化系统配置（14项）')

  // ========== 10. 审计日志 ==========
  const auditActions = [
    { userId: admin.id, action: 'CREATE', entity: 'Product', entityId: productA.id, oldValues: null, newValues: JSON.stringify({ productCode: '3D-PRO-001', productName: '智能扫描仪 Pro' }), details: '创建产品' },
    { userId: admin.id, action: 'CREATE', entity: 'Product', entityId: productB.id, oldValues: null, newValues: JSON.stringify({ productCode: '3D-PRO-002', productName: '便携式扫描仪 Lite' }), details: '创建产品' },
    { userId: admin.id, action: 'IMPORT', entity: 'BOMItem', entityId: null, oldValues: null, newValues: null, details: '批量导入BOM物料数据（18条）' },
    { userId: admin.id, action: 'IMPORT', entity: 'Consumption', entityId: null, oldValues: null, newValues: null, details: '导入物料消耗数据（2025年4月）' },
    { userId: operator.id, action: 'IMPORT', entity: 'Shipment', entityId: null, oldValues: null, newValues: null, details: '导入出货数据' },
    { userId: admin.id, action: 'CALCULATE', entity: 'DemandPlan', entityId: null, oldValues: null, newValues: null, details: '执行需求计划计算（产品A）' },
    { userId: admin.id, action: 'ADJUST', entity: 'DemandPlan', entityId: null, oldValues: JSON.stringify({ finalReorderQuantity: 200 }), newValues: JSON.stringify({ finalReorderQuantity: 250 }), details: '人工调整补货量' },
    { userId: operator.id, action: 'UPDATE', entity: 'Product', entityId: productA.id, oldValues: JSON.stringify({ status: 'PRE_LAUNCH' }), newValues: JSON.stringify({ status: 'ON_SALE' }), details: '产品状态变更' },
    { userId: admin.id, action: 'EXPORT', entity: 'DemandPlan', entityId: null, oldValues: null, newValues: null, details: '导出需求计划报表' },
    { userId: admin.id, action: 'UPDATE', entity: 'SystemConfig', entityId: null, oldValues: JSON.stringify({ configValue: '1.0' }), newValues: JSON.stringify({ configValue: '1.5' }), details: '修改安全库存系数' },
  ]

  for (const log of auditActions) {
    await prisma.auditLog.create({
      data: {
        ...log,
        createdAt: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000) // 最近30天内随机时间
      }
    })
  }
  console.log('  创建审计日志记录')

  // ========== 11. 备份记录 ==========
  const backups = [
    { fileName: 'backup_2025_Q4_full.sql', filePath: '/data/backups/backup_2025_Q4_full.sql', fileSize: 25600000, backupType: BackupType.FULL, description: '2025年Q4全量备份', createdBy: admin.id },
    { fileName: 'backup_2026_01_incremental.sql', filePath: '/data/backups/backup_2026_01_incremental.sql', fileSize: 3200000, backupType: BackupType.PARTIAL, description: '2026年1月增量备份', createdBy: admin.id },
    { fileName: 'backup_2026_02_incremental.sql', filePath: '/data/backups/backup_2026_02_incremental.sql', fileSize: 2800000, backupType: BackupType.PARTIAL, description: '2026年2月增量备份', createdBy: operator.id },
    { fileName: 'backup_2026_03_full.sql', filePath: '/data/backups/backup_2026_03_full.sql', fileSize: 31200000, backupType: BackupType.FULL, description: '2026年3月全量备份', createdBy: admin.id },
  ]

  for (const b of backups) {
    await prisma.backupRecord.create({ data: b })
  }
  console.log('  创建备份记录')

  // ========== 汇总 ==========
  console.log('')
  console.log('✅ 测试数据生成完成！')
  console.log('  ┌────────────────────────────────────────────────────┐')
  console.log('  │ 数据汇总                                           │')
  console.log('  ├──────────────────────┬─────────────────────────────┤')
  console.log(`  │ 用户                  │ 4 (管理员/操作员/只读/禁用)  │`)
  console.log(`  │ 产品                  │ ${createdProducts.length} (全5种状态覆盖)       │`)
  console.log(`  │ BOM物料               │ ${allMaterials.length}                            │`)
  console.log(`  │ 出货记录              │ ${shipmentDefs.length}                           │`)
  console.log(`  │ 消耗记录              │ ${allConsumptions.length + spikeConsumptions.length} (含异常)                   │`)
  console.log(`  │ 采购入库              │ ${purchaseRecords.length} (含在途)                    │`)
  console.log(`  │ 库存盘点              │ ${inventoryData.length} (4个时间点)                  │`)
  console.log(`  │ 需求计划              │ ${demandPlans.length} (3种类型)                     │`)
  console.log(`  │ 系统配置              │ ${configs.length}                            │`)
  console.log(`  │ 审计日志              │ ${auditActions.length}                            │`)
  console.log(`  │ 备份记录              │ ${backups.length}                             │`)
  console.log('  └──────────────────────┴─────────────────────────────┘')
  console.log('')
  console.log('  Login credentials: admin / admin123')
}

main()
  .catch(e => { console.error('Seed error:', e); process.exit(1) })
  .finally(() => prisma.$disconnect())
