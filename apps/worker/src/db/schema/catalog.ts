import { sql } from 'drizzle-orm'
import {
  type AnySQLiteColumn,
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core'
import { bare, isBoolean, isNonNegativeInteger } from './checks'
import { stores } from './stores'

export const categories = sqliteTable(
  'categories',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    parentId: text('parent_id').references((): AnySQLiteColumn => categories.id),
    /** Tên viết thường (giữ dấu) để chặn trùng; `lower()` của SQLite chỉ đổi được ASCII. */
    nameKey: text('name_key').notNull().default(''),
  },
  (table) => [
    check('categories_not_own_parent', sql`${bare(table.parentId)} <> ${bare(table.id)}`),
    uniqueIndex('categories_sibling_name').on(table.parentId, table.nameKey),
    // UNIQUE coi các NULL là khác nhau nên nhóm gốc cần index riêng.
    uniqueIndex('categories_root_name')
      .on(table.nameKey)
      .where(sql`${bare(table.parentId)} IS NULL`),
  ],
)

// Bảng ảo `products_fts` và trigger đồng bộ nằm trong migration viết tay. FTS5 trỏ vào rowid
// của bảng này: migration nào tạo lại `products` phải tạo lại trigger và chạy 'rebuild'.
// Không dùng INSERT OR REPLACE: dòng bị thay không kích hoạt trigger xoá, chỉ mục sẽ lệch.
export const products = sqliteTable(
  'products',
  {
    id: text('id').primaryKey(),
    code: text('code').notNull().unique(),
    barcode: text('barcode'),
    name: text('name').notNull(),
    nameUnaccent: text('name_unaccent').notNull(),
    categoryId: text('category_id').references(() => categories.id),
    unit: text('unit').notNull(),
    salePrice: integer('sale_price').notNull().default(0),
    costPrice: integer('cost_price').notNull().default(0),
    /** Số lượng × 1000. */
    minStock: integer('min_stock').notNull().default(0),
    imageKey: text('image_key'),
    note: text('note').notNull().default(''),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('products_barcode').on(table.barcode),
    // Thứ tự của danh sách hàng.
    index('products_by_name').on(table.nameUnaccent, table.id),
    // Bản cập nhật của danh mục bán hàng.
    index('products_by_updated_at').on(table.updatedAt),
    // Lọc theo nhóm, và kiểm tra khoá ngoại khi xoá nhóm.
    index('products_category_id').on(table.categoryId),
    // Hàng không có barcode lưu NULL: chuỗi rỗng sẽ đụng UNIQUE.
    check('products_barcode_not_empty', sql`${bare(table.barcode)} <> ''`),
    isNonNegativeInteger('products_sale_price_valid', table.salePrice),
    isNonNegativeInteger('products_cost_price_valid', table.costPrice),
    isNonNegativeInteger('products_min_stock_valid', table.minStock),
    isBoolean('products_is_active_boolean', table.isActive),
  ],
)

export const storePrices = sqliteTable(
  'store_prices',
  {
    storeId: text('store_id')
      .notNull()
      .references(() => stores.id),
    productId: text('product_id')
      .notNull()
      .references(() => products.id),
    salePrice: integer('sale_price').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.storeId, table.productId] }),
    // Đọc giá của một hàng, và xoá chúng khi xoá hàng; khoá chính bắt đầu bằng cửa hàng.
    index('store_prices_by_product').on(table.productId, table.storeId),
    isNonNegativeInteger('store_prices_sale_price_valid', table.salePrice),
  ],
)
