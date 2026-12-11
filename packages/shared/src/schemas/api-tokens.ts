import { z } from 'zod'
import { Id } from './id'
import { pageOf } from './pagination'
import { RecordName } from './text-fields'

/** R14: phạm vi quyền của API token. Route không khai scope nào thì token không gọi được. */
export const API_SCOPES = [
  'products:read',
  'stock:read',
  'customers:read',
  'sales:read',
  'sales:write',
  'debt:read',
  'debt:write',
] as const

export const ApiScope = z.enum(API_SCOPES)

export type ApiScope = z.infer<typeof ApiScope>

/** Giúp nhận ra token khi nó lọt vào log hay file cấu hình. */
export const API_TOKEN_PREFIX = 'khh_'
export const API_TOKEN_MAX_DAYS = 3650

export const CreateApiTokenInput = z
  .object({
    name: RecordName,
    storeId: Id,
    scopes: z
      .array(ApiScope)
      .min(1)
      .max(API_SCOPES.length)
      .overwrite((scopes) => [...new Set(scopes)]),
    /** `null` là không hết hạn. */
    expiresInDays: z.number().int().min(1).max(API_TOKEN_MAX_DAYS).nullable(),
  })
  .meta({ id: 'CreateApiTokenInput' })

export type CreateApiTokenInput = z.infer<typeof CreateApiTokenInput>

/** `DISABLED`: người tạo không còn là Admin đang hoạt động, hoặc cửa hàng đã ngừng. */
export const ApiTokenStatus = z.enum(['ACTIVE', 'EXPIRED', 'REVOKED', 'DISABLED'])

export type ApiTokenStatus = z.infer<typeof ApiTokenStatus>

export const ApiToken = z
  .object({
    id: z.string(),
    name: z.string(),
    scopes: z.array(ApiScope),
    storeId: z.string(),
    storeName: z.string(),
    createdByName: z.string(),
    status: ApiTokenStatus,
    createdAt: z.number().int(),
    lastUsedAt: z.number().int().nullable(),
    expiresAt: z.number().int().nullable(),
  })
  .meta({ id: 'ApiToken' })

export type ApiToken = z.infer<typeof ApiToken>

export const ApiTokenList = pageOf(ApiToken).meta({ id: 'ApiTokenList' })

export type ApiTokenList = z.infer<typeof ApiTokenList>

export const CreatedApiToken = z
  .object({
    id: z.string(),
    /** Chỉ trả về đúng một lần lúc tạo; server chỉ lưu hash. */
    token: z.string(),
  })
  .meta({ id: 'CreatedApiToken' })

export type CreatedApiToken = z.infer<typeof CreatedApiToken>
