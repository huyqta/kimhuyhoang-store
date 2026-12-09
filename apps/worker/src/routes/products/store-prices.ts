import { IdParams, StorePrices, UpdateStorePricesInput } from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { getStorePrices, setStorePrices } from '../../services/products'
import { defineRoute } from '../define-route'

const responses = {
  200: { content: { 'application/json': { schema: StorePrices } }, description: 'Giá riêng của hàng' },
  404: { description: 'Không tìm thấy' },
}

// R12: giá của mọi cửa hàng nên chỉ Admin; nhân viên nhận giá cửa hàng mình qua `storeSalePrice`.
const getRoute = defineRoute({
  method: 'get',
  path: '/products/{id}/store-prices',
  auth: 'admin',
  request: { params: IdParams },
  responses,
})

const patchRoute = defineRoute({
  method: 'patch',
  path: '/products/{id}/store-prices',
  auth: 'admin',
  request: {
    params: IdParams,
    body: { content: { 'application/json': { schema: UpdateStorePricesInput } } },
  },
  responses,
})

export function registerStorePriceRoutes(app: App): void {
  app.openapi(getRoute, async (c) => c.json(await getStorePrices(c.var.deps, c.req.valid('param').id), 200))
  app.openapi(patchRoute, async (c) => {
    const { id } = c.req.valid('param')
    return c.json(await setStorePrices(c.var.deps, c.var.actor, id, c.req.valid('json')), 200)
  })
}
