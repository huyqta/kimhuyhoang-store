import { createRoute, type RouteConfig } from '@hono/zod-openapi'
import { requireAuth } from '../middleware/require-auth'

export type Auth = 'public' | 'user' | 'admin'

/** Mọi route đã khai báo; test ma trận quyền đọc danh sách này. */
export const routeRegistry: { method: RouteConfig['method']; path: string; auth: Auth }[] = []

export function defineRoute<R extends Omit<RouteConfig, 'middleware'>>(definition: R & { auth: Auth }) {
  const { auth, ...route } = definition
  routeRegistry.push({ method: route.method, path: route.path, auth })

  const body = route.request?.body
  const config = {
    ...route,
    // Không `required` thì request thiếu Content-Type bỏ qua validate và handler nhận {}.
    ...(body && { request: { ...route.request, body: { ...body, required: true } } }),
    middleware: auth === 'public' ? [] : [requireAuth(auth)],
  } as RouteConfig

  // Trả về đúng kiểu R: zod-openapi suy kiểu của `c.req.valid()` và response từ đó.
  return createRoute(config) as unknown as ReturnType<typeof createRoute<R['path'], R>>
}
