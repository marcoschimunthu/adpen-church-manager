import bcrypt from 'bcryptjs'
import type { Database } from 'better-sqlite3'
import { ROLE_PERMISSIONS, type Permission, type RoleName, type SessionUser } from '../../shared/types'
import * as audit from './audit'

export class AuthError extends Error {}

interface UserRow {
  id: number
  username: string
  full_name: string
  password_hash: string
  role: RoleName
  unit_id: number | null
  active: number
}

export function toSessionUser(row: UserRow): SessionUser {
  return {
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    role: row.role,
    unitId: row.unit_id,
    permissions: ROLE_PERMISSIONS[row.role] ?? []
  }
}

export function login(db: Database, username: string, password: string): SessionUser {
  const row = db
    .prepare('SELECT * FROM users WHERE username = ?')
    .get(username.trim().toLowerCase()) as UserRow | undefined

  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    audit.record(db, null, 'LOGIN_FALHADO', 'user', null, username)
    throw new AuthError('Utilizador ou palavra-passe inválidos')
  }
  if (!row.active) throw new AuthError('Conta desactivada')

  db.prepare(`UPDATE users SET last_login_at = datetime('now') WHERE id = ?`).run(row.id)
  const user = toSessionUser(row)
  audit.record(db, user, 'LOGIN', 'user', row.id)
  return user
}

export function changePassword(
  db: Database,
  user: SessionUser,
  currentPassword: string,
  newPassword: string
): void {
  if (newPassword.length < 8) throw new AuthError('A nova palavra-passe deve ter pelo menos 8 caracteres')
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as UserRow | undefined
  if (!row || !bcrypt.compareSync(currentPassword, row.password_hash)) {
    throw new AuthError('Palavra-passe actual incorrecta')
  }
  db.prepare(
    `UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = datetime('now') WHERE id = ?`
  ).run(bcrypt.hashSync(newPassword, 10), user.id)
  audit.record(db, user, 'ALTERAR_PALAVRA_PASSE', 'user', user.id)
}

export function assertPermission(user: SessionUser | null, permission: Permission): SessionUser {
  if (!user) throw new AuthError('Sessão não iniciada')
  if (!user.permissions.includes(permission)) {
    throw new AuthError(`Sem permissão para "${permission}"`)
  }
  return user
}
