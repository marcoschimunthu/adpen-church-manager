import type { Database } from 'better-sqlite3'
import type { AuditEntry, SessionUser } from '../../shared/types'

export function record(
  db: Database,
  user: SessionUser | null,
  action: string,
  entity: string,
  entityId: string | number | null,
  details?: string
): void {
  db.prepare(
    `INSERT INTO audit_log (user_id, username, action, entity, entity_id, details)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    user?.id ?? null,
    user?.username ?? null,
    action,
    entity,
    entityId === null ? null : String(entityId),
    details ?? null
  )
}

export function list(db: Database, limit = 200): AuditEntry[] {
  const rows = db
    .prepare(
      `SELECT id, user_id, username, action, entity, entity_id, details, created_at
       FROM audit_log ORDER BY id DESC LIMIT ?`
    )
    .all(limit) as Record<string, unknown>[]
  return rows.map((r) => ({
    id: r.id as number,
    userId: r.user_id as number | null,
    username: r.username as string | null,
    action: r.action as string,
    entity: r.entity as string,
    entityId: r.entity_id as string | null,
    details: r.details as string | null,
    createdAt: r.created_at as string
  }))
}
