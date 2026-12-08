import { DomainError, ErrorCode, type Warehouse } from '@kimhuyhoang/shared'
import { type SQL, sql } from 'drizzle-orm'
import type { warehouses } from '../../db/schema/stores'

export const toWarehouse = (row: typeof warehouses.$inferSelect): Warehouse => ({
  ...row,
  address: row.address ?? '',
})

export const warehouseNotFound = () => new DomainError(ErrorCode.NotFound, 'Không tìm thấy kho')

export const warehouseExists = (id: string): SQL =>
  sql`EXISTS (SELECT 1 FROM warehouses WHERE warehouses.id = ${id})`
