import { createRoute, type RouteConfig } from '@hono/zod-openapi'
import { ErrorResponse } from '@kimhuyhoang/shared'
import { requireAuth } from '../middleware/require-auth'
import { SESSION_SECURITY_SCHEME } from '../middleware/session-cookie'

export type Auth = 'public' | 'user' | 'admin'

/** Mọi route đã khai báo; test ma trận quyền đọc danh sách này. */
export const routeRegistry: { method: RouteConfig['method']; path: string; auth: Auth }[] = []

/** Lỗi mà middleware chung có thể trả, cộng lỗi route tự khai; tất cả cùng một định dạng. */
function withErrorResponses({ method, request, responses }: RouteConfig, auth: Auth) {
  const common = {
    ...(request && { 400: 'Dữ liệu không hợp lệ' }),
    ...(auth !== 'public' && { 401: 'Chưa đăng nhập' }),
    // requireSameOrigin chặn mọi thao tác ghi khác nguồn.
    ...((auth === 'admin' || method !== 'get') && { 403: 'Không có quyền' }),
    500: 'Lỗi hệ thống',
  }
  const all: RouteConfig['responses'] = { ...responses }
  for (const [status, description] of Object.entries(common)) all[status] ??= { description }
  for (const [status, response] of Object.entries(all)) {
    if (Number(status) >= 400) {
      all[status] = { ...response, content: { 'application/json': { schema: ErrorResponse } } }
    }
  }
  return all
}

export function defineRoute<R extends Omit<RouteConfig, 'middleware'>>(definition: R & { auth: Auth }) {
  const { auth, ...route } = definition
  routeRegistry.push({ method: route.method, path: route.path, auth })

  const body = route.request?.body
  const config = {
    ...route,
    // Không `required` thì request thiếu Content-Type bỏ qua validate và handler nhận {}.
    ...(body && { request: { ...route.request, body: { ...body, required: true } } }),
    responses: withErrorResponses(route as RouteConfig, auth),
    ...(auth !== 'public' && { security: [{ [SESSION_SECURITY_SCHEME.id]: [] }] }),
    middleware: auth === 'public' ? [] : [requireAuth(auth)],
  } as RouteConfig

  // Trả về đúng kiểu R: zod-openapi suy kiểu của `c.req.valid()` và response từ đó.
  return createRoute(config) as unknown as ReturnType<typeof createRoute<R['path'], R>>
}
