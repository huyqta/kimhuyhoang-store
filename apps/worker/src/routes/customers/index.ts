import {
  CreateCustomerInput,
  Customer,
  CustomerList,
  CustomerQuery,
  IdParams,
  UpdateCustomerInput,
} from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import {
  createCustomer,
  deleteCustomer,
  getCustomer,
  listCustomers,
  updateCustomer,
} from '../../services/customers'
import { defineRoute } from '../define-route'

const notFound = { 404: { description: 'Không tìm thấy' } }
const one = { content: { 'application/json': { schema: Customer } }, description: 'Khách hàng' }
const duplicate = { 409: { description: 'Trùng số điện thoại' } }

// Khách hàng dùng chung toàn chuỗi nên không lọc theo cửa hàng.
const listRoute = defineRoute({
  method: 'get',
  path: '/customers',
  auth: 'user',
  scopes: ['customers:read'],
  request: { query: CustomerQuery },
  responses: {
    200: { content: { 'application/json': { schema: CustomerList } }, description: 'Khách hàng' },
  },
})

const getRoute = defineRoute({
  method: 'get',
  path: '/customers/{id}',
  auth: 'user',
  scopes: ['customers:read'],
  request: { params: IdParams },
  responses: { 200: one, ...notFound },
})

const createCustomerRoute = defineRoute({
  method: 'post',
  path: '/customers',
  auth: 'user',
  request: { body: { content: { 'application/json': { schema: CreateCustomerInput } } } },
  responses: { 201: one, ...duplicate },
})

const updateRoute = defineRoute({
  method: 'patch',
  path: '/customers/{id}',
  auth: 'user',
  request: { params: IdParams, body: { content: { 'application/json': { schema: UpdateCustomerInput } } } },
  responses: { 200: one, ...notFound, ...duplicate },
})

const deleteRoute = defineRoute({
  method: 'delete',
  path: '/customers/{id}',
  auth: 'admin',
  request: { params: IdParams },
  responses: { 204: { description: 'Đã xoá' }, ...notFound, 409: { description: 'Khách đã có giao dịch' } },
})

export function registerCustomerRoutes(app: App): void {
  app.openapi(listRoute, async (c) => c.json(await listCustomers(c.var.deps, c.req.valid('query')), 200))
  app.openapi(getRoute, async (c) => c.json(await getCustomer(c.var.deps, c.req.valid('param').id), 200))
  app.openapi(createCustomerRoute, async (c) =>
    c.json(await createCustomer(c.var.deps, c.var.actor, c.req.valid('json')), 201),
  )
  app.openapi(updateRoute, async (c) => {
    const { id } = c.req.valid('param')
    return c.json(await updateCustomer(c.var.deps, c.var.actor, id, c.req.valid('json')), 200)
  })
  app.openapi(deleteRoute, async (c) => {
    await deleteCustomer(c.var.deps, c.var.actor, c.req.valid('param').id)
    return c.body(null, 204)
  })
}
