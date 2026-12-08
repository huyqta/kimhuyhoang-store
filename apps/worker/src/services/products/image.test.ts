import { ErrorCode, PRODUCT_IMAGE_MAX_BYTES } from '@kimhuyhoang/shared'
import { env } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { changeStock, createProduct, createWarehouse, db } from '../../../test/factories/catalog'
import { JPEG, PNG } from '../../../test/factories/images'
import { signIn, testDeps } from '../../../test/factories/users'
import { products } from '../../db/schema/catalog'
import { auditLogs } from '../../db/schema/documents'
import type { Actor } from '../deps'
import { deleteProduct, getProduct, getProductImage, removeProductImage, setProductImage } from '.'

const { deps, clock } = testDeps()
let admin: Actor
let staff: Actor

beforeAll(async () => {
  admin = (await signIn(deps, { role: 'ADMIN' })).actor
  staff = (await signIn(deps)).actor
})

const png = { contentType: 'image/png', bytes: PNG }
const failsWith = (code: ErrorCode) => expect.objectContaining({ code }) as Error
const storedKeys = async () => (await env.BUCKET.list()).objects.map((object) => object.key)
const imageKeyOf = async (id: string) =>
  (await db.select().from(products).where(eq(products.id, id)).get())?.imageKey
const auditOf = async (id: string) =>
  (await db.select().from(auditLogs).where(eq(auditLogs.entityId, id))).map((row) => row.action)

/** Hàng đã có ảnh. */
async function withImage() {
  const id = await createProduct()
  const { imageKey } = await setProductImage(deps, admin, id, png)
  return { id, imageKey }
}

/** Actor không có trong bảng users: câu ghi audit lỗi khoá ngoại. */
const ghost = (): Actor => ({ ...admin, userId: 'khong-co' })

describe('gắn ảnh', () => {
  it('lưu ảnh lên R2, ghi image_key và audit; xem lại đúng nội dung', async () => {
    const id = await createProduct()
    clock.now += 1000

    const product = await setProductImage(deps, admin, id, png)

    expect(product.imageKey).not.toBe('')
    expect(await imageKeyOf(id)).toBe(product.imageKey)
    expect(await getProduct(deps, staff, id)).toMatchObject({ imageKey: product.imageKey })
    expect((await db.select().from(products).where(eq(products.id, id)).get())?.updatedAt).toBe(clock.now)
    expect(await auditOf(id)).toEqual(['product.image.set'])

    const image = await getProductImage(deps, product.imageKey)
    expect(image.contentType).toBe('image/png')
    expect(new Uint8Array(await new Response(image.body).arrayBuffer())).toEqual(PNG)
  })

  it('thay ảnh thì đổi khoá và xoá ảnh cũ', async () => {
    const { id, imageKey } = await withImage()

    const replaced = await setProductImage(deps, admin, id, { contentType: 'image/jpeg', bytes: JPEG })

    expect(replaced.imageKey).not.toBe(imageKey)
    await expect(getProductImage(deps, imageKey)).rejects.toThrow(failsWith(ErrorCode.NotFound))
    expect((await getProductImage(deps, replaced.imageKey)).contentType).toBe('image/jpeg')
  })

  it('hàng không tồn tại → NOT_FOUND, không để lại file hay audit', async () => {
    const before = await storedKeys()

    await expect(setProductImage(deps, admin, 'khong-co', png)).rejects.toThrow(failsWith(ErrorCode.NotFound))

    expect(await storedKeys()).toEqual(before)
    expect(await auditOf('khong-co')).toEqual([])
  })

  it.each([
    ['loại không nhận', { contentType: 'image/svg+xml', bytes: PNG }],
    ['nội dung không phải ảnh', { contentType: 'image/png', bytes: new TextEncoder().encode('<html>') }],
    ['nội dung khác loại khai báo', { contentType: 'image/jpeg', bytes: PNG }],
    ['quá 2 MB', { contentType: 'image/png', bytes: oversized() }],
  ])('%s → VALIDATION_ERROR, không lưu gì', async (_label, file) => {
    const id = await createProduct()
    const before = await storedKeys()

    await expect(setProductImage(deps, admin, id, file)).rejects.toThrow(failsWith(ErrorCode.ValidationError))

    expect(await storedKeys()).toEqual(before)
    expect(await imageKeyOf(id)).toBeNull()
  })

  it('R2: ghi audit lỗi thì giữ ảnh cũ và không để lại file thừa', async () => {
    const { id, imageKey } = await withImage()
    const before = await storedKeys()

    await expect(setProductImage(deps, ghost(), id, png)).rejects.toThrow()

    expect(await imageKeyOf(id)).toBe(imageKey)
    expect(await storedKeys()).toEqual(before)
  })
})

function oversized() {
  const bytes = new Uint8Array(PRODUCT_IMAGE_MAX_BYTES + 1)
  bytes.set(PNG)
  return bytes
}

describe('gỡ ảnh, xoá hàng', () => {
  it('gỡ ảnh: bỏ image_key, xoá file, ghi audit', async () => {
    const { id, imageKey } = await withImage()

    await removeProductImage(deps, admin, id)

    expect(await imageKeyOf(id)).toBeNull()
    expect(await getProduct(deps, staff, id)).toMatchObject({ imageKey: '' })
    await expect(getProductImage(deps, imageKey)).rejects.toThrow(failsWith(ErrorCode.NotFound))
    expect(await auditOf(id)).toEqual(['product.image.set', 'product.image.remove'])
  })

  it('gỡ ảnh hàng không tồn tại → NOT_FOUND', async () => {
    await expect(removeProductImage(deps, admin, 'khong-co')).rejects.toThrow(failsWith(ErrorCode.NotFound))
  })

  it('xoá hàng thì xoá luôn ảnh', async () => {
    const { id, imageKey } = await withImage()

    await deleteProduct(deps, admin, id)

    await expect(getProductImage(deps, imageKey)).rejects.toThrow(failsWith(ErrorCode.NotFound))
  })

  it('R10: hàng đã có giao dịch không xoá được thì ảnh vẫn còn', async () => {
    const { id, imageKey } = await withImage()
    await changeStock(id, await createWarehouse(), 0).run()

    await expect(deleteProduct(deps, admin, id)).rejects.toThrow(failsWith(ErrorCode.ProductInUse))

    await expect(getProductImage(deps, imageKey)).resolves.toMatchObject({ contentType: 'image/png' })
  })
})
