import { DomainError, ErrorCode } from '@kimhuyhoang/shared'
import { sql } from 'drizzle-orm'
import { effectiveSalePrice } from '../../db/queries/effective-price'
import { products } from '../../db/schema/catalog'
import type { Actor } from '../deps'

// R12: liệt kê từng cột; giá vốn chỉ có trong bộ cột của Admin, không đọc ra rồi mới xoá.
const userColumns = {
  id: products.id,
  code: products.code,
  barcode: sql<string>`coalesce(${products.barcode}, '')`,
  name: products.name,
  categoryId: products.categoryId,
  unit: products.unit,
  salePrice: products.salePrice,
  minStock: products.minStock,
  imageKey: sql<string>`coalesce(${products.imageKey}, '')`,
  note: products.note,
  isActive: products.isActive,
}

// R12: giá riêng chỉ của cửa hàng đang làm việc, lấy từ phiên.
const forStore = ({ currentStoreId }: Actor) => ({
  ...userColumns,
  storeSalePrice: effectiveSalePrice(currentStoreId),
})

export const adminColumns = (actor: Actor) => ({ ...forStore(actor), costPrice: products.costPrice })

export const columnsFor = (actor: Actor) => (actor.role === 'ADMIN' ? adminColumns(actor) : forStore(actor))

export const productNotFound = () => new DomainError(ErrorCode.NotFound, 'Không tìm thấy hàng hoá')

export const productExists = (id: string) => sql`EXISTS (SELECT 1 FROM products AS p WHERE p.id = ${id})`
