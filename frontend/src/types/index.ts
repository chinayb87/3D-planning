// 产品状态：预上市 / 在售 / 停产 / 过保 / 关停
export type ProductStatus = 'PRE_LAUNCH' | 'ON_SALE' | 'DISCONTINUED' | 'OUT_OF_WARRANTY' | 'CLOSED'

export const PRODUCT_STATUS_LABELS: Record<ProductStatus, string> = {
  PRE_LAUNCH: '预上市',
  ON_SALE: '在售',
  DISCONTINUED: '停产',
  OUT_OF_WARRANTY: '过保',
  CLOSED: '关停',
}

export const PRODUCT_STATUS_BADGE_VARIANT: Record<ProductStatus, string> = {
  PRE_LAUNCH: 'warning',
  ON_SALE: 'success',
  DISCONTINUED: 'warning',
  OUT_OF_WARRANTY: 'destructive',
  CLOSED: 'neutral',
}

// ABC分类
export type ABCClass = 'A' | 'B' | 'C'

export const ABC_CLASS_LABELS: Record<ABCClass, string> = {
  A: 'A类-高价值',
  B: 'B类-中价值',
  C: 'C类-低价值',
}

export const ABC_CLASS_BADGE_VARIANT: Record<ABCClass, string> = {
  A: 'destructive',
  B: 'warning',
  C: 'info',
}

// 产品
export interface Product {
  id: string
  productCode: string
  productName: string
  productModel: string
  launchDate: string
  estimatedTotalShipment: number
  estimatedDiscontinueDate: string
  lastShipmentDate: string
  standardWarrantyYears: number
  status: ProductStatus
  isArchived: boolean
  remarks?: string
  bomCount?: number
  createdAt: string
  updatedAt: string
}

// BOM物料
export interface BOMItem {
  id: string
  productId: string
  productCode: string
  materialCode: string
  materialName: string
  specification?: string
  usagePerUnit: number
  leadTimeDays: number
  moq: number
  unitPrice: number
  initialFailureRate: number
  abcClass: ABCClass
  substituteCode?: string
  remarks?: string
  createdAt: string
  updatedAt: string
}

// 系统配置
export interface SystemConfig {
  id: string
  configKey: string
  configValue: string
  description?: string
  category: string
  createdAt: string
  updatedAt: string
}

// 出货记录
export interface Shipment {
  id: string
  productId: string
  shipmentDate: string
  shipmentQuantity: number
  remarks?: string
  createdAt: string
}

// 消耗记录
export interface Consumption {
  id: string
  productId: string
  materialCode: string
  consumptionDate: string
  consumptionQuantity: number
  consumptionReason: 'NORMAL_REPAIR' | 'DEFECTIVE' | 'OTHER'
  isAbnormal: boolean
  remarks?: string
  createdAt: string
}

// 采购入库
export interface PurchaseInbound {
  id: string
  productId: string
  materialCode: string
  inboundDate: string
  inboundQuantity: number
  purchaseOrderNo?: string
  expectedArrivalDate?: string
  remarks?: string
  createdAt: string
}

// 库存盘点
export interface InventoryCheck {
  id: string
  productId: string
  materialCode: string
  checkDate: string
  availableQuantity: number
  inTransitQuantity: number
  remarks?: string
  createdAt: string
}

// 分页
export interface Pagination {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export interface PaginatedResponse<T> {
  items: T[]
  pagination: Pagination
}
