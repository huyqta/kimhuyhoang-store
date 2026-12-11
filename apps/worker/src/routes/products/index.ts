import {
  CreateProductInput,
  IdParams,
  Product,
  ProductForAdmin,
  ProductList,
  ProductQuery,
  UpdateProductInput,
} from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import {
  activateProduct,
  createProduct,
  deactivateProduct,
  deleteProduct,
  getProduct,
  listProducts,
  updateProduct,
} from '../../services/products'
import { defineRoute } from '../define-route'

const notFound = { 404: { description: 'Không tìm thấy' } }
const done = { 204: { description: 'Đã thực hiện' }, ...notFound }
const saved = { content: { 'application/json': { schema: ProductForAdmin } }, description: 'Hàng đã lưu' }
const duplicate = { 409: { description: 'Trùng mã hàng hoặc mã vạch' } }

// Danh mục hàng dùng chung toàn chuỗi; response theo vai trò (R12).
const listRoute = defineRoute({
  method: 'get',
  path: '/products',
  auth: 'user',
  scopes: ['products:read'],
  request: { query: ProductQuery },
  responses: { 200: { content: { 'application/json': { schema: ProductList } }, description: 'Hàng hoá' } },
})

const getRoute = defineRoute({
  method: 'get',
  path: '/products/{id}',
  auth: 'user',
  scopes: ['products:read'],
  request: { params: IdParams },
  responses: {
    200: { content: { 'application/json': { schema: Product } }, description: 'Hàng hoá' },
    ...notFound,
  },
})

const createProductRoute = defineRoute({
  method: 'post',
  path: '/products',
  auth: 'admin',
  request: { body: { content: { 'application/json': { schema: CreateProductInput } } } },
  responses: { 201: saved, ...notFound, ...duplicate },
})

const updateRoute = defineRoute({
  method: 'patch',
  path: '/products/{id}',
  auth: 'admin',
  request: { params: IdParams, body: { content: { 'application/json': { schema: UpdateProductInput } } } },
  responses: { 200: saved, ...notFound, ...duplicate },
})

const deleteRoute = defineRoute({
  method: 'delete',
  path: '/products/{id}',
  auth: 'admin',
  request: { params: IdParams },
  responses: { ...done, 409: { description: 'Hàng đã có giao dịch' } },
})

const activateRoute = defineRoute({
  method: 'post',
  path: '/products/{id}/activate',
  auth: 'admin',
  request: { params: IdParams },
  responses: done,
})

const deactivateRoute = defineRoute({
  method: 'post',
  path: '/products/{id}/deactivate',
  auth: 'admin',
  request: { params: IdParams },
  responses: done,
})

export function registerProductRoutes(app: App): void {
  app.openapi(listRoute, async (c) =>
    c.json(await listProducts(c.var.deps, c.var.actor, c.req.valid('query')), 200),
  )
  app.openapi(getRoute, async (c) =>
    c.json(await getProduct(c.var.deps, c.var.actor, c.req.valid('param').id), 200),
  )
  app.openapi(createProductRoute, async (c) =>
    c.json(await createProduct(c.var.deps, c.var.actor, c.req.valid('json')), 201),
  )
  app.openapi(updateRoute, async (c) => {
    const { id } = c.req.valid('param')
    return c.json(await updateProduct(c.var.deps, c.var.actor, id, c.req.valid('json')), 200)
  })
  app.openapi(deleteRoute, async (c) => {
    await deleteProduct(c.var.deps, c.var.actor, c.req.valid('param').id)
    return c.body(null, 204)
  })
  app.openapi(activateRoute, async (c) => {
    await activateProduct(c.var.deps, c.var.actor, c.req.valid('param').id)
    return c.body(null, 204)
  })
  app.openapi(deactivateRoute, async (c) => {
    await deactivateProduct(c.var.deps, c.var.actor, c.req.valid('param').id)
    return c.body(null, 204)
  })
}
