import type { Database } from './db/client'

/** Binding và biến khai báo trong wrangler.jsonc. */
export interface Bindings {
  DB: D1Database
  /** "1" mở endpoint thử D1 (local, staging); production không đặt. */
  DB_CHECK_ENABLED?: string
}

export interface AppEnv {
  Bindings: Bindings
  Variables: { db: Database }
}
