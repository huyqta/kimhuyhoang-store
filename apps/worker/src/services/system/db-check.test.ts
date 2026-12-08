import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, it } from 'vitest'
import { createDb } from '../../db/client'
import { readDbCheck, recordDbCheck } from '.'

const depsAt = (time: number) => ({ db: createDb(env.DB), now: () => time })

beforeEach(async () => {
  await env.DB.prepare('DELETE FROM system_checks').run()
})

describe('kiểm tra đọc/ghi D1', () => {
  it('trả count 0 khi chưa ghi lần nào', async () => {
    expect(await readDbCheck(depsAt(1000))).toEqual({ count: 0, checkedAt: null })
  })

  it('ghi lần đầu rồi đọc lại được', async () => {
    const written = await recordDbCheck(depsAt(1000))

    expect(written).toEqual({ count: 1, checkedAt: 1000 })
    expect(await readDbCheck(depsAt(2000))).toEqual(written)
  })

  it('ghi tiếp thì tăng count trong cùng một dòng', async () => {
    await recordDbCheck(depsAt(1000))

    expect(await recordDbCheck(depsAt(2000))).toEqual({ count: 2, checkedAt: 2000 })
    const rows = await env.DB.prepare('SELECT count(*) AS total FROM system_checks').first('total')
    expect(rows).toBe(1)
  })

  it('không mất lượt khi ghi đồng thời', async () => {
    await Promise.all([recordDbCheck(depsAt(1000)), recordDbCheck(depsAt(1000))])

    expect(await readDbCheck(depsAt(2000))).toMatchObject({ count: 2 })
  })
})
