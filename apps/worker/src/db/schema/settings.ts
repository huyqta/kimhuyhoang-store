import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { bare, isNonNegativeInteger } from './checks'

/** Cài đặt chung toàn chuỗi: đúng một dòng. */
export const settings = sqliteTable(
  'settings',
  {
    id: text('id').primaryKey(),
    defaultDebtLimit: integer('default_debt_limit').notNull(),
    dailyReportHour: integer('daily_report_hour').notNull().default(21),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    check('settings_single_row', sql`${bare(table.id)} = 'app'`),
    isNonNegativeInteger('settings_default_debt_limit_valid', table.defaultDebtLimit),
    check(
      'settings_daily_report_hour_valid',
      sql`typeof(${bare(table.dailyReportHour)}) = 'integer' AND ${bare(table.dailyReportHour)} BETWEEN 0 AND 23`,
    ),
  ],
)
