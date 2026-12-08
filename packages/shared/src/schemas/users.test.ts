import { describe, expect, it } from 'vitest'
import { ChangePasswordForm } from './auth'
import { CreateUserInput, UpdateUserInput } from './users'

const valid = { username: 'lan', password: '12345678', fullName: 'Lan', role: 'USER', storeIds: [] }

describe('schema tài khoản', () => {
  it('chuẩn hoá username, họ tên và bỏ cửa hàng trùng', () => {
    const input = { ...valid, username: '  Lan.01 ', fullName: ' Lan ', storeIds: ['a', 'a', 'b'] }

    expect(CreateUserInput.parse(input)).toMatchObject({
      username: 'lan.01',
      fullName: 'Lan',
      storeIds: ['a', 'b'],
    })
  })

  it.each([
    ['username 2 ký tự', { username: 'ab' }],
    ['username 33 ký tự', { username: 'a'.repeat(33) }],
    ['username có dấu', { username: 'hương' }],
    ['mật khẩu 7 ký tự', { password: '1234567' }],
    ['mật khẩu 129 ký tự', { password: 'a'.repeat(129) }],
    ['họ tên trống', { fullName: '  ' }],
    ['vai trò lạ', { role: 'ROOT' }],
  ])('từ chối %s', (_label, change) => {
    expect(CreateUserInput.safeParse({ ...valid, ...change }).success).toBe(false)
  })

  it('sửa phải có ít nhất một trường', () => {
    expect(UpdateUserInput.safeParse({}).success).toBe(false)
    expect(UpdateUserInput.safeParse({ storeIds: [] }).success).toBe(true)
  })

  it('đổi mật khẩu: hai lần nhập mật khẩu mới phải khớp', () => {
    const input = { currentPassword: 'cu', newPassword: '12345678', confirmPassword: '12345679' }

    expect(ChangePasswordForm.safeParse(input).error?.issues).toMatchObject([{ path: ['confirmPassword'] }])
    expect(ChangePasswordForm.safeParse({ ...input, confirmPassword: '12345678' }).success).toBe(true)
  })
})
