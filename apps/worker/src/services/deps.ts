import { DomainError, ErrorCode, newUuid } from '@kimhuyhoang/shared'
import type { CurrentUser } from '@kimhuyhoang/shared'
import { createDb, type Database } from '../db/client'

export interface ServiceDeps {
  db: Database
  /** Ảnh hàng hoá. */
  bucket: R2Bucket
  /** Unix ms. */
  now: () => number
  newId: () => string
}

/** Người đang gọi, lấy từ phiên hoặc API token (không bao giờ từ dữ liệu client gửi – R12). */
export interface Actor {
  userId: string
  username: string
  fullName: string
  role: CurrentUser['role']
  /** Rỗng khi gọi bằng API token. */
  sessionId: string
  /** R14: chỉ có khi gọi bằng API token. */
  apiTokenId?: string
  /** R12: cửa hàng đang làm việc, đã kiểm tra còn quyền ở request này; `null` khi chưa chọn. */
  currentStoreId: string | null
}

/** R12: số liệu chỉ dành cho Admin; service tự kiểm tra, không dựa vào route. */
export function requireAdmin(actor: Actor): void {
  if (actor.role !== 'ADMIN') throw new DomainError(ErrorCode.Forbidden, 'Không có quyền')
}

export const createServiceDeps = (d1: D1Database, bucket: R2Bucket): ServiceDeps => ({
  db: createDb(d1),
  bucket,
  now: Date.now,
  newId: () => newUuid(),
})
