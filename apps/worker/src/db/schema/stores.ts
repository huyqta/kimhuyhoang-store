import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { bare, isBoolean } from './checks'

export const stores = sqliteTable(
  'stores',
  {
    id: text('id').primaryKey(),
    code: text('code').notNull().unique(),
    name: text('name').notNull(),
    address: text('address'),
    phone: text('phone'),
    receiptFooter: text('receipt_footer'),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  },
  (table) => [isBoolean('stores_is_active_boolean', table.isActive)],
)

export const warehouses = sqliteTable(
  'warehouses',
  {
    id: text('id').primaryKey(),
    /** NULL = kho tổng. */
    storeId: text('store_id').references(() => stores.id),
    name: text('name').notNull(),
    address: text('address'),
    isDefaultForStore: integer('is_default_for_store', { mode: 'boolean' }).notNull().default(false),
    allowNegativeStock: integer('allow_negative_stock', { mode: 'boolean' }).notNull().default(false),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  },
  (table) => [
    uniqueIndex('warehouses_one_default_per_store')
      .on(table.storeId)
      .where(sql`${bare(table.isDefaultForStore)} = 1`),
    check(
      'warehouses_default_needs_store',
      sql`${bare(table.isDefaultForStore)} = 0 OR ${bare(table.storeId)} IS NOT NULL`,
    ),
    isBoolean('warehouses_is_default_boolean', table.isDefaultForStore),
    isBoolean('warehouses_allow_negative_boolean', table.allowNegativeStock),
    isBoolean('warehouses_is_active_boolean', table.isActive),
  ],
)
