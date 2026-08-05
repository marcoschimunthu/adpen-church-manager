import bcrypt from 'bcryptjs'
import type { Database } from 'better-sqlite3'

export const DEFAULT_ADMIN_USERNAME = 'admin'
export const DEFAULT_ADMIN_PASSWORD = 'admin123'

/** Creates the root unit and the initial administrator on a fresh database. */
export function seed(db: Database): void {
  const unitCount = db.prepare('SELECT COUNT(*) AS n FROM units').get() as { n: number }
  if (unitCount.n === 0) {
    db.prepare(
      `INSERT INTO units (parent_id, type, name, country) VALUES (NULL, 'CONVENCAO_NACIONAL', ?, ?)`
    ).run('Convenção Nacional da Assembleia de Deus Pentecostal', 'Moçambique')
  }

  const userCount = db.prepare('SELECT COUNT(*) AS n FROM users').get() as { n: number }
  if (userCount.n === 0) {
    const hash = bcrypt.hashSync(DEFAULT_ADMIN_PASSWORD, 10)
    db.prepare(
      `INSERT INTO users (username, full_name, password_hash, role, must_change_password)
       VALUES (?, ?, ?, 'ADMIN', 1)`
    ).run(DEFAULT_ADMIN_USERNAME, 'Administrador', hash)
  }
}
