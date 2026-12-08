import { z } from '@hono/zod-openapi'
import { DomainError, ErrorCode } from '@kimhuyhoang/shared'
import { HTTPException } from 'hono/http-exception'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/create-app'
import { defineRoute } from '../src/routes/define-route'

const app = createApp()

app.openapi(
  defineRoute({
    method: 'post',
    path: '/echo',
    auth: 'public',
    request: {
      body: { content: { 'application/json': { schema: z.object({ name: z.string().max(5) }) } } },
    },
    responses: { 200: { description: 'OK' } },
  }),
  (c) => c.json(c.req.valid('json'), 200),
)

app.openapi(
  defineRoute({
    method: 'get',
    path: '/domain-error',
    auth: 'public',
    responses: { 200: { description: 'OK' } },
  }),
  () => {
    throw new DomainError(ErrorCode.NotFound, 'Không có hàng', { id: 'x' })
  },
)

app.openapi(
  defineRoute({
    method: 'get',
    path: '/crash',
    auth: 'public',
    responses: { 200: { description: 'OK' } },
  }),
  () => {
    throw new Error('SELECT secret FROM users')
  },
)

app.openapi(
  defineRoute({
    method: 'get',
    path: '/forbidden',
    auth: 'public',
    responses: { 200: { description: 'OK' } },
  }),
  () => {
    throw new HTTPException(403)
  },
)

const post = (body: string, headers: Record<string, string>) =>
  app.request('/api/v1/echo', { method: 'POST', body, headers })

const json = { 'Content-Type': 'application/json' }

const expectValidationError = async (response: Response) => {
  expect(response.status).toBe(400)
  expect(await response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } })
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('error handler chung', () => {
  it('trả 400 VALIDATION_ERROR kèm issues khi Zod không hợp lệ', async () => {
    const response = await post(JSON.stringify({ name: 'quá dài rồi' }), json)

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({
      error: { code: 'VALIDATION_ERROR', details: [{ path: ['name'] }] },
    })
  })

  it('trả 400 khi JSON hỏng', async () => {
    await expectValidationError(await post('{', json))
  })

  it('từ chối body không phải JSON', async () => {
    await expectValidationError(await post('name=a', { 'Content-Type': 'text/plain' }))
  })

  it('vẫn validate khi request không có body', async () => {
    await expectValidationError(await app.request('/api/v1/echo', { method: 'POST' }))
  })

  it('chuyển DomainError thành HTTP theo mã lỗi', async () => {
    const response = await app.request('/api/v1/domain-error')

    expect(response.status).toBe(404)
    expect(await response.json()).toEqual({
      error: { code: 'NOT_FOUND', message: 'Không có hàng', details: { id: 'x' } },
    })
  })

  it('không biến HTTPException khác 400/415 thành lỗi dữ liệu, và có ghi log', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    const response = await app.request('/api/v1/forbidden')

    expect(response.status).toBe(500)
    expect(await response.json()).toMatchObject({ error: { code: 'INTERNAL_ERROR' } })
    expect(log).toHaveBeenCalledOnce()
  })

  it('trả 500 không lộ chi tiết và ghi log kèm request id', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    const response = await app.request('/api/v1/crash', { headers: { 'cf-ray': 'ray-1' } })

    expect(response.status).toBe(500)
    expect(await response.json()).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Lỗi hệ thống' },
    })
    expect(log).toHaveBeenCalledWith(
      expect.objectContaining({ requestId: 'ray-1', error: expect.stringContaining('SELECT') as unknown }),
    )
  })
})
