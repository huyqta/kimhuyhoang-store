import { type SQL, sql } from 'drizzle-orm'
import { auditLogs } from '../../db/schema/documents'
import type { Actor, ServiceDeps } from '../deps'

interface AuditEntry {
  action: string
  entity: string
  entityId: string
  reason?: string
  payload?: Record<string, unknown>
}

/** Câu lệnh ghi audit để đưa vào batch của thao tác; `when` sai thì không ghi gì. */
export function buildAuditLog(
  { db, now, newId }: ServiceDeps,
  actor: Actor,
  { action, entity, entityId, reason, payload }: AuditEntry,
  when: SQL = sql`true`,
) {
  const json = payload ? JSON.stringify(payload) : null
  // `insert().select(sql)` ghi theo thứ tự cột khai báo trong schema.
  return db.insert(auditLogs).select(
    sql`SELECT ${newId()}, ${actor.userId}, ${action}, ${entity}, ${entityId}, ${reason ?? null}, ${json}, ${now()}
      WHERE ${when}`,
  )
}
