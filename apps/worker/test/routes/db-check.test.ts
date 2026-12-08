import { DbCheck } from '@kimhuyhoang/shared'
import { env, exports } from 'cloudflare:workers'
import { describe, expect, it } from 'vitest'
import { app } from '../../src/app'

const PATH = '/api/v1/system/db-check'

const call = (method: 'GET' | 'POST') => exports.default.fetch(`http://localhost${PATH}`, { method })

const parse = async (response: Response) => DbCheck.strict().parse(await response.json())

describe('/api/v1/system/db-check', () => {
  it('POST ghi vào D1 và GET đọc lại đúng giá trị', async () => {
    const before = await parse(await call('GET'))

    const posted = await call('POST')

    expect(posted.status).toBe(200)
    const written = await parse(posted)
    expect(written.count).toBe(before.count + 1)
    expect(await parse(await call('GET'))).toEqual(written)
  })

  it.each(['GET', 'POST'])('%s trả 404 và không ghi gì khi cờ không bật', async (method) => {
    const count = () => env.DB.prepare('SELECT sum(count) AS total FROM system_checks').first('total')
    const before = await count()

    const response = await app.request(PATH, { method }, { DB: env.DB })

    expect(response.status).toBe(404)
    expect(await response.json()).toMatchObject({ error: { code: 'NOT_FOUND' } })
    expect(await count()).toBe(before)
  })
})
