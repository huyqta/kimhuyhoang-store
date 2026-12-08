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
  (table) => [
    index('sessions_user_id').on(table.userId),
    // Đủ cho phân trang phiên của một tài khoản theo (created_at, id).
    index('sessions_user_id_created_at').on(table.userId, table.createdAt, table.id),
    index('sessions_expires_at').on(table.expiresAt),
  ],
)

/** Bộ đếm đăng nhập sai theo username + IP, trong một cửa sổ thời gian. */
export const loginAttempts = sqliteTable(
  'login_attempts',
  {
    username: text('username').notNull(),
    ip: text('ip').notNull(),
    attempts: integer('attempts').notNull(),
    windowStartedAt: integer('window_started_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.username, table.ip] }),
    index('login_attempts_window_started_at').on(table.windowStartedAt),
  ],
)
