import {
  CreateWarehouseInput,
  IdParams,
  PageQuery,
  UpdateWarehouseInput,
  Warehouse,
  WarehouseList,
} from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import {
  activateWarehouse,
  createWarehouse,
  deactivateWarehouse,
  listWarehouses,
  setDefaultWarehouse,
  updateWarehouse,
} from '../../services/warehouses'
import { defineRoute } from '../define-route'

const notFound = { 404: { description: 'Không tìm thấy' } }
const done = { 204: { description: 'Đã thực hiện' }, ...notFound }
const saved = { content: { 'application/json': { schema: Warehouse } }, description: 'Kho đã lưu' }

const listRoute = defineRoute({
  method: 'get',
  path: '/warehouses',
  auth: 'admin',
  request: { query: PageQuery },
  responses: { 200: { content: { 'application/json': { schema: WarehouseList } }, description: 'Kho' } },
})

const createWarehouseRoute = defineRoute({
  method: 'post',
  path: '/warehouses',
  auth: 'admin',
  request: { body: { content: { 'application/json': { schema: CreateWarehouseInput } } } },
  responses: { 201: saved, ...notFound },
})

const updateRoute = defineRoute({
  method: 'patch',
  path: '/warehouses/{id}',
  auth: 'admin',
  request: { params: IdParams, body: { content: { 'application/json': { schema: UpdateWarehouseInput } } } },
  responses: { 200: saved, ...notFound },
})

const setDefaultRoute = defineRoute({
  method: 'post',
  path: '/warehouses/{id}/set-default',
  auth: 'admin',
  request: { params: IdParams },
  responses: { ...done, 409: { description: 'Kho đã ngừng hoặc là kho tổng' } },
})

const activateRoute = defineRoute({
  method: 'post',
  path: '/warehouses/{id}/activate',
  auth: 'admin',
  request: { params: IdParams },
  responses: done,
})

const deactivateRoute = defineRoute({
  method: 'post',
  path: '/warehouses/{id}/deactivate',
  auth: 'admin',
  request: { params: IdParams },
  responses: { ...done, 409: { description: 'Kho mặc định hoặc còn tồn' } },
})

export function registerWarehouseRoutes(app: App): void {
  app.openapi(listRoute, async (c) => c.json(await listWarehouses(c.var.deps, c.req.valid('query')), 200))
  app.openapi(createWarehouseRoute, async (c) =>
    c.json(await createWarehouse(c.var.deps, c.var.actor, c.req.valid('json')), 201),
  )
  app.openapi(updateRoute, async (c) => {
    const { id } = c.req.valid('param')
    return c.json(await updateWarehouse(c.var.deps, c.var.actor, id, c.req.valid('json')), 200)
  })
  app.openapi(setDefaultRoute, async (c) => {
    await setDefaultWarehouse(c.var.deps, c.var.actor, c.req.valid('param').id)
    return c.body(null, 204)
  })
  app.openapi(activateRoute, async (c) => {
    await activateWarehouse(c.var.deps, c.var.actor, c.req.valid('param').id)
    return c.body(null, 204)
  })
  app.openapi(deactivateRoute, async (c) => {
    await deactivateWarehouse(c.var.deps, c.var.actor, c.req.valid('param').id)
    return c.body(null, 204)
  })
}
