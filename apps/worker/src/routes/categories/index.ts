import {
  Category,
  CategoryInput,
  CategoryList,
  IdParams,
  PageQuery,
  UpdateCategoryInput,
} from '@kimhuyhoang/shared'
import type { App } from '../../create-app'
import { createCategory, deleteCategory, listCategories, updateCategory } from '../../services/categories'
import { defineRoute } from '../define-route'

const notFound = { 404: { description: 'Không tìm thấy' } }
const saved = { content: { 'application/json': { schema: Category } }, description: 'Nhóm hàng đã lưu' }

// Nhóm hàng dùng chung toàn chuỗi nên không lọc theo cửa hàng.
const listRoute = defineRoute({
  method: 'get',
  path: '/categories',
  auth: 'user',
  scopes: ['products:read'],
  request: { query: PageQuery },
  responses: {
    200: { content: { 'application/json': { schema: CategoryList } }, description: 'Nhóm hàng' },
  },
})

const createCategoryRoute = defineRoute({
  method: 'post',
  path: '/categories',
  auth: 'admin',
  request: { body: { content: { 'application/json': { schema: CategoryInput } } } },
  responses: { 201: saved, ...notFound, 409: { description: 'Trùng tên trong nhóm cha' } },
})

const updateRoute = defineRoute({
  method: 'patch',
  path: '/categories/{id}',
  auth: 'admin',
  request: {
    params: IdParams,
    body: { content: { 'application/json': { schema: UpdateCategoryInput } } },
  },
  responses: { 200: saved, ...notFound, 409: { description: 'Trùng tên hoặc tạo thành vòng' } },
})

const deleteRoute = defineRoute({
  method: 'delete',
  path: '/categories/{id}',
  auth: 'admin',
  request: { params: IdParams },
  responses: {
    204: { description: 'Đã xoá' },
    ...notFound,
    409: { description: 'Nhóm còn nhóm con hoặc hàng hoá' },
  },
})

export function registerCategoryRoutes(app: App): void {
  app.openapi(listRoute, async (c) => c.json(await listCategories(c.var.deps, c.req.valid('query')), 200))
  app.openapi(createCategoryRoute, async (c) =>
    c.json(await createCategory(c.var.deps, c.req.valid('json')), 201),
  )
  app.openapi(updateRoute, async (c) =>
    c.json(await updateCategory(c.var.deps, c.req.valid('param').id, c.req.valid('json')), 200),
  )
  app.openapi(deleteRoute, async (c) => {
    await deleteCategory(c.var.deps, c.req.valid('param').id)
    return c.body(null, 204)
  })
}
