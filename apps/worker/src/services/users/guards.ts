import { DomainError, ErrorCode } from '@kimhuyhoang/shared'
import { type SQL, sql } from 'drizzle-orm'
import type { Actor } from '../deps'

/**
 * R4: đặt vào mọi câu ghi tài khoản. Hai Admin khoá hoặc hạ quyền lẫn nhau cùng lúc thì chỉ một
 * bên được ghi. Không thao tác nào cho tự khoá, tự hạ quyền nên điều kiện không đổi giữa batch.
 */
export const actorStillAdmin = (actor: Actor): SQL => sql`EXISTS (SELECT 1 FROM users AS actor
  WHERE actor.id = ${actor.userId} AND actor.role = 'ADMIN' AND actor.is_active = 1)`

export const noLongerAllowed = () =>
  new DomainError(ErrorCode.Forbidden, 'Bạn không còn quyền thực hiện thao tác này')

export const userNotFound = () => new DomainError(ErrorCode.NotFound, 'Không tìm thấy tài khoản')
