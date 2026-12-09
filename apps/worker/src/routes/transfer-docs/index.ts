import {
  CreateTransferDocInput,
  IdParams,
  TransferDoc,
  TransferDocList,
  TransferDocQuery,
} from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { createTransferDoc, getTransferDoc, listTransferDocs } from '../../services/inventory-docs'
import { defineRoute } from '../define-route'

const saved = { content: { 'application/json': { schema: TransferDoc } }, description: 'Phiếu chuyển kho' }

// F4, R7: chỉ Admin tạo phiếu chuyển; cửa hàng của phiếu (kho nguồn) lấy từ phiên (R12).
const listRoute = defineRoute({
  method: 'get',
  path: '/transfer-docs',
  auth: 'admin',
  request: { query: TransferDocQuery },
  responses: {
    200: { content: { 'application/json': { schema: TransferDocList } }, description: 'Phiếu chuyển kho' },
  },
})

const getRoute = defineRoute({
  method: 'get',
  path: '/transfer-docs/{id}',
  auth: 'admin',
  request: { params: IdParams },
  responses: { 200: saved, 404: { description: 'Không tìm thấy phiếu' } },
})

// R13: gửi lại cùng `id` trả phiếu đã lưu (200), không chuyển hàng lần hai.
const createRoute = defineRoute({
  method: 'post',
  path: '/transfer-docs',
  auth: 'admin',
  request: { body: { content: { 'application/json': { schema: CreateTransferDocInput } } } },
  responses: {
    200: { ...saved, description: 'Phiếu đã được lưu từ lần gửi trước' },
    201: saved,
    404: { description: 'Không tìm thấy hàng' },
    409: { description: 'Không đủ tồn kho (R3) hoặc kho không dùng được' },
  },
})

export function registerTransferDocRoutes(app: App): void {
  app.openapi(listRoute, async (c) =>
    c.json(await listTransferDocs(c.var.deps, c.var.actor, c.req.valid('query')), 200),
  )
  app.openapi(getRoute, async (c) =>
    c.json(await getTransferDoc(c.var.deps, c.var.actor, c.req.valid('param').id), 200),
  )
  app.openapi(createRoute, async (c) => {
    const { doc, replayed } = await createTransferDoc(c.var.deps, c.var.actor, c.req.valid('json'))
    return c.json(doc, replayed ? 200 : 201)
  })
}
