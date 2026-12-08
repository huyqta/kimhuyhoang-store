import { describe, expect, it } from 'vitest'
import { DomainError, ErrorCode, errorBody } from './errors'
import { ErrorResponse } from './schemas/error'

describe('errorBody', () => {
  it('dựng thân lỗi theo định dạng chung, không có details khi không truyền', () => {
    const body = errorBody(ErrorCode.NotFound, 'Không tìm thấy')

    expect(body).toStrictEqual({ error: { code: 'NOT_FOUND', message: 'Không tìm thấy' } })
    expect(ErrorResponse.parse(body)).toEqual(body)
  })

  it('giữ details khi có', () => {
    const body = errorBody(ErrorCode.ValidationError, 'Sai', { field: 'name' })

    expect(body.error.details).toEqual({ field: 'name' })
  })
})

describe('DomainError', () => {
  it('mang mã lỗi, thông báo và details', () => {
    const error = new DomainError(ErrorCode.NotFound, 'Không tìm thấy', { id: 'x' })

    expect(error).toBeInstanceOf(Error)
    expect(error).toMatchObject({
      code: 'NOT_FOUND',
      message: 'Không tìm thấy',
      details: { id: 'x' },
    })
  })
})
