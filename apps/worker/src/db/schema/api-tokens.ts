import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { stores } from './stores'
import { users } from './users'

/** R14: token cho bot và script. */
export const apiTokens = sqliteTable(
  'api_tokens',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    /** SHA-256 của token; token gốc không được lưu. */
    tokenHash: text('token_hash').notNull(),
    /** Mảng JSON các scope. */
    scopes: text('scopes', { mode: 'json' }).$type<string[]>().notNull(),
    storeId: text('store_id')
      .notNull()
      .references(() => stores.id),
    createdBy: text('created_by')
      .notNull()
      .references(() => users.id),
    lastUsedAt: integer('last_used_at'),
    expiresAt: integer('expires_at'),
    revokedAt: integer('revoked_at'),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('api_tokens_token_hash').on(table.tokenHash),
    index('api_tokens_created_at').on(table.createdAt, table.id),
  ],
)
