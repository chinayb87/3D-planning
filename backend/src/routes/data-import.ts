import { Router, Response } from 'express'
import { authMiddleware } from '../middlewares/auth'
import { uploadSingle } from '../middlewares/upload'
import {
  importProductsInitialize,
  importConsumption,
  importPurchaseInbound,
  importInventoryCheck,
  importShipment
} from '../controllers/data-import.controller'
import { downloadTemplate } from '../controllers/template-download.controller'

const router = Router()

router.use(authMiddleware)

router.get('/templates/:type', downloadTemplate)
router.post('/product-initialize', uploadSingle, importProductsInitialize)
router.post('/consumption', uploadSingle, importConsumption)
router.post('/purchase-inbound', uploadSingle, importPurchaseInbound)
router.post('/inventory-check', uploadSingle, importInventoryCheck)
router.post('/shipment', uploadSingle, importShipment)

export const dataImportRoutes = router
