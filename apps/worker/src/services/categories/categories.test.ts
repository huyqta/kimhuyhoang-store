import { ErrorCode } from '@kimhuyhoang/shared'
import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { createProduct, db } from '../../../test/factories/catalog'
import { testDeps } from '../../../test/factories/users'
import { products } from '../../db/schema/catalog'
import { createCategory, deleteCategory, listCategories, updateCategory } from '.'

const { deps } = testDeps()

// Các test trong file dùng chung DB: tên phải khác nhau giữa các test.
const unique = (name: string) => `${name} ${deps.newId()}`
const create = (name: string, parentId: string | null = null) => createCategory(deps, { name, parentId })

const failsWith = (code: ErrorCode) => expect.objectContaining({ code }) as Error

function expectOneRejected(results: PromiseSettledResult<unknown>[], code: ErrorCode) {
  expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
  expect(results).toContainEqual({ status: 'rejected', reason: failsWith(code) })
}

async function allCategories() {
  const { items } = await listCategories(deps, { limit: 200 })
  return items
}

const find = async (id: string) => (await allCategories()).find((category) => category.id === id)

describe('tạo nhóm hàng', () => {
  it('tạo được nhóm cha, con, cháu', async () => {
    const root = await create(unique('Văn phòng phẩm'))
    const child = await create('Bút', root.id)
    const grandchild = await create('Bút bi', child.id)

    expect(await find(grandchild.id)).toEqual({ id: grandchild.id, name: 'Bút bi', parentId: child.id })
  })

  it('gán được hàng hoá vào nhóm con', async () => {
    const child = await create('Vở', (await create(unique('Giấy'))).id)

    const productId = await createProduct({ categoryId: child.id })

    const product = await db.select().from(products).where(eq(products.id, productId)).get()
    expect(product?.categoryId).toBe(child.id)
  })

  it('nhóm cha không tồn tại → NOT_FOUND', async () => {
    await expect(create(unique('Mồ côi'), 'khong-co')).rejects.toThrow(failsWith(ErrorCode.NotFound))
  })

  it.each([
    ['nhóm gốc', false],
    ['nhóm con', true],
  ])('R4: hai %s cùng cha không trùng tên, không phân biệt hoa thường', async (_label, nested) => {
    const parentId = nested ? (await create(unique('Cha'))).id : null
    const name = unique('Đồ uống')
    await create(name, parentId)

    await expect(create(name.toUpperCase(), parentId)).rejects.toThrow(
      failsWith(ErrorCode.DuplicateCategoryName),
    )
  })

  it('khác dấu hoặc khác cha thì không tính là trùng', async () => {
    const parent = await create(unique('Nội thất'))
    await create('Bàn', parent.id)

    await expect(create('Bán', parent.id)).resolves.toMatchObject({ name: 'Bán' })
    await expect(create('Bàn', (await create(unique('Khác'))).id)).resolves.toMatchObject({ name: 'Bàn' })
  })

  it('R4: hai request cùng tạo một tên thì chỉ một bên thành công', async () => {
    const name = unique('Trùng')

    const results = await Promise.allSettled([create(name), create(name)])

    expectOneRejected(results, ErrorCode.DuplicateCategoryName)
  })
})

describe('sửa nhóm hàng', () => {
  it('đổi tên và chuyển sang nhóm cha khác', async () => {
    const parent = await create(unique('Cha mới'))
    const category = await create(unique('Tên cũ'))

    const updated = await updateCategory(deps, category.id, { name: 'Tên mới', parentId: parent.id })

    expect(updated).toEqual({ id: category.id, name: 'Tên mới', parentId: parent.id })
    expect(await find(category.id)).toEqual(updated)
  })

  it('chỉ sửa trường được gửi lên', async () => {
    const parent = await create(unique('Cha'))
    const category = await create('Con', parent.id)

    await updateCategory(deps, category.id, { name: 'Con đổi tên' })
    await expect(find(category.id)).resolves.toMatchObject({ name: 'Con đổi tên', parentId: parent.id })

    const name = unique('Lên gốc')
    await updateCategory(deps, category.id, { name })
    await updateCategory(deps, category.id, { parentId: null })
    await expect(find(category.id)).resolves.toMatchObject({ name, parentId: null })
  })

  it('đổi tên sang tên của nhóm cùng cha → DUPLICATE_CATEGORY_NAME', async () => {
    const parent = await create(unique('Cha'))
    await create('Một', parent.id)
    const two = await create('Hai', parent.id)

    await expect(updateCategory(deps, two.id, { name: 'MỘT' })).rejects.toThrow(
      failsWith(ErrorCode.DuplicateCategoryName),
    )
  })

  it('chuyển vào nơi đã có nhóm trùng tên → DUPLICATE_CATEGORY_NAME', async () => {
    const [first, second] = [await create(unique('A')), await create(unique('B'))]
    await create('Chung', first.id)
    const other = await create('Chung', second.id)

    await expect(updateCategory(deps, other.id, { parentId: first.id })).rejects.toThrow(
      failsWith(ErrorCode.DuplicateCategoryName),
    )
  })

  it('R4: không chuyển được vào chính nó hay con cháu của nó → CATEGORY_CYCLE', async () => {
    const root = await create(unique('Gốc'))
    const child = await create('Con', root.id)
    const grandchild = await create('Cháu', child.id)

    for (const parentId of [root.id, child.id, grandchild.id]) {
      await expect(updateCategory(deps, root.id, { parentId })).rejects.toThrow(
        failsWith(ErrorCode.CategoryCycle),
      )
    }
    await expect(find(root.id)).resolves.toMatchObject({ parentId: null })
  })

  it('R4: hai nhóm chuyển vào nhau cùng lúc không tạo vòng', async () => {
    const [first, second] = [await create(unique('Một')), await create(unique('Hai'))]

    const results = await Promise.allSettled([
      updateCategory(deps, first.id, { parentId: second.id }),
      updateCategory(deps, second.id, { parentId: first.id }),
    ])

    expectOneRejected(results, ErrorCode.CategoryCycle)
  })

  it.each([{ name: 'x' }, { parentId: null }])('nhóm không tồn tại → NOT_FOUND (%o)', async (input) => {
    await expect(updateCategory(deps, 'khong-co', input)).rejects.toThrow(failsWith(ErrorCode.NotFound))
  })

  it('nhóm cha không tồn tại → NOT_FOUND', async () => {
    const category = await create(unique('Nhóm'))

    await expect(updateCategory(deps, category.id, { parentId: 'khong-co' })).rejects.toThrow(
      failsWith(ErrorCode.NotFound),
    )
  })
})

describe('xoá nhóm hàng', () => {
  it('xoá được nhóm không có nhóm con và không có hàng', async () => {
    const category = await create(unique('Bỏ'))

    await deleteCategory(deps, category.id)

    expect(await find(category.id)).toBeUndefined()
  })

  it('R4: còn nhóm con → CATEGORY_IN_USE', async () => {
    const parent = await create(unique('Cha'))
    await create('Con', parent.id)

    await expect(deleteCategory(deps, parent.id)).rejects.toThrow(failsWith(ErrorCode.CategoryInUse))
  })

  it('R4: còn hàng hoá → CATEGORY_IN_USE', async () => {
    const category = await create(unique('Có hàng'))
    await createProduct({ categoryId: category.id })

    await expect(deleteCategory(deps, category.id)).rejects.toThrow(failsWith(ErrorCode.CategoryInUse))
    expect(await find(category.id)).toBeDefined()
  })

  it('nhóm không tồn tại → NOT_FOUND', async () => {
    await expect(deleteCategory(deps, 'khong-co')).rejects.toThrow(failsWith(ErrorCode.NotFound))
  })
})

describe('danh sách nhóm hàng', () => {
  it('phân trang bằng cursor, đi hết không thiếu không lặp', async () => {
    for (let index = 0; index < 3; index++) await create(unique('Trang'))

    const seen: string[] = []
    let cursor: string | undefined
    do {
      const page = await listCategories(deps, { limit: 2, ...(cursor && { cursor }) })
      expect(page.items.length).toBeLessThanOrEqual(2)
      seen.push(...page.items.map((category) => category.id))
      cursor = page.nextCursor ?? undefined
    } while (cursor)

    expect(seen).toEqual((await allCategories()).map((category) => category.id))
  })

  it('cursor hỏng → VALIDATION_ERROR', async () => {
    await expect(listCategories(deps, { limit: 10, cursor: '!!!' })).rejects.toThrow(
      failsWith(ErrorCode.ValidationError),
    )
  })
})
