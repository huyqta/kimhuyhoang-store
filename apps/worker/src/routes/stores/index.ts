import {
  CreateStoreInput,
  IdParams,
  PageQuery,
  Store,
  StoreList,
  UpdateStoreInput,
} from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { activateStore, createStore, deactivateStore, listStores, updateStore } from '../../services/stores'
import { defineRoute } from '../define-route'

const notFound = { 404: { description: 'Không tìm thấy' } }
const done = { 204: { description: 'Đã thực hiện' }, ...notFound }
const saved = { content: { 'application/json': { schema: Store } }, description: 'Cửa hàng đã lưu' }

// Quản lý mọi cửa hàng; nhân viên đọc cửa hàng của mình qua /auth/stores.
const listRoute = defineRoute({
  method: 'get',
  path: '/stores',
  auth: 'admin',
  request: { query: PageQuery },
  responses: { 200: { content: { 'application/json': { schema: StoreList } }, description: 'Cửa hàng' } },
})

const createStoreRoute = defineRoute({
  method: 'post',
  path: '/stores',
  auth: 'admin',
  request: { body: { content: { 'application/json': { schema: CreateStoreInput } } } },
  responses: { 201: saved, 409: { description: 'Trùng mã cửa hàng' } },
})

const updateRoute = defineRoute({
  method: 'patch',
  path: '/stores/{id}',
  auth: 'admin',
  request: { params: IdParams, body: { content: { 'application/json': { schema: UpdateStoreInput } } } },
  responses: { 200: saved, ...notFound },
})

const activateRoute = defineRoute({
  method: 'post',
  path: '/stores/{id}/activate',
  auth: 'admin',
  request: { params: IdParams },
  responses: done,
})

const deactivateRoute = defineRoute({
  method: 'post',
  path: '/stores/{id}/deactivate',
  auth: 'admin',
  request: { params: IdParams },
  responses: { ...done, 409: { description: 'Kho của cửa hàng còn tồn' } },
})

export function registerStoreRoutes(app: App): void {
  app.openapi(listRoute, async (c) => c.json(await listStores(c.var.deps, c.req.valid('query')), 200))
  app.openapi(createStoreRoute, async (c) =>
    c.json(await createStore(c.var.deps, c.var.actor, c.req.valid('json')), 201),
  )
  app.openapi(updateRoute, async (c) => {
    const { id } = c.req.valid('param')
    return c.json(await updateStore(c.var.deps, c.var.actor, id, c.req.valid('json')), 200)
  })
  app.openapi(activateRoute, async (c) => {
    await activateStore(c.var.deps, c.var.actor, c.req.valid('param').id)
    return c.body(null, 204)
  })
  app.openapi(deactivateRoute, async (c) => {
    await deactivateStore(c.var.deps, c.var.actor, c.req.valid('param').id)
    return c.body(null, 204)
  })
}
