import { z } from 'zod'
import { Id, IdParams } from './id'
import { pageOf } from './pagination'

export const PASSWORD_MAX_LENGTH = 128
export const PASSWORD_MIN_LENGTH = 8

/** Mật khẩu đặt mới. Đăng nhập không đòi độ dài này để mật khẩu cũ vẫn dùng được. */
export const NewPassword = z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH)

export const LoginInput = z
  .object({
    // Username chỉ lưu chữ thường (CHECK trong DB).
    username: z.string().trim().toLowerCase().min(1).max(32),
    password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
  })
  .meta({ id: 'LoginInput' })

export type LoginInput = z.infer<typeof LoginInput>

export const ChangePasswordInput = z
  .object({ currentPassword: z.string().min(1).max(PASSWORD_MAX_LENGTH), newPassword: NewPassword })
  .meta({ id: 'ChangePasswordInput' })

export type ChangePasswordInput = z.infer<typeof ChangePasswordInput>

/** Form hỏi mật khẩu mới hai lần; API chỉ nhận một. */
export const ChangePasswordForm = ChangePasswordInput.extend({ confirmPassword: z.string() }).refine(
  ({ newPassword, confirmPassword }) => newPassword === confirmPassword,
  { path: ['confirmPassword'] },
)

export type ChangePasswordForm = z.infer<typeof ChangePasswordForm>

export const CurrentUser = z
  .object({
    id: z.string(),
    username: z.string(),
    fullName: z.string(),
    role: z.enum(['ADMIN', 'USER']),
  })
  .meta({ id: 'CurrentUser' })

export type CurrentUser = z.infer<typeof CurrentUser>

export const SessionList = pageOf(
  z.object({
    /** Hash của mã phiên: dùng để đăng xuất, không dùng được làm cookie. */
    id: z.string(),
    userAgent: z.string().nullable(),
    /** Unix ms. */
    createdAt: z.number().int(),
    expiresAt: z.number().int(),
  }),
).meta({ id: 'SessionList' })

export type SessionList = z.infer<typeof SessionList>

export const SessionParams = IdParams.extend({ sessionId: Id })
