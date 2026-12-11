import type { TelegramBot, TelegramEnv } from './lib/telegram'
import type { Actor, ServiceDeps } from './services/deps'

/** Binding và biến khai báo trong wrangler.jsonc. */
export interface Bindings extends TelegramEnv {
  DB: D1Database
  BUCKET: R2Bucket
  /** "1" mở endpoint thử D1 (local, staging); production không đặt. */
  DB_CHECK_ENABLED?: string
}

export interface AppEnv {
  Bindings: Bindings
  /** `actor` chỉ có ở route `user` / `admin` (do requireAuth gắn); `telegram` chỉ có ở webhook của nó. */
  Variables: { deps: ServiceDeps; actor: Actor; telegram: TelegramBot }
}
