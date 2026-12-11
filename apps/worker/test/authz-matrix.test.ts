import { API_SCOPES, type ApiScope } from '@kimhuyhoang/shared'
import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { app } from '../src/app'
import { createApp } from '../src/create-app'
import { type Auth, defineRoute, routeRegistry } from '../src/routes/define-route'
import { createApiToken } from '../src/services/api-tokens'
import { createStore } from './factories/catalog'
import { signIn, testDeps } from './factories/users'

// Chụp trước khi test thêm route giả vào registry.
const appRoutes = [...routeRegistry]

const toUrl = (path: string) => `/api/v1${path.replace(/\{[^}]+\}/g, 'x')}`

/** Token còn hiệu lực của một cửa hàng mới, mang đúng các scope đưa vào. */
async function tokenWith(scopes: ApiScope[]) {
  const { deps } = testDeps(Date.now())
  const { actor } = await signIn(deps, { role: 'ADMIN' })
  const storeId = await createStore()
  const input = { name: 'Bot', storeId, scopes, expiresInDays: null }
  return (await createApiToken(deps, actor, input)).token
}

const asBot = (method: string, path: string, token: string) =>
  app.request(
    toUrl(path),
    { method: method.toUpperCase(), headers: { authorization: `Bearer ${token}` } },
    env,
  )

const protectedRoutes = appRoutes.filter((r) => r.auth !== 'public')
const scopedRoutes = protectedRoutes.filter((r) => r.scopes.length > 0)

const routeKey = (method: string, path: string) => `${method.toUpperCase()} ${path}`

describe('ma trận quyền', () => {
  it('mọi route trong app đều đăng ký qua defineRoute', () => {
    // `app.use(...)` cũng nằm trong app.routes (ALL + `*`) nhưng là middleware, không phải route.
    const handlers = app.routes.filter((r) => !(r.method === 'ALL' && r.path.endsWith('*')))
    const mounted = new Set(handlers.map((r) => routeKey(r.method, r.path)))
    const declared = new Set(
      appRoutes.map((r) => routeKey(r.method, `/api/v1${r.path.replace(/\{([^}]+)\}/g, ':$1')}`)),
    )

    expect(mounted).toEqual(declared)
  })

  it.each(appRoutes)('$method $path ($auth): không cookie', async ({ method, path, auth }) => {
    const response = await app.request(toUrl(path), { method: method.toUpperCase() }, env)

    if (auth === 'public') expect(response.status).not.toBe(401)
    else expect(response.status).toBe(401)
  })

  it.each(appRoutes.filter((r) => r.auth === 'admin'))(
    '$method $path: User gọi route admin → 403',
    async ({ method, path }) => {
      const { token } = await signIn(testDeps(Date.now()).deps)

      const response = await app.request(
        toUrl(path),
        { method: method.toUpperCase(), headers: { cookie: `sid=${token}` } },
        env,
      )

      expect(response.status).toBe(403)
    },
  )

  it('R14: danh sách route mở cho API token đúng như đã duyệt', () => {
    const opened = scopedRoutes.map((r) => `${r.scopes.join()} ${routeKey(r.method, r.path)}`)

    expect(opened.sort()).toEqual([
      'customers:read GET /customers',
      'customers:read GET /customers/{id}',
      'debt:read GET /customers/{id}/debt-ledger',
      'debt:read GET /customers/{id}/open-invoices',
      'debt:read GET /debtors',
      'debt:write POST /debt-payments',
      'products:read GET /categories',
      'products:read GET /products',
      'products:read GET /products/{id}',
      'sales:read GET /invoices',
      'sales:read GET /invoices/{id}/receipt',
      'sales:write POST /invoices',
      'stock:read GET /stock-report',
      'stock:read GET /stock-report/low-stock',
      'stock:read GET /stock-report/warehouses',
    ])
  })

  it('R14: route admin không khai scope nào', () => {
    expect(scopedRoutes.filter((r) => r.auth === 'admin')).toEqual([])
  })

  it.each(protectedRoutes.filter((r) => r.scopes.length === 0))(
    'R14: $method $path không mở cho token → 403',
    async ({ method, path }) => {
      const response = await asBot(method, path, await tokenWith([...API_SCOPES]))

      expect(response.status).toBe(403)
    },
  )

  it.each(scopedRoutes)('R14: $method $path: token thiếu scope → 403', async ({ method, path, scopes }) => {
    const others = API_SCOPES.filter((scope) => !scopes.includes(scope))

    const response = await asBot(method, path, await tokenWith(others))

    expect(response.status).toBe(403)
  })

  it.each(scopedRoutes)('R14: $method $path: token đủ scope qua được', async ({ method, path, scopes }) => {
    const response = await asBot(method, path, await tokenWith(scopes))

    expect([401, 403]).not.toContain(response.status)
    expect(response.status).toBeLessThan(500)
  })

  it.each<Auth>(['user', 'admin'])('route %s từ chối 401 khi không có cookie', async (auth) => {
    const guarded = createApp()
    guarded.openapi(
      defineRoute({
        method: 'get',
        path: `/guarded-${auth}`,
        auth,
        responses: { 200: { description: 'OK' } },
      }),
      (c) => c.body(null, 200),
    )

    const response = await guarded.request(`/api/v1/guarded-${auth}`)

    expect(response.status).toBe(401)
    expect(await response.json()).toMatchObject({ error: { code: 'UNAUTHENTICATED' } })
  })
})
