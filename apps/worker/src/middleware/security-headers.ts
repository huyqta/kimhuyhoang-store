import type { MiddlewareHandler } from 'hono'
import { secureHeaders } from 'hono/secure-headers'
import { DOCS_CSP, DOCS_PATH } from '../lib/docs-page'

const withPolicy = (contentSecurityPolicy: Record<string, string[]>) =>
  secureHeaders({
    contentSecurityPolicy,
    referrerPolicy: 'strict-origin-when-cross-origin',
    strictTransportSecurity: 'max-age=31536000',
    xFrameOptions: 'DENY',
  })

const apiHeaders = withPolicy({ defaultSrc: ["'none'"], frameAncestors: ["'none'"] })
const docsHeaders = withPolicy(DOCS_CSP)

/** Header của mọi response từ Worker; riêng trang tài liệu cần tải Swagger UI nên CSP khác. */
export const securityHeaders =
  (basePath: string): MiddlewareHandler =>
  (c, next) =>
    (c.req.path === `${basePath}${DOCS_PATH}` ? docsHeaders : apiHeaders)(c, next)
