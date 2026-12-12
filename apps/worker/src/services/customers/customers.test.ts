import { type CreateCustomerInput, ErrorCode, newUuid } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { createStore, db } from '../../../test/factories/catalog'
import { signIn, testDeps } from '../../../test/factories/users'
import { customerDebtLedger, customers } from '../../db/schema/customers'
import { auditLogs } from '../../db/schema/documents'
import type { Actor } from '../deps'
import { updateSettings } from '../settings'
import { createCustomer, deleteCustomer, getCustomer, listCustomers, updateCustomer } from '.'

const { deps } = testDeps()
let admin: Actor
let staff: Actor

beforeAll(async () => {
  admin = (await signIn(deps, { role: 'ADMIN' })).actor
  staff = (await signIn(deps, { role: 'USER' })).actor
})

const failsWith = (code: ErrorCode) => expect.objectContaining({ code }) as Error

// Các test trong file dùng chung DB: số điện thoại phải khác nhau giữa các test.
let lastPhone = 0
const newPhone = () => `09${String(++lastPhone).padStart(8, '0')}`

const input = (values: Partial<CreateCustomerInput> = {}): CreateCustomerInput => ({
  name: 'Khách thử',
  phone: '',
  address: '',
  groupName: '',
  note: '',
  ...values,
})

const create = (values: Partial<CreateCustomerInput> = {}, actor = admin) =>
  createCustomer(deps, actor, input(values))

const search = async (q: string) => (await listCustomers(deps, { limit: 200, q })).items

const auditActions = async (id: string) =>
  (await db.select().from(auditLogs).where(eq(auditLogs.entityId, id))).map((row) => row.action).sort()

describe('tạo khách hàng', () => {
  it('tự sinh mã tăng dần, dư nợ bắt đầu từ 0', async () => {
    const first = await create({ name: 'Chị Lan', phone: newPhone() })
    const second = await create({ name: 'Anh Ba' })

    expect(first.code).toMatch(/^KH\d{6}$/)
    expect(Number(second.code.slice(2))).toBe(Number(first.code.slice(2)) + 1)
    expect(first).toMatchObject({ name: 'Chị Lan', debtBalance: 0 })
    expect(await getCustomer(deps, second.id)).toEqual(second)
    expect(await auditActions(first.id)).toEqual(['customer.create'])
  })

  it('R4: xoá khách giữ mã lớn nhất thì khách tạo sau không nhận lại mã đó', async () => {
    const removed = await create()
    await deleteCustomer(deps, admin, removed.id)

    const next = await create()

    expect(Number(next.code.slice(2))).toBe(Number(removed.code.slice(2)) + 1)
  })

  it('R4: nhiều request tạo cùng lúc không nhận cùng mã', async () => {
    const created = await Promise.all(Array.from({ length: 5 }, () => create()))

    expect(new Set(created.map((customer) => customer.code)).size).toBe(5)
  })

  it('R4: hai request cùng một số điện thoại thì chỉ một bên thành công', async () => {
    const phone = newPhone()

    const results = await Promise.allSettled([create({ phone }), create({ phone })])

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
    expect(results).toContainEqual({
      status: 'rejected',
      reason: failsWith(ErrorCode.DuplicateCustomerPhone),
    })
  })

  it('nhiều khách không có số điện thoại vẫn tạo được', async () => {
    await create()

    await expect(create()).resolves.toMatchObject({ phone: '' })
  })
})

describe('hạn mức nợ', () => {
  it('không gửi hạn mức thì lấy mặc định trong cài đặt; đổi cài đặt không ảnh hưởng khách cũ', async () => {
    await updateSettings(deps, admin, { defaultDebtLimit: 500_000 })
    const byStaff = await create({}, staff)
    const byAdmin = await create({ debtLimit: null })
    await updateSettings(deps, admin, { defaultDebtLimit: 900_000 })

    expect(byStaff.debtLimit).toBe(500_000)
    expect(byAdmin.debtLimit).toBe(500_000)
    expect((await getCustomer(deps, byStaff.id)).debtLimit).toBe(500_000)
    expect((await create()).debtLimit).toBe(900_000)
  })

  it.each([0, 2_000_000])('R9: Admin đặt hạn mức riêng %i đồng', async (debtLimit) => {
    await expect(create({ debtLimit })).resolves.toMatchObject({ debtLimit })
  })

  it('R12: nhân viên không đặt được hạn mức khi tạo', async () => {
    const name = `Lén ${newUuid()}`

    await expect(create({ name, debtLimit: 9_000_000 }, staff)).rejects.toThrow(
      failsWith(ErrorCode.Forbidden),
    )
    expect(await search(name)).toEqual([])
  })

  it('R12: nhân viên không sửa được hạn mức, nhưng sửa được thông tin', async () => {
    const customer = await create({ debtLimit: 100_000 })

    await expect(updateCustomer(deps, staff, customer.id, { debtLimit: 9_000_000 })).rejects.toThrow(
      failsWith(ErrorCode.Forbidden),
    )
    await expect(updateCustomer(deps, staff, customer.id, { address: 'Chợ Lớn' })).resolves.toMatchObject({
      address: 'Chợ Lớn',
      debtLimit: 100_000,
    })
  })

  it('Admin sửa được hạn mức', async () => {
    const customer = await create({ debtLimit: 100_000 })

    await expect(updateCustomer(deps, admin, customer.id, { debtLimit: 300_000 })).resolves.toMatchObject({
      debtLimit: 300_000,
    })
    expect(await auditActions(customer.id)).toEqual(['customer.create', 'customer.update'])
  })
})

describe('tìm khách hàng', () => {
  it.each([
    ['tên không dấu', 'nguyen thi dao'],
    ['một phần tên, khác hoa thường', 'ĐÀO'],
    ['một phần số điện thoại', '777 888'],
    ['số điện thoại gõ kiểu +84', '+84977788899'],
  ])('tìm theo %s', async (_label, q) => {
    const existing = await search('0977788899')
    const customer = existing[0] ?? (await create({ name: 'Nguyễn Thị Đào', phone: '0977788899' }))

    expect((await search(q)).map((found) => found.id)).toEqual([customer.id])
  })

  it('tìm theo mã khách', async () => {
    const customer = await create()

    expect((await search(customer.code.toLowerCase())).map((found) => found.id)).toEqual([customer.id])
  })

  it('ký tự đại diện của LIKE được coi là chữ thường', async () => {
    await create({ name: 'Tạp hoá' })

    expect(await search('%')).toEqual([])
  })

  it('phân trang theo tên, không lặp không sót', async () => {
    const tag = 'phantrang'
    for (const name of ['C', 'A', 'B']) await create({ name: `${name} ${tag}` })

    const first = await listCustomers(deps, { limit: 2, q: tag })
    const second = await listCustomers(deps, { limit: 2, q: tag, cursor: first.nextCursor ?? '' })

    expect([...first.items, ...second.items].map((customer) => customer.name[0])).toEqual(['A', 'B', 'C'])
    expect(second.nextCursor).toBeNull()
  })

  it('con trỏ trỏ tới khách đã xoá thì báo tải lại', async () => {
    await create({ name: 'xoa-con-tro 1' })
    await create({ name: 'xoa-con-tro 2' })
    const first = await listCustomers(deps, { limit: 1, q: 'xoa-con-tro' })
    await deleteCustomer(deps, admin, first.items[0]?.id ?? '')

    await expect(
      listCustomers(deps, { limit: 1, q: 'xoa-con-tro', cursor: first.nextCursor ?? '' }),
    ).rejects.toThrow(failsWith(ErrorCode.ValidationError))
  })
})

describe('sửa, xoá khách hàng', () => {
  it('đổi tên thì tìm được theo tên mới; bỏ số điện thoại được', async () => {
    const customer = await create({ name: 'Tên cũ', phone: newPhone() })

    const updated = await updateCustomer(deps, admin, customer.id, { name: 'Bùi Văn Mới', phone: '' })

    expect(updated).toMatchObject({ name: 'Bùi Văn Mới', phone: '' })
    expect((await search('bui van moi')).map((found) => found.id)).toEqual([customer.id])
  })

  it('đổi sang số của khách khác → DUPLICATE_CUSTOMER_PHONE', async () => {
    const phone = newPhone()
    await create({ phone })
    const other = await create()

    await expect(updateCustomer(deps, admin, other.id, { phone })).rejects.toThrow(
      failsWith(ErrorCode.DuplicateCustomerPhone),
    )
  })

  it('khách không tồn tại → NOT_FOUND, không ghi audit', async () => {
    const missing = newUuid()
    const notFound = failsWith(ErrorCode.NotFound)

    await expect(getCustomer(deps, missing)).rejects.toThrow(notFound)
    await expect(updateCustomer(deps, admin, missing, { note: 'x' })).rejects.toThrow(notFound)
    await expect(deleteCustomer(deps, admin, missing)).rejects.toThrow(notFound)
    expect(await auditActions(missing)).toEqual([])
  })

  it('xoá được khách chưa có giao dịch', async () => {
    const customer = await create()

    await deleteCustomer(deps, admin, customer.id)

    await expect(getCustomer(deps, customer.id)).rejects.toThrow(failsWith(ErrorCode.NotFound))
    expect(await auditActions(customer.id)).toEqual(['customer.create', 'customer.delete'])
  })

  it('khách đã có dòng sổ nợ thì không xoá được', async () => {
    const customer = await create()
    await db.insert(customerDebtLedger).values({
      id: newUuid(),
      customerId: customer.id,
      storeId: await createStore(),
      amount: 1000,
      balanceAfter: 1000,
      refType: 'ADJUSTMENT',
      refId: newUuid(),
      createdBy: admin.userId,
      createdAt: 0,
    })

    await expect(deleteCustomer(deps, admin, customer.id)).rejects.toThrow(failsWith(ErrorCode.CustomerInUse))
    expect(await db.select().from(customers).where(eq(customers.id, customer.id))).toHaveLength(1)
    expect(await auditActions(customer.id)).toEqual(['customer.create'])
  })
})
