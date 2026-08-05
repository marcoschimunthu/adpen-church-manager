import type { Database } from 'better-sqlite3'
import type { DashboardStats, UnitType } from '../../shared/types'

function monthKeys(count: number): string[] {
  const keys: string[] = []
  const now = new Date()
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1))
    keys.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`)
  }
  return keys
}

export function stats(db: Database): DashboardStats {
  const scalar = (sql: string, ...params: unknown[]): number =>
    (db.prepare(sql).get(...params) as { n: number }).n

  const currentMonth = new Date().toISOString().slice(0, 7)
  const currentYear = currentMonth.slice(0, 4)

  const membersByUnitType = (
    db
      .prepare(
        `SELECT u.type AS type, COUNT(m.id) AS count
         FROM units u LEFT JOIN members m ON m.unit_id = u.id
         GROUP BY u.type ORDER BY count DESC`
      )
      .all() as { type: UnitType; count: number }[]
  ).filter((r) => r.count > 0)

  const cumulative = new Map(
    (
      db
        .prepare(
          `SELECT substr(created_at, 1, 7) AS month, COUNT(*) AS n
           FROM members GROUP BY month`
        )
        .all() as { month: string; n: number }[]
    ).map((r) => [r.month, r.n])
  )

  let running = 0
  const growthByMonth = monthKeys(12).map((month) => {
    running += cumulative.get(month) ?? 0
    return { month, members: running }
  })

  const birthdaysThisMonth = (
    db
      .prepare(
        `SELECT m.id, m.full_name, m.birth_date, u.name AS unit_name
         FROM members m JOIN units u ON u.id = m.unit_id
         WHERE m.birth_date IS NOT NULL AND substr(m.birth_date, 6, 2) = ?
         ORDER BY substr(m.birth_date, 9, 2)`
      )
      .all(currentMonth.slice(5, 7)) as Record<string, unknown>[]
  ).map((r) => ({
    id: r.id as number,
    fullName: r.full_name as string,
    birthDate: r.birth_date as string,
    unitName: r.unit_name as string
  }))

  return {
    totalMembers: scalar('SELECT COUNT(*) AS n FROM members'),
    activeMembers: scalar(`SELECT COUNT(*) AS n FROM members WHERE status = 'ATIVO'`),
    newMembersThisMonth: scalar(
      'SELECT COUNT(*) AS n FROM members WHERE substr(created_at, 1, 7) = ?',
      currentMonth
    ),
    baptismsThisYear: scalar(
      'SELECT COUNT(*) AS n FROM members WHERE substr(water_baptism_date, 1, 4) = ?',
      currentYear
    ),
    unitCount: scalar('SELECT COUNT(*) AS n FROM units'),
    membersByUnitType,
    growthByMonth,
    birthdaysThisMonth
  }
}
