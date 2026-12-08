import { IdParams, ImageFile, PRODUCT_IMAGE_TYPES, ProductForAdmin } from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { getProductImage, removeProductImage, setProductImage } from '../../services/products'
import { defineRoute } from '../define-route'

const file = Object.fromEntries(PRODUCT_IMAGE_TYPES.map((type) => [type, { schema: ImageFile }]))
const notFound = { 404: { description: 'Không tìm thấy' } }
const saved = { content: { 'application/json': { schema: ProductForAdmin } }, description: 'Hàng đã lưu' }

const uploadRoute = defineRoute({
  method: 'put',
  path: '/products/{id}/image',
  auth: 'admin',
  request: { params: IdParams, body: { content: file } },
  responses: { 200: saved, ...notFound },
})

const removeRoute = defineRoute({
  method: 'delete',
  path: '/products/{id}/image',
  auth: 'admin',
  request: { params: IdParams },
  responses: { 200: saved, ...notFound },
})

// Ảnh đi qua API nên phải đăng nhập mới xem được; bucket không công khai.
const getRoute = defineRoute({
  method: 'get',
  path: '/product-images/{id}',
  auth: 'user',
  request: { params: IdParams },
  responses: { 200: { content: file, description: 'Ảnh' }, ...notFound },
})

export function registerProductImageRoutes(app: App): void {
  app.openapi(uploadRoute, async (c) => {
    const { id } = c.req.valid('param')
    const contentType = c.req.header('content-type') ?? ''
    const bytes = new Uint8Array(await c.req.arrayBuffer())
    return c.json(await setProductImage(c.var.deps, c.var.actor, id, { contentType, bytes }), 200)
  })
  app.openapi(removeRoute, async (c) =>
    c.json(await removeProductImage(c.var.deps, c.var.actor, c.req.valid('param').id), 200),
  )
  app.openapi(getRoute, async (c) => {
    const { body, contentType } = await getProductImage(c.var.deps, c.req.valid('param').id)
    // Mỗi lần tải lên có khoá mới, nên trình duyệt giữ được lâu và đỡ tốn lượt request.
    return c.body(body, 200, {
      'content-type': contentType,
      'cache-control': 'private, max-age=31536000, immutable',
    })
  })
}
