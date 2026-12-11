import {
  type CreateCustomerInput,
  type Customer,
  DomainError,
  ErrorCode,
  normalizeVietnamese,
  type UpdateCustomerInput,
} from '@kimhuyhoang/shared'
import { eq, sql } from 'drizzle-orm'
import { FOREIGN_KEY_FAILED, runBatch } from '../../db/batch'
import { customers } from '../../db/schema/customers'
import { buildAuditLog } from '../audit'
import type { Actor, ServiceDeps } from '../deps'
import { customerColumns, customerNotFound } from './rows'

// R4: ràng buộc UNIQUE quyết định; ở đây chỉ đổi thành lỗi nghiệp vụ.
const SAVE_ERRORS = {
  'UNIQUE constraint failed: customers.phone': () =>
    new DomainError(ErrorCode.DuplicateCustomerPhone, 'Số điện thoại này đã có ở khách khác'),
}

// R4: tính ngay trong câu ghi nên hai request không nhận cùng mã.
const nextCode = sql`'KH' || printf('%06d', 1 + coalesce(
  (SELECT CAST(substr(max(c.code), 3) AS INTEGER) FROM customers AS c), 0))`

// Đọc ngay trong câu ghi, cùng lúc với việc tạo khách.
const defaultDebtLimit = sql`coalesce((SELECT default_debt_limit FROM settings), 0)`

const customerExists = (id: string) => sql`EXISTS (SELECT 1 FROM customers AS c WHERE c.id = ${id})`

const toName = (name: string) => ({ name, nameUnaccent: normalizeVietnamese(name) })

// Chỉ Admin được cho nợ vượt hạn mức, nên cũng chỉ Admin được đặt hạn mức.
function assertCanSetDebtLimit({ role }: Actor, debtLimit: number | null | undefined) {
  if (role !== 'ADMIN' && debtLimit != null) {
    throw new DomainError(ErrorCode.Forbidden, 'Chỉ quản trị được đặt hạn mức nợ')
  }
}

export async function createCustomer(
  deps: ServiceDeps,
  actor: Actor,
  input: CreateCustomerInput,
): Promise<Customer> {
  assertCanSetDebtLimit(actor, input.debtLimit)
  const id = deps.newId()
  const entry = { action: 'customer.create', entity: 'customer', entityId: id, payload: input }

  const [[created]] = await runBatch(
    deps.db,
    [
      deps.db
        .insert(customers)
        .values({
          ...input,
          ...toName(input.name),
          id,
          code: nextCode,
          phone: input.phone || null,
          debtLimit: input.debtLimit ?? defaultDebtLimit,
          createdAt: deps.now(),
        })
        .returning(customerColumns),
      buildAuditLog(deps, actor, entry),
    ],
    SAVE_ERRORS,
  )
  // INSERT không điều kiện: thành công thì chắc chắn có dòng trả về.
  return created as Customer
}

export async function updateCustomer(
  deps: ServiceDeps,
  actor: Actor,
  id: string,
  input: UpdateCustomerInput,
): Promise<Customer> {
  assertCanSetDebtLimit(actor, input.debtLimit)
  const { name, phone, ...rest } = input
  const entry = { action: 'customer.update', entity: 'customer', entityId: id, payload: input }

  const [, [updated]] = await runBatch(
    deps.db,
    [
      buildAuditLog(deps, actor, entry, customerExists(id)),
      deps.db
        .update(customers)
        .set({
          ...rest,
          ...(name !== undefined && toName(name)),
          ...(phone !== undefined && { phone: phone || null }),
        })
        .where(eq(customers.id, id))
        .returning(customerColumns),
    ],
    SAVE_ERRORS,
  )
  if (!updated) throw customerNotFound()
  return updated
}

/** Chỉ xoá được khách chưa có giao dịch. */
export async function deleteCustomer(deps: ServiceDeps, actor: Actor, id: string): Promise<void> {
  const entry = { action: 'customer.delete', entity: 'customer', entityId: id }
  const [, deleted] = await runBatch(
    deps.db,
    [
      buildAuditLog(deps, actor, entry, customerExists(id)),
      deps.db.delete(customers).where(eq(customers.id, id)).returning({ id: customers.id }),
    ],
    {
      // Hoá đơn, phiếu thu, phiếu điều chỉnh và sổ nợ trỏ tới khách bằng khoá ngoại.
      [FOREIGN_KEY_FAILED]: () =>
        new DomainError(ErrorCode.CustomerInUse, 'Khách đã có giao dịch nên không xoá được'),
    },
  )
  if (deleted.length === 0) throw customerNotFound()
}
