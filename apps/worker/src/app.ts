import { ErrorCode, errorBody } from '@kimhuyhoang/shared'
import { Hono } from 'hono'

export const app = new Hono()

app.notFound((c) => c.json(errorBody(ErrorCode.NotFound, 'Không tìm thấy'), 404))
