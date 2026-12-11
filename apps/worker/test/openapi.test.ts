import { ErrorResponse, SessionList } from '@kimhuyhoang/shared'
import { describe, expect, it } from 'vitest'
import openApiDocument from '../openapi.json'
import { routeRegistry } from '../src/routes/define-route'
import '../src/app'
import { call, cookieFor } from './factories/http'
import { createUser } from './factories/users'

interface Operation {
  security?: Record<string, string[]>[]
  parameters?: { name: string; in: string }[]
  responses: Record<string, { content?: { 'application/json'?: { schema: unknown } } }>
}

// File này được trả nguyên văn ở /api/v1/openapi.json; `pnpm api:check` giữ nó khớp với route.
const paths = openApiDocument.paths as unknown as Record<string, Record<string, Operation>>

const operations = routeRegistry.map((route) => ({
  ...route,
  operation: paths[`/api/v1${route.path}`]?.[route.method],
}))

const errorRef = { $ref: '#/components/schemas/ErrorResponse' }

describe('tài liệu OpenAPI', () => {
  it('mô tả đủ và chỉ các route đã đăng ký', () => {
    const documented = Object.entries(paths).flatMap(([path, methods]) =>
      Object.keys(methods).map((method) => `${method} ${path}`),
    )

    expect(documented.sort()).toEqual(routeRegistry.map((r) => `${r.method} /api/v1${r.path}`).sort())
  })

  it.each(operations)('$method $path: mọi lỗi theo định dạng chung', ({ auth, operation }) => {
    const responses = Object.entries(operation?.responses ?? {})
    const errors = responses.filter(([status]) => Number(status) >= 400)
    const statuses = errors.map(([status]) => status)

    for (const [, response] of errors) {
      expect(response.content?.['application/json']?.schema).toEqual(errorRef)
    }
    expect(statuses).toContain('500')
    if (auth !== 'public') expect(statuses).toContain('401')
    if (auth === 'admin') expect(statuses).toContain('403')
  })

  it.each(operations)('$method $path: khai báo cách xác thực theo quyền', ({ auth, scopes, operation }) => {
    const cookie = { sessionCookie: [] }
    const expected = scopes.length > 0 ? [cookie, { apiToken: [] }] : [cookie]

    expect(operation?.security).toEqual(auth === 'public' ? undefined : expected)
  })

  it('mô tả cookie phiên và tham số phân trang', () => {
    expect(openApiDocument.components).toMatchObject({
      securitySchemes: {
        sessionCookie: { type: 'apiKey', in: 'cookie', name: 'sid' },
        apiToken: { type: 'http', scheme: 'bearer' },
      },
    })
    const parameters = paths['/api/v1/users/{id}/sessions']?.get?.parameters
    expect(parameters?.map((p) => `${p.in}:${p.name}`)).toEqual(['path:id', 'query:limit', 'query:cursor'])
  })
})

describe('response thật khớp schema', () => {
  it('danh sách phân trang theo limit và cursor', async () => {
    const admin = await createUser({ role: 'ADMIN' })
    const cookie = await cookieFor(admin.username)
    await cookieFor(admin.username)
    const url = `/users/${admin.id}/sessions?limit=1`

    const first = SessionList.parse(await (await call('GET', url, { cookie })).json())
    const next = await call('GET', `${url}&cursor=${first.nextCursor ?? ''}`, { cookie })
    const second = SessionList.parse(await next.json())

    expect(first.items).toHaveLength(1)
    expect(second.items).toHaveLength(1)
    expect(second.items[0]?.id).not.toBe(first.items[0]?.id)
    expect(second.nextCursor).toBeNull()
  })

  it.each(['limit=201', 'limit=0', 'cursor=hong'])('%s → 400 VALIDATION_ERROR', async (query) => {
    const admin = await createUser({ role: 'ADMIN' })
    const cookie = await cookieFor(admin.username)

    const response = await call('GET', `/users/${admin.id}/sessions?${query}`, { cookie })

    expect(response.status).toBe(400)
    expect(ErrorResponse.parse(await response.json()).error.code).toBe('VALIDATION_ERROR')
  })
})
