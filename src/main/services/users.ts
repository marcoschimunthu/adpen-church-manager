import bcrypt from 'bcryptjs'
import type { Database } from 'better-sqlite3'
import { ROLE_PERMISSIONS, type RoleName } from '../../shared/types'
import { ValidationError } from './units'

export interface UserSummary {
  id: number
  username: string
  fullName: string
  role: RoleName
  unitId: number | null
  active: boolean
  lastLoginAt: string | null
}

function map(r: Record<string, unknown>): UserSummary {
  return {
    id: r.id as number,
    username: r.username as string,
    fullName: r.full_name as string,
    role: r.role as RoleName,
    unitId: r.unit_id as number | null,
    active: Boolean(r.active),
    lastLoginAt: r.last_login_at as string | null
  }
}

export function list(db: Database): UserSummary[] {
  const rows = db
    .prepare(
      'SELECT id, username, full_name, role, unit_id, active, last_login_at FROM users ORDER BY username'
    )
    .all() as Record<string, unknown>[]
  return rows.map(map)
}

export interface CreateUserInput {
  username: string
  fullName: string
  password: string
  role: RoleName
  unitId: number | null
}

export function create(db: Database, input: CreateUserInput): UserSummary {
  const username = input.username.trim().toLowerCase()
  if (!username) throw new ValidationError('O nome de utilizador é obrigatório')
  if (!(input.role in ROLE_PERMISSIONS)) throw new ValidationError('Perfil inválido')
  if (input.password.length < 8) throw new ValidationError('A palavra-passe deve ter pelo menos 8 caracteres')
  const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(username)
  if (exists) throw new ValidationError('Já existe um utilizador com esse nome')

  const info = db
    .prepare(
      `INSERT INTO users (username, full_name, password_hash, role, unit_id, must_change_password)
       VALUES (?, ?, ?, ?, ?, 1)`
    )
    .run(username, input.fullName.trim(), bcrypt.hashSync(input.password, 10), input.role, input.unitId)
  return map(
    db
      .prepare(
        'SELECT id, username, full_name, role, unit_id, active, last_login_at FROM users WHERE id = ?'
      )
      .get(Number(info.lastInsertRowid)) as Record<string, unknown>
  )
}

export function setActive(db: Database, id: number, active: boolean): void {
  const admins = db.prepare(`SELECT COUNT(*) AS n FROM users WHERE role = 'ADMIN' AND active = 1`).get() as {
    n: number
  }
  const target = db.prepare('SELECT role, active FROM users WHERE id = ?').get(id) as
    | { role: RoleName; active: number }
    | undefined
  if (!target) throw new ValidationError('Utilizador não encontrado')
  if (!active && target.role === 'ADMIN' && admins.n <= 1) {
    throw new ValidationError('Deve existir pelo menos um administrador activo')
  }
  db.prepare(`UPDATE users SET active = ?, updated_at = datetime('now') WHERE id = ?`).run(
    active ? 1 : 0,
    id
  )
}
