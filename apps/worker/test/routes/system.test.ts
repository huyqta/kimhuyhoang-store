import { Health } from '@kimhuyhoang/shared'
import { exports } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import packageJson from '../../package.json'

const get = (path: string) => exports.default.fetch(`http://localhost/api/v1${path}`)

describe('GET /api/v1/health', () => {
  it('trả phiên bản và thời gian Unix ms', async () => {
    const before = Date.now()

    const response = await get('/health')

    expect(response.status).toBe(200)
    const body = Health.strict().parse(await response.json())
    expect(body.version).toBe(packageJson.version)
    expect(body.time).toBeGreaterThanOrEqual(before)
    expect(body.time).toBeLessThanOrEqual(Date.now())
  })
})
