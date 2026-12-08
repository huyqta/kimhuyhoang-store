import { env } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { app } from '../src/app'
import { createApp } from '../src/create-app'
import { type Auth, defineRoute, routeRegistry } from '../src/routes/define-route'
import { signIn, testDeps } from './factories/users'

// Chụp trước khi test thêm route giả vào registry.
const appRoutes = [...routeRegistry]

const toUrl = (path: string) => `/api/v1${path.replace(/\{[^}]+\}/g, 'x')}`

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
