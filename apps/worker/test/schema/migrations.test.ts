import { env } from 'cloudflare:workers'
import { getTableConfig } from 'drizzle-orm/sqlite-core'
import { describe, expect, it } from 'vitest'
import { categories, products, storePrices } from '../../src/db/schema/catalog'
import { customerDebtLedger, customers, debtPayments } from '../../src/db/schema/customers'
import { auditLogs, docCounters } from '../../src/db/schema/documents'
import { inventoryDocItems, inventoryDocs, stockMovements } from '../../src/db/schema/inventory'
import { debtPaymentAllocations, invoiceItems, invoices } from '../../src/db/schema/sales'
import { settings } from '../../src/db/schema/settings'
import { stock } from '../../src/db/schema/stock'
import { stores, warehouses } from '../../src/db/schema/stores'
import { telegramUpdates } from '../../src/db/schema/telegram'
import { sessions, userStores, users } from '../../src/db/schema/users'

const TABLES = [
  stores,
  users,
  userStores,
  sessions,
  warehouses,
  categories,
  products,
  storePrices,
  stock,
  docCounters,
  auditLogs,
  inventoryDocs,
  inventoryDocItems,
  stockMovements,
  customers,
  debtPayments,
  customerDebtLedger,
  invoices,
  invoiceItems,
  debtPaymentAllocations,
  settings,
  telegramUpdates,
].map((table) => getTableConfig(table))

const names = async (query: string, ...values: string[]) => {
  const { results } = await env.DB.prepare(query)
    .bind(...values)
    .all<{ name: string }>()
  return results.map((row) => row.name).sort()
}

describe('D1 sau khi áp migration', () => {
  it.each(TABLES)('$name có đúng cột và khoá ngoại như schema Drizzle', async (table) => {
    const columns = await names('SELECT name FROM pragma_table_info(?)', table.name)
    const targets = await names('SELECT "table" AS name FROM pragma_foreign_key_list(?)', table.name)

    expect(columns).toEqual(table.columns.map((column) => column.name).sort())
    expect(targets).toEqual(
      table.foreignKeys.map((key) => getTableConfig(key.reference().foreignTable).name).sort(),
    )
  })

  it('có các index bắt buộc theo đặc tả', async () => {
    const indexes = await names("SELECT name FROM sqlite_master WHERE type = 'index'")

    expect(indexes).toEqual(
      expect.arrayContaining([
        'products_barcode',
        'sessions_user_id',
        'invoices_by_store',
        'customer_debt_ledger_by_customer',
        'customers_phone',
        'customers_by_name',
        'invoices_debt_by_customer',
      ]),
    )
  })

  it('có đủ trigger tồn kho (R3) và đồng bộ FTS5', async () => {
    const triggers = await names(
      "SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name IN ('stock', 'products')",
    )

    expect(triggers).toEqual([
      'products_fts_delete',
      'products_fts_insert',
      'products_fts_update',
      'stock_no_negative_insert',
      'stock_no_negative_update',
    ])
  })
})
