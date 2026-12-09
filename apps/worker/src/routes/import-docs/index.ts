import {
  CreateImportDocInput,
  IdParams,
  ImportDoc,
  ImportDocList,
  ImportDocQuery,
  UpdateImportDocInput,
} from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { createImportDoc, getImportDoc, listImportDocs, updateImportDoc } from '../../services/inventory-docs'
import { defineRoute } from '../define-route'

const saved = { content: { 'application/json': { schema: ImportDoc } }, description: 'Phiếu nhập' }
const notFound = { 404: { description: 'Không tìm thấy phiếu, hàng hoặc cửa hàng' } }

// F3: chỉ Admin tạo phiếu nhập; cửa hàng của phiếu lấy từ phiên (R12).
const listRoute = defineRoute({
  method: 'get',
  path: '/import-docs',
  auth: 'admin',
  request: { query: ImportDocQuery },
  responses: {
    200: { content: { 'application/json': { schema: ImportDocList } }, description: 'Phiếu nhập' },
  },
})

const getRoute = defineRoute({
  method: 'get',
  path: '/import-docs/{id}',
  auth: 'admin',
  request: { params: IdParams },
  responses: { 200: saved, ...notFound },
})

// R13: gửi lại cùng `id` trả phiếu đã lưu (200), không tạo thêm.
const createRoute = defineRoute({
  method: 'post',
  path: '/import-docs',
  auth: 'admin',
  request: { body: { content: { 'application/json': { schema: CreateImportDocInput } } } },
  responses: {
    200: { ...saved, description: 'Phiếu đã được lưu từ lần gửi trước' },
    201: saved,
    ...notFound,
    409: { description: 'Kho không dùng được cho cửa hàng này' },
  },
})

const updateRoute = defineRoute({
  method: 'put',
  path: '/import-docs/{id}',
  auth: 'admin',
  request: { params: IdParams, body: { content: { 'application/json': { schema: UpdateImportDocInput } } } },
  responses: {
    200: saved,
    ...notFound,
    409: { description: 'Phiếu đã hoàn thành hoặc kho không dùng được' },
  },
})

export function registerImportDocRoutes(app: App): void {
  app.openapi(listRoute, async (c) =>
    c.json(await listImportDocs(c.var.deps, c.var.actor, c.req.valid('query')), 200),
  )
  app.openapi(getRoute, async (c) =>
    c.json(await getImportDoc(c.var.deps, c.var.actor, c.req.valid('param').id), 200),
  )
  app.openapi(createRoute, async (c) => {
    const { doc, replayed } = await createImportDoc(c.var.deps, c.var.actor, c.req.valid('json'))
    return c.json(doc, replayed ? 200 : 201)
  })
  app.openapi(updateRoute, async (c) => {
    const { id } = c.req.valid('param')
    return c.json(await updateImportDoc(c.var.deps, c.var.actor, id, c.req.valid('json')), 200)
  })
}
