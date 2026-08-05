import type { Database } from 'better-sqlite3'
import type {
  Member,
  MemberInput,
  MemberListFilters,
  MemberListResult,
  MemberStatus,
  MinistryRole
} from '../../shared/types'
import { ValidationError } from './units'

const COLUMNS = `id, unit_id, full_name, sex, marital_status, birth_date, document_type,
  document_number, nuit, phone, email, address, profession, education, photo_path,
  conversion_date, water_baptism_date, spirit_baptism_date, spiritual_gifts, ministry_role,
  origin_church, status, notes, created_at, updated_at`

function mapMember(r: Record<string, unknown>): Member {
  return {
    id: r.id as number,
    unitId: r.unit_id as number,
    fullName: r.full_name as string,
    sex: r.sex as 'M' | 'F',
    maritalStatus: r.marital_status as string | null,
    birthDate: r.birth_date as string | null,
    documentType: r.document_type as Member['documentType'],
    documentNumber: r.document_number as string | null,
    nuit: r.nuit as string | null,
    phone: r.phone as string | null,
    email: r.email as string | null,
    address: r.address as string | null,
    profession: r.profession as string | null,
    education: r.education as string | null,
    photoPath: r.photo_path as string | null,
    conversionDate: r.conversion_date as string | null,
    waterBaptismDate: r.water_baptism_date as string | null,
    spiritBaptismDate: r.spirit_baptism_date as string | null,
    spiritualGifts: r.spiritual_gifts as string | null,
    ministryRole: r.ministry_role as MinistryRole,
    originChurch: r.origin_church as string | null,
    status: r.status as MemberStatus,
    notes: r.notes as string | null,
    createdAt: r.created_at as string,
    updatedAt: r.updated_at as string
  }
}

export function list(db: Database, filters: MemberListFilters = {}): MemberListResult {
  const where: string[] = []
  const params: unknown[] = []

  if (filters.search?.trim()) {
    where.push('(m.full_name LIKE ? OR m.document_number LIKE ? OR m.phone LIKE ?)')
    const like = `%${filters.search.trim()}%`
    params.push(like, like, like)
  }
  if (filters.unitId) {
    where.push('m.unit_id = ?')
    params.push(filters.unitId)
  }
  if (filters.status) {
    where.push('m.status = ?')
    params.push(filters.status)
  }
  if (filters.ministryRole) {
    where.push('m.ministry_role = ?')
    params.push(filters.ministryRole)
  }

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : ''
  const total = (
    db.prepare(`SELECT COUNT(*) AS n FROM members m ${clause}`).get(...params) as { n: number }
  ).n

  const limit = Math.min(filters.limit ?? 50, 500)
  const offset = filters.offset ?? 0
  const rows = db
    .prepare(
      `SELECT ${COLUMNS.split(',')
        .map((c) => `m.${c.trim()}`)
        .join(', ')}, u.name AS unit_name
       FROM members m JOIN units u ON u.id = m.unit_id
       ${clause} ORDER BY m.full_name LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset) as Record<string, unknown>[]

  return {
    total,
    items: rows.map((r) => ({ ...mapMember(r), unitName: r.unit_name as string }))
  }
}

export function get(db: Database, id: number): Member {
  const row = db.prepare(`SELECT ${COLUMNS} FROM members WHERE id = ?`).get(id) as
    | Record<string, unknown>
    | undefined
  if (!row) throw new ValidationError('Membro não encontrado')
  return mapMember(row)
}

function validate(db: Database, input: MemberInput): void {
  if (!input.fullName.trim()) throw new ValidationError('O nome completo é obrigatório')
  if (input.sex !== 'M' && input.sex !== 'F') throw new ValidationError('Sexo inválido')
  const unit = db.prepare('SELECT id FROM units WHERE id = ?').get(input.unitId)
  if (!unit) throw new ValidationError('Unidade inválida')
}

const FIELDS: [keyof MemberInput, string][] = [
  ['unitId', 'unit_id'],
  ['fullName', 'full_name'],
  ['sex', 'sex'],
  ['maritalStatus', 'marital_status'],
  ['birthDate', 'birth_date'],
  ['documentType', 'document_type'],
  ['documentNumber', 'document_number'],
  ['nuit', 'nuit'],
  ['phone', 'phone'],
  ['email', 'email'],
  ['address', 'address'],
  ['profession', 'profession'],
  ['education', 'education'],
  ['photoPath', 'photo_path'],
  ['conversionDate', 'conversion_date'],
  ['waterBaptismDate', 'water_baptism_date'],
  ['spiritBaptismDate', 'spirit_baptism_date'],
  ['spiritualGifts', 'spiritual_gifts'],
  ['ministryRole', 'ministry_role'],
  ['originChurch', 'origin_church'],
  ['status', 'status'],
  ['notes', 'notes']
]

function values(input: MemberInput): unknown[] {
  return FIELDS.map(([key]) => {
    const value = input[key]
    return typeof value === 'string' ? value.trim() || null : (value ?? null)
  })
}

export function create(db: Database, input: MemberInput): Member {
  validate(db, input)
  const columns = FIELDS.map(([, col]) => col).join(', ')
  const placeholders = FIELDS.map(() => '?').join(', ')
  const info = db
    .prepare(`INSERT INTO members (${columns}) VALUES (${placeholders})`)
    .run(...values(input))
  return get(db, Number(info.lastInsertRowid))
}

export function update(db: Database, id: number, input: MemberInput): Member {
  validate(db, input)
  const assignments = FIELDS.map(([, col]) => `${col} = ?`).join(', ')
  db.prepare(`UPDATE members SET ${assignments}, updated_at = datetime('now') WHERE id = ?`).run(
    ...values(input),
    id
  )
  return get(db, id)
}

export function remove(db: Database, id: number): void {
  db.prepare('DELETE FROM members WHERE id = ?').run(id)
}
