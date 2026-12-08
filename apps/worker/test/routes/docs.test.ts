import { describe, expect, it } from 'vitest'
import packageJson from '../../package.json'
import { call, cookieFor } from '../factories/http'
import { createUser } from '../factories/users'

const adminCookie = async () => cookieFor((await createUser({ role: 'ADMIN' })).username)

// Chỉ script khởi tạo mở bằng thẻ trần; script CDN có thuộc tính `src`.
const inlineScript = (html: string) => html.split('<script>')[1]?.split('</script>')[0] ?? ''

async function sha256(text: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return `sha256-${btoa(String.fromCharCode(...new Uint8Array(digest)))}`
}

describe('GET /api/v1/openapi.json', () => {
  it('Admin xem được tài liệu 3.1 kèm tiền tố /api/v1', async () => {
    const response = await call('GET', '/openapi.json', { cookie: await adminCookie() })

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({
      openapi: '3.1.0',
      info: { version: packageJson.version },
      paths: { '/api/v1/health': {}, '/api/v1/docs': {} },
    })
  })
})

describe('GET /api/v1/docs', () => {
  it('Admin nhận trang Swagger UI trỏ vào openapi.json, file CDN ghim kèm SRI', async () => {
    const response = await call('GET', '/docs', { cookie: await adminCookie() })

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('text/html')
    expect(response.headers.get('cache-control')).toBe('no-transform')
    const html = await response.text()
    expect(html).toContain("url:'openapi.json'")
    const external = html.match(/<(?:script|link)\b[^>]*https:[^>]*>/g) ?? []
    expect(external).toHaveLength(2)
    for (const tag of external) {
      expect(tag).toMatch(/swagger-ui-dist@\d+\.\d+\.\d+\//)
      expect(tag).toMatch(/integrity="sha384-[A-Za-z0-9+/]{64}"/)
      expect(tag).toContain('crossorigin="anonymous"')
    }
  })

  it('CSP chỉ cho đúng hai file đã ghim và đúng script khởi tạo', async () => {
    const response = await call('GET', '/docs', { cookie: await adminCookie() })

    const csp = response.headers.get('content-security-policy') ?? ''
    const html = await response.text()
    expect(csp).toContain("default-src 'none'")
    expect(csp).toContain(`'${await sha256(inlineScript(html))}'`)
    expect(csp).toMatch(/script-src https:\/\/cdn\.jsdelivr\.net\/npm\/swagger-ui-dist@[\d.]+\/\S+\.js /)
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-/)
    expect(response.headers.get('x-frame-options')).toBe('DENY')
  })

  it('R12: User bị từ chối 403, không nhận trang', async () => {
    const cookie = await cookieFor((await createUser()).username)

    const response = await call('GET', '/docs', { cookie })

    expect(response.status).toBe(403)
    expect(await response.json()).toMatchObject({ error: { code: 'FORBIDDEN' } })
  })
})
