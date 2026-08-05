import type { Database } from 'better-sqlite3'
import {
  UNIT_PARENT_TYPES,
  UNIT_TYPE_LABELS,
  type Unit,
  type UnitInput,
  type UnitNode,
  type UnitType
} from '../../shared/types'

export class ValidationError extends Error {}

function mapUnit(r: Record<string, unknown>): Unit {
  return {
    id: r.id as number,
    parentId: r.parent_id as number | null,
    type: r.type as UnitType,
    name: r.name as string,
    city: r.city as string | null,
    province: r.province as string | null,
    country: r.country as string | null,
    foundedAt: r.founded_at as string | null,
    createdAt: r.created_at as string,
    updatedAt: r.updated_at as string
  }
}

export function list(db: Database): Unit[] {
  const rows = db.prepare('SELECT * FROM units ORDER BY name').all() as Record<string, unknown>[]
  return rows.map(mapUnit)
}

export function tree(db: Database): UnitNode[] {
  const counts = new Map<number, number>()
  for (const row of db
    .prepare('SELECT unit_id, COUNT(*) AS n FROM members GROUP BY unit_id')
    .all() as { unit_id: number; n: number }[]) {
    counts.set(row.unit_id, row.n)
  }

  const nodes = new Map<number, UnitNode>()
  for (const unit of list(db)) {
    nodes.set(unit.id, { ...unit, memberCount: counts.get(unit.id) ?? 0, children: [] })
  }

  const roots: UnitNode[] = []
  for (const node of nodes.values()) {
    const parent = node.parentId === null ? undefined : nodes.get(node.parentId)
    if (parent) parent.children.push(node)
    else roots.push(node)
  }
  return roots
}

function validate(db: Database, input: UnitInput, id?: number): void {
  if (!input.name.trim()) throw new ValidationError('O nome é obrigatório')
  if (!(input.type in UNIT_TYPE_LABELS)) throw new ValidationError('Tipo de unidade inválido')

  const allowedParents = UNIT_PARENT_TYPES[input.type]
  if (input.parentId === null) {
    if (allowedParents.length > 0) {
      throw new ValidationError(`${UNIT_TYPE_LABELS[input.type]} precisa de uma unidade superior`)
    }
    const existingRoot = db
      .prepare('SELECT id FROM units WHERE parent_id IS NULL AND id != ?')
      .get(id ?? -1) as { id: number } | undefined
    if (existingRoot) throw new ValidationError('Já existe uma unidade de topo')
    return
  }

  if (input.parentId === id) throw new ValidationError('Uma unidade não pode ser sua própria superior')
  const parent = db.prepare('SELECT * FROM units WHERE id = ?').get(input.parentId) as
    | Record<string, unknown>
    | undefined
  if (!parent) throw new ValidationError('Unidade superior inexistente')
  if (!allowedParents.includes(parent.type as UnitType)) {
    throw new ValidationError(
      `${UNIT_TYPE_LABELS[input.type]} não pode pertencer a ${UNIT_TYPE_LABELS[parent.type as UnitType]}`
    )
  }
  if (id !== undefined && isDescendant(db, id, input.parentId)) {
    throw new ValidationError('Não é possível mover uma unidade para dentro de si própria')
  }
}

function isDescendant(db: Database, ancestorId: number, candidateId: number): boolean {
  let current: number | null = candidateId
  while (current !== null) {
    if (current === ancestorId) return true
    const row = db.prepare('SELECT parent_id FROM units WHERE id = ?').get(current) as
      | { parent_id: number | null }
      | undefined
    current = row?.parent_id ?? null
  }
  return false
}

export function create(db: Database, input: UnitInput): Unit {
  validate(db, input)
  const info = db
    .prepare(
      `INSERT INTO units (parent_id, type, name, city, province, country, founded_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.parentId,
      input.type,
      input.name.trim(),
      input.city,
      input.province,
      input.country,
      input.foundedAt
    )
  return get(db, Number(info.lastInsertRowid))
}

export function update(db: Database, id: number, input: UnitInput): Unit {
  validate(db, input, id)
  db.prepare(
    `UPDATE units SET parent_id = ?, type = ?, name = ?, city = ?, province = ?, country = ?,
     founded_at = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(
    input.parentId,
    input.type,
    input.name.trim(),
    input.city,
    input.province,
    input.country,
    input.foundedAt,
    id
  )
  return get(db, id)
}

export function remove(db: Database, id: number): void {
  const children = db.prepare('SELECT COUNT(*) AS n FROM units WHERE parent_id = ?').get(id) as {
    n: number
  }
  if (children.n > 0) throw new ValidationError('Remova primeiro as unidades subordinadas')
  const members = db.prepare('SELECT COUNT(*) AS n FROM members WHERE unit_id = ?').get(id) as {
    n: number
  }
  if (members.n > 0) throw new ValidationError('Existem membros associados a esta unidade')
  db.prepare('DELETE FROM units WHERE id = ?').run(id)
}

export function get(db: Database, id: number): Unit {
  const row = db.prepare('SELECT * FROM units WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined
  if (!row) throw new ValidationError('Unidade não encontrada')
  return mapUnit(row)
}
