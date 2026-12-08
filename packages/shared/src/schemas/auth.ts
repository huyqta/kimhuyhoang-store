import { z } from 'zod'

export const PASSWORD_MAX_LENGTH = 128

export const LoginInput = z
  .object({
    // Username chỉ lưu chữ thường (CHECK trong DB).
    username: z.string().trim().toLowerCase().min(1).max(32),
    password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
  })
  .meta({ id: 'LoginInput' })

export type LoginInput = z.infer<typeof LoginInput>

export const CurrentUser = z
  .object({
    id: z.string(),
    username: z.string(),
    fullName: z.string(),
    role: z.enum(['ADMIN', 'USER']),
  })
  .meta({ id: 'CurrentUser' })

export type CurrentUser = z.infer<typeof CurrentUser>

export const SessionList = z
  .object({
    items: z.array(
      z.object({
        /** Hash của mã phiên: dùng để đăng xuất, không dùng được làm cookie. */
        id: z.string(),
        userAgent: z.string().nullable(),
        /** Unix ms. */
        createdAt: z.number().int(),
        expiresAt: z.number().int(),
      }),
    ),
  })
  .meta({ id: 'SessionList' })

export type SessionList = z.infer<typeof SessionList>

export const UserParams = z.object({ id: z.string().min(1).max(64) })

export const SessionParams = UserParams.extend({ sessionId: z.string().min(1).max(64) })
