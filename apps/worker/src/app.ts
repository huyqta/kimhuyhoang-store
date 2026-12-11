import { createApp } from './create-app'
import { attachDeps } from './middleware/db'
import { registerApiTokenRoutes } from './routes/api-tokens'
import { registerAuthRoutes } from './routes/auth'
import { registerCategoryRoutes } from './routes/categories'
import { registerCustomerRoutes } from './routes/customers'
import { registerDashboardRoutes } from './routes/dashboard'
import { registerDebtRoutes } from './routes/debt'
import { registerDebtAdjustmentRoutes } from './routes/debt-adjustments'
import { registerDebtPaymentRoutes } from './routes/debt-payments'
import { registerDebtReportRoutes } from './routes/debt-report'
import { registerDocsRoutes } from './routes/docs'
import { registerExportDocRoutes } from './routes/export-docs'
import { registerImportDocRoutes } from './routes/import-docs'
import { registerInventoryDocRoutes } from './routes/inventory-docs'
import { registerInvoiceRoutes } from './routes/invoices'
import { registerPosRoutes } from './routes/pos'
import { registerProductRoutes } from './routes/products'
import { registerProductImageRoutes } from './routes/products/image'
import { registerProductImportRoutes } from './routes/products/import'
import { registerStorePriceRoutes } from './routes/products/store-prices'
import { registerSettingsRoutes } from './routes/settings'
import { registerStockCardRoutes } from './routes/stock-card'
import { registerSalesReportRoutes } from './routes/sales-report'
import { registerStockReportRoutes } from './routes/stock-report'
import { registerStoreRoutes } from './routes/stores'
import { registerSystemRoutes } from './routes/system'
import { registerTransferDocRoutes } from './routes/transfer-docs'
import { registerUserRoutes } from './routes/users'
import { registerWarehouseRoutes } from './routes/warehouses'
import { registerWebhookRoutes } from './routes/webhooks'

export const app = createApp()

// Trước các route: middleware quyền và handler đọc `c.var.deps`.
app.use('*', attachDeps)

registerSystemRoutes(app)
registerDocsRoutes(app)
registerAuthRoutes(app)
registerUserRoutes(app)
registerApiTokenRoutes(app)
registerCategoryRoutes(app)
registerProductRoutes(app)
registerProductImageRoutes(app)
registerProductImportRoutes(app)
registerStorePriceRoutes(app)
registerStoreRoutes(app)
registerWarehouseRoutes(app)
registerImportDocRoutes(app)
registerExportDocRoutes(app)
registerTransferDocRoutes(app)
registerInventoryDocRoutes(app)
registerStockCardRoutes(app)
registerStockReportRoutes(app)
registerSalesReportRoutes(app)
registerCustomerRoutes(app)
registerDebtRoutes(app)
registerDebtAdjustmentRoutes(app)
registerDebtPaymentRoutes(app)
registerDebtReportRoutes(app)
registerSettingsRoutes(app)
registerInvoiceRoutes(app)
registerPosRoutes(app)
registerDashboardRoutes(app)
registerWebhookRoutes(app)
