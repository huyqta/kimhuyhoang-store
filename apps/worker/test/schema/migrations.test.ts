import { env } from 'cloudflare:workers'
import { getTableConfig } from 'drizzle-orm/sqlite-core'
import { describe, expect, it } from 'vitest'
import { categories, products, storePrices } from '../../src/db/schema/catalog'
import { customerDebtLedger, customers, debtPayments } from '../../src/db/schema/customers'
import { auditLogs, codeCounters, docCounters } from '../../src/db/schema/documents'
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
  codeCounters,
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

  it('có đủ trigger tồn kho (R3), đồng bộ FTS5 và bộ đếm mã hàng', async () => {
    const triggers = await names(
      "SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name IN ('stock', 'products')",
    )

    expect(triggers).toEqual([
      'products_code_counter_insert',
      'products_code_counter_update',
      'products_fts_delete',
      'products_fts_insert',
      'products_fts_update',
      'stock_no_negative_insert',
      'stock_no_negative_update',
    ])
  })

  it('R4: bộ đếm mã trên database đang có dữ liệu bắt đầu từ mã lớn nhất', async () => {
    await env.DB.batch(
      ['KH000009', 'KH000002', 'KHAC'].map((code) =>
        env.DB.prepare("INSERT INTO customers (id, code, name, created_at) VALUES (?, ?, 'Khách', 0)").bind(
          code,
          code,
        ),
      ),
    )
    await env.DB.batch(
      ['SP000007', 'SP9X', 'CF01'].map((code) =>
        env.DB.prepare(
          "INSERT INTO products (id, code, name, name_unaccent, unit, sale_price, cost_price, created_at, updated_at) VALUES (?, ?, 'Hàng', 'hang', 'cái', 0, 0, 0, 0)",
        ).bind(code, code),
      ),
    )
    await env.DB.prepare('DELETE FROM code_counters').run()
    const backfill = env.TEST_MIGRATIONS.find(({ name }) => name === '0042_track_code_counters.sql')
    const inserts = backfill?.queries.filter((query) => query.includes('ORDER BY 2 DESC')) ?? []

    for (const query of inserts) await env.DB.prepare(query).run()

    const { results } = await env.DB.prepare(
      'SELECT prefix, last_no FROM code_counters ORDER BY prefix',
    ).all()
    expect(results).toEqual([
      { prefix: 'KH', last_no: 9 },
      { prefix: 'SP', last_no: 7 },
    ])
  })
})
