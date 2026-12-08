import type { CurrentUser } from '@kimhuyhoang/shared'
import { createDb, type Database } from '../db/client'
import { newUlid } from '../lib/ulid'

export interface ServiceDeps {
  db: Database
  /** Unix ms. */
  now: () => number
  newId: () => string
}

/** Người đang gọi, lấy từ phiên (không bao giờ từ dữ liệu client gửi – R12). */
export interface Actor {
  userId: string
  username: string
  fullName: string
  role: CurrentUser['role']
  sessionId: string
  currentStoreId: string | null
}

export const createServiceDeps = (d1: D1Database): ServiceDeps => ({
  db: createDb(d1),
  now: Date.now,
  newId: () => newUlid(),
})
