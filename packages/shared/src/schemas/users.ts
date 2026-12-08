import { z } from 'zod'
import { CurrentUser, NewPassword } from './auth'
import { Id } from './id'
import { pageOf } from './pagination'

export const FULL_NAME_MAX_LENGTH = 100
const USER_STORES_MAX = 100

/** Username chỉ lưu chữ thường (CHECK trong DB). */
export const USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/

const FullName = z.string().normalize('NFC').trim().min(1).max(FULL_NAME_MAX_LENGTH)

const StoreIds = z
  .array(Id)
  .max(USER_STORES_MAX)
  .overwrite((ids) => [...new Set(ids)])

/** Form sửa gửi đủ các trường này; API cho phép gửi một phần (`UpdateUserInput`). */
export const UserProfile = z.object({
  fullName: FullName,
  role: CurrentUser.shape.role,
  /** Cửa hàng được gán; bỏ qua với Admin vì Admin thấy tất cả. */
  storeIds: StoreIds,
})

export type UserProfile = z.infer<typeof UserProfile>

export const CreateUserInput = UserProfile.extend({
  username: z.string().trim().toLowerCase().regex(USERNAME_PATTERN),
  password: NewPassword,
}).meta({ id: 'CreateUserInput' })

export type CreateUserInput = z.infer<typeof CreateUserInput>

export const UpdateUserInput = UserProfile.partial()
  .refine((input) => Object.keys(input).length > 0, { error: 'Không có gì để sửa' })
  .meta({ id: 'UpdateUserInput' })

export type UpdateUserInput = z.infer<typeof UpdateUserInput>

export const User = z
  .object({
    id: z.string(),
    username: z.string(),
    fullName: z.string(),
    role: CurrentUser.shape.role,
    isActive: z.boolean(),
    /** Chỉ gồm cửa hàng đang hoạt động. */
    storeIds: z.array(z.string()),
  })
  .meta({ id: 'User' })

export type User = z.infer<typeof User>

export const UserList = pageOf(User).meta({ id: 'UserList' })

export type UserList = z.infer<typeof UserList>

export const ResetPasswordInput = z.object({ password: NewPassword }).meta({ id: 'ResetPasswordInput' })

export type ResetPasswordInput = z.infer<typeof ResetPasswordInput>
