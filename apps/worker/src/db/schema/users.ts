import { sql } from 'drizzle-orm'
import { check, index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { bare, isBoolean } from './checks'
import { stores } from './stores'

export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey(),
    username: text('username').notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    fullName: text('full_name').notNull(),
    role: text('role', { enum: ['ADMIN', 'USER'] }).notNull(),
    isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  },
  (table) => [
    // Chỉ lưu chữ thường để UNIQUE chặn được "Lan" và "lan".
    check('users_username_lowercase', sql`${bare(table.username)} = lower(${bare(table.username)})`),
    check('users_role_valid', sql`${bare(table.role)} IN ('ADMIN', 'USER')`),
    isBoolean('users_is_active_boolean', table.isActive),
  ],
)

export const userStores = sqliteTable(
  'user_stores',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id),
    storeId: text('store_id')
      .notNull()
      .references(() => stores.id),
  },
  (table) => [primaryKey({ columns: [table.userId, table.storeId] })],
)

export const sessions = sqliteTable(
  'sessions',
  {
    /** Hash của mã phiên trong cookie, không phải mã gốc. */
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id),
    currentStoreId: text('current_store_id').references(() => stores.id),
    expiresAt: integer('expires_at').notNull(),
    revokedAt: integer('revoked_at'),
    userAgent: text('user_agent'),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [index('sessions_user_id').on(table.userId)],
)
