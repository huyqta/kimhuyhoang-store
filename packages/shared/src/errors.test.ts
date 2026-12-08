import { describe, expect, it } from 'vitest'
import { ErrorCode, errorBody } from './errors'

describe('errorBody', () => {
  it('dựng thân lỗi theo định dạng chung', () => {
    expect(errorBody(ErrorCode.NotFound, 'Không tìm thấy')).toEqual({
      error: { code: 'NOT_FOUND', message: 'Không tìm thấy' },
    })
  })
})
