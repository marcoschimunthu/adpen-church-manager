import type { Database } from 'better-sqlite3'
import {
  DEPARTMENT_TYPE_LABELS,
  UNIQUE_DEPARTMENT_ROLES,
  type Department,
  type DepartmentDetail,
  type DepartmentInput,
  type DepartmentMember,
  type DepartmentRole,
  type DepartmentType
} from '../../shared/types'
import { ValidationError } from './units'

function map(r: Record<string, unknown>): Department {
  return {
    id: r.id as number,
    unitId: r.unit_id as number,
    type: r.type as DepartmentType,
    name: r.name as string,
    createdAt: r.created_at as string,
    updatedAt: r.updated_at as string
  }
}

export function membersOf(db: Database, departmentId: number): DepartmentMember[] {
  const rows = db
    .prepare(
      `SELECT dm.member_id, dm.role, dm.joined_at, m.full_name
       FROM department_members dm JOIN members m ON m.id = dm.member_id
       WHERE dm.department_id = ? ORDER BY m.full_name`
    )
    .all(departmentId) as Record<string, unknown>[]
  return rows.map((r) => ({
    memberId: r.member_id as number,
    fullName: r.full_name as string,
    role: r.role as DepartmentRole,
    joinedAt: r.joined_at as string
  }))
}

export function list(db: Database, unitId?: number | null): DepartmentDetail[] {
  const rows = db
    .prepare(
      `SELECT d.*, u.name AS unit_name FROM departments d JOIN units u ON u.id = d.unit_id
       ${unitId ? 'WHERE d.unit_id = ?' : ''} ORDER BY u.name, d.name`
    )
    .all(...(unitId ? [unitId] : [])) as Record<string, unknown>[]

  return rows.map((r) => ({
    ...map(r),
    unitName: r.unit_name as string,
    members: membersOf(db, r.id as number)
  }))
}

export function create(db: Database, input: DepartmentInput): Department {
  if (!(input.type in DEPARTMENT_TYPE_LABELS)) throw new ValidationError('Tipo de departamento inválido')
  const unit = db.prepare('SELECT id FROM units WHERE id = ?').get(input.unitId)
  if (!unit) throw new ValidationError('Unidade inválida')
  const duplicate = db
    .prepare('SELECT id FROM departments WHERE unit_id = ? AND type = ?')
    .get(input.unitId, input.type)
  if (duplicate) throw new ValidationError('Esta unidade já tem esse departamento')

  const name = input.name.trim() || DEPARTMENT_TYPE_LABELS[input.type]
  const info = db
    .prepare('INSERT INTO departments (unit_id, type, name) VALUES (?, ?, ?)')
    .run(input.unitId, input.type, name)
  return get(db, Number(info.lastInsertRowid))
}

export function get(db: Database, id: number): Department {
  const row = db.prepare('SELECT * FROM departments WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined
  if (!row) throw new ValidationError('Departamento não encontrado')
  return map(row)
}

export function rename(db: Database, id: number, name: string): Department {
  if (!name.trim()) throw new ValidationError('O nome é obrigatório')
  db.prepare(`UPDATE departments SET name = ?, updated_at = datetime('now') WHERE id = ?`).run(
    name.trim(),
    id
  )
  return get(db, id)
}

export function remove(db: Database, id: number): void {
  const used = db.prepare('SELECT COUNT(*) AS n FROM transactions WHERE department_id = ?').get(id) as {
    n: number
  }
  if (used.n > 0) throw new ValidationError('Existem movimentos financeiros associados a este departamento')
  db.prepare('DELETE FROM departments WHERE id = ?').run(id)
}

/** Adds a member or changes the role of one already in the department. */
export function assign(db: Database, departmentId: number, memberId: number, role: DepartmentRole): void {
  const department = get(db, departmentId)
  const member = db.prepare('SELECT unit_id FROM members WHERE id = ?').get(memberId) as
    | { unit_id: number }
    | undefined
  if (!member) throw new ValidationError('Membro não encontrado')
  if (member.unit_id !== department.unitId) {
    throw new ValidationError('O membro pertence a outra unidade')
  }
  if (UNIQUE_DEPARTMENT_ROLES.includes(role)) {
    const holder = db
      .prepare(
        'SELECT member_id FROM department_members WHERE department_id = ? AND role = ? AND member_id != ?'
      )
      .get(departmentId, role, memberId) as { member_id: number } | undefined
    if (holder) throw new ValidationError('Esse cargo já está ocupado neste departamento')
  }
  db.prepare(
    `INSERT INTO department_members (department_id, member_id, role) VALUES (?, ?, ?)
     ON CONFLICT (department_id, member_id) DO UPDATE SET role = excluded.role`
  ).run(departmentId, memberId, role)
}

export function unassign(db: Database, departmentId: number, memberId: number): void {
  db.prepare('DELETE FROM department_members WHERE department_id = ? AND member_id = ?').run(
    departmentId,
    memberId
  )
}
