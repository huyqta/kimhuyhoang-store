import { CreateExportDocInput, ExportDoc, ExportDocList, ExportDocQuery, IdParams } from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { createExportDoc, getExportDoc, listExportDocs } from '../../services/inventory-docs'
import { defineRoute } from '../define-route'

const saved = { content: { 'application/json': { schema: ExportDoc } }, description: 'Phiếu xuất' }

// F4: chỉ Admin tạo phiếu xuất; cửa hàng của phiếu lấy từ phiên (R12).
const listRoute = defineRoute({
  method: 'get',
  path: '/export-docs',
  auth: 'admin',
  request: { query: ExportDocQuery },
  responses: {
    200: { content: { 'application/json': { schema: ExportDocList } }, description: 'Phiếu xuất' },
  },
})

const getRoute = defineRoute({
  method: 'get',
  path: '/export-docs/{id}',
  auth: 'admin',
  request: { params: IdParams },
  responses: { 200: saved, 404: { description: 'Không tìm thấy phiếu' } },
})

// R13: gửi lại cùng `id` trả phiếu đã lưu (200), không trừ tồn lần hai.
const createRoute = defineRoute({
  method: 'post',
  path: '/export-docs',
  auth: 'admin',
  request: { body: { content: { 'application/json': { schema: CreateExportDocInput } } } },
  responses: {
    200: { ...saved, description: 'Phiếu đã được lưu từ lần gửi trước' },
    201: saved,
    404: { description: 'Không tìm thấy hàng' },
    409: { description: 'Không đủ tồn kho (R3) hoặc kho không dùng được cho cửa hàng này' },
  },
})

export function registerExportDocRoutes(app: App): void {
  app.openapi(listRoute, async (c) =>
    c.json(await listExportDocs(c.var.deps, c.var.actor, c.req.valid('query')), 200),
  )
  app.openapi(getRoute, async (c) =>
    c.json(await getExportDoc(c.var.deps, c.var.actor, c.req.valid('param').id), 200),
  )
  app.openapi(createRoute, async (c) => {
    const { doc, replayed } = await createExportDoc(c.var.deps, c.var.actor, c.req.valid('json'))
    return c.json(doc, replayed ? 200 : 201)
  })
}
