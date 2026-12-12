import {
  ErrorCode,
  newUuid,
  type ProductImportRow,
  readImportRows,
  typedCodesFirst,
} from '@kimhuyhoang/shared'
import { count, eq, inArray } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { createCategory, db } from '../../../test/factories/catalog'
import { signIn, testDeps } from '../../../test/factories/users'
import { products } from '../../db/schema/catalog'
import { auditLogs } from '../../db/schema/documents'
import type { Actor } from '../deps'
import { deleteProduct, importProducts, listProducts } from '.'

const { deps, clock } = testDeps()
let admin: Actor

beforeAll(async () => {
  admin = (await signIn(deps, { role: 'ADMIN' })).actor
})

const row = (values: Partial<ProductImportRow> = {}): ProductImportRow => ({
  id: newUuid(),
  code: '',
  barcode: '',
  name: 'Hàng nhập',
  categoryId: null,
  unit: 'cái',
  salePrice: 5000,
  costPrice: 3000,
  minStock: 1500,
  note: '',
  ...values,
})

const run = (...rows: ProductImportRow[]) => importProducts(deps, admin, { rows })
const rowOf = (id: string) => db.select().from(products).where(eq(products.id, id)).get()
const codesOf = async (rows: ProductImportRow[]) =>
  Promise.all(rows.map(async ({ id }) => (await rowOf(id))?.code))
const productCount = async () => (await db.select({ total: count() }).from(products))[0]?.total
const importAudits = () => db.select().from(auditLogs).where(eq(auditLogs.action, 'product.import'))

describe('nhập hàng hoá hàng loạt', () => {
  it('lưu đủ thông tin, tên bỏ dấu, tìm được và ghi một audit cho cả lô', async () => {
    const categoryId = await createCategory()
    const first = row({
      code: 'NH01',
      barcode: '555001',
      name: 'Đường phèn',
      categoryId,
      note: 'ghi chú',
    })
    const before = (await importAudits()).length

    expect(await run(first, row())).toEqual({ failed: [] })

    expect(await rowOf(first.id)).toMatchObject({
      code: 'NH01',
      barcode: '555001',
      name: 'Đường phèn',
      nameUnaccent: 'duong phen',
      categoryId,
      salePrice: 5000,
      costPrice: 3000,
      minStock: 1500,
      note: 'ghi chú',
      imageKey: null,
      isActive: true,
      createdAt: clock.now,
      updatedAt: clock.now,
    })
    const found = await listProducts(deps, admin, { limit: 10, status: 'active', q: 'duong phen' })
    expect(found.items.map(({ id }) => id)).toEqual([first.id])
    expect(await importAudits()).toHaveLength(before + 1)
  })

  it('R4: mã tự sinh nối tiếp, kể cả sau mã SP gõ tay trong cùng lô; nhiều hàng không mã vạch', async () => {
    const rows = [row(), row({ code: 'SP000700' }), row()]

    expect(await run(...rows)).toEqual({ failed: [] })

    expect(await codesOf(rows)).toEqual(['SP000701', 'SP000700', 'SP000702'])
  })

  it('R4: mã tự sinh của lô trước không chiếm mã gõ tay ở lô sau', async () => {
    const rows = [row(), row(), row({ code: 'SP000802' }), row({ code: 'SP000801' })]
    const ordered = typedCodesFirst(rows)

    expect(await run(...ordered.slice(0, 2))).toEqual({ failed: [] })
    expect(await run(...ordered.slice(2))).toEqual({ failed: [] })

    expect(await codesOf(rows)).toEqual(['SP000803', 'SP000804', 'SP000802', 'SP000801'])
  })

  it('R4: nhập lô sau khi xoá hàng giữ mã lớn nhất thì không cấp lại mã đó', async () => {
    const before = [row()]
    await run(...before)
    const [released] = await codesOf(before)
    await deleteProduct(deps, admin, before[0]?.id ?? '')
    const after = [row()]

    await run(...after)

    const [next] = await codesOf(after)
    expect(Number(next?.slice(2))).toBe(Number(released?.slice(2)) + 1)
  })

  it('đồng hồ chạy giữa hai lần đọc thì vẫn ghi audit', async () => {
    let tick = clock.now
    const ticking = { ...deps, now: () => ++tick }
    const before = (await importAudits()).length

    await importProducts(ticking, admin, { rows: [row()] })

    expect(await importAudits()).toHaveLength(before + 1)
  })

  it('R4: ràng buộc quyết định dòng nào trùng; dòng khác vẫn được ghi', async () => {
    await run(row({ code: 'CU', barcode: '555100' }))
    const rows = [
      row({ code: 'CU' }),
      row({ barcode: '555100' }),
      row({ categoryId: 'nhom-da-xoa' }),
      row({ code: 'MOI', barcode: '555101' }),
      row({ code: 'MOI' }),
      row({ barcode: '555101' }),
    ]

    const { failed } = await run(...rows)

    expect(failed).toEqual([
      { id: rows[0]?.id, reason: ErrorCode.DuplicateProductCode },
      { id: rows[1]?.id, reason: ErrorCode.DuplicateBarcode },
      { id: rows[2]?.id, reason: ErrorCode.NotFound },
      { id: rows[4]?.id, reason: ErrorCode.DuplicateProductCode },
      { id: rows[5]?.id, reason: ErrorCode.DuplicateBarcode },
    ])
    expect(await codesOf(rows)).toEqual([undefined, undefined, undefined, 'MOI', undefined, undefined])
  })

  it('R13: gửi lại cùng một lô không tạo thêm hàng, không ghi thêm audit', async () => {
    const rows = [row(), row({ code: 'LAP' })]
    await run(...rows)
    const codes = await codesOf(rows)
    const [total, audits] = [await productCount(), (await importAudits()).length]
    clock.now += 1000

    expect(await run(...rows)).toEqual({ failed: [] })

    expect(await codesOf(rows)).toEqual(codes)
    expect(await productCount()).toBe(total)
    expect(await importAudits()).toHaveLength(audits)
  })

  it('R2: một dòng vi phạm CHECK thì cả lô được hoàn tác', async () => {
    const rows = [row({ code: 'HT1' }), row(), row({ salePrice: -1 })]
    const [total, audits] = [await productCount(), (await importAudits()).length]

    await expect(run(...rows)).rejects.toThrow()

    expect(await productCount()).toBe(total)
    expect(await importAudits()).toHaveLength(audits)
  })

  it('nhập 1.000 dòng từ sheet theo từng lô, đủ và không trùng mã', async () => {
    const sheet = Array.from({ length: 1000 }, (_, index) => ({
      line: index + 2,
      cells: { name: `Mẫu ${String(index)}`, unit: 'cái', salePrice: 1000 + index, minStock: 0.5 },
    }))
    const { valid, invalid } = readImportRows(sheet, [])
    const rows = valid.map((entry) => entry.row)
    expect(invalid).toEqual([])
    const total = (await productCount()) ?? 0

    for (let start = 0; start < rows.length; start += 200) {
      expect(await run(...rows.slice(start, start + 200))).toEqual({ failed: [] })
    }

    expect(await productCount()).toBe(total + 1000)
    const saved = await db
      .select({ code: products.code })
      .from(products)
      .where(
        inArray(
          products.id,
          rows.slice(0, 50).map(({ id }) => id),
        ),
      )
    expect(new Set(saved.map(({ code }) => code)).size).toBe(50)
  })
})
