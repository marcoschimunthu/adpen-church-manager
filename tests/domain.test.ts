import { beforeEach, describe, expect, it } from 'vitest'
import type { Database } from 'better-sqlite3'
import { openDatabase } from '../src/main/db'
import { DEFAULT_ADMIN_PASSWORD, DEFAULT_ADMIN_USERNAME } from '../src/main/db/seed'
import * as auth from '../src/main/services/auth'
import * as dashboard from '../src/main/services/dashboard'
import * as members from '../src/main/services/members'
import * as units from '../src/main/services/units'
import type { MemberInput, SessionUser } from '../src/shared/types'

let db: Database

function rootId(): number {
  return units.list(db).find((u) => u.parentId === null)!.id
}

function newMember(unitId: number, fullName: string): MemberInput {
  return {
    unitId,
    fullName,
    sex: 'M',
    maritalStatus: null,
    birthDate: null,
    documentType: null,
    documentNumber: null,
    nuit: null,
    phone: null,
    email: null,
    address: null,
    profession: null,
    education: null,
    photoPath: null,
    conversionDate: null,
    waterBaptismDate: null,
    spiritBaptismDate: null,
    spiritualGifts: null,
    ministryRole: 'MEMBRO',
    originChurch: null,
    status: 'ATIVO',
    notes: null
  }
}

beforeEach(() => {
  db = openDatabase(':memory:')
})

describe('seed', () => {
  it('creates the root convention and the default administrator', () => {
    expect(units.list(db)).toHaveLength(1)
    const user = auth.login(db, DEFAULT_ADMIN_USERNAME, DEFAULT_ADMIN_PASSWORD)
    expect(user.role).toBe('ADMIN')
    expect(user.permissions).toContain('members.write')
  })
})

describe('auth', () => {
  it('rejects invalid credentials and enforces permissions', () => {
    expect(() => auth.login(db, 'admin', 'errada')).toThrow(auth.AuthError)
    const reader: SessionUser = {
      id: 2,
      username: 'leitor',
      fullName: 'Leitor',
      role: 'LEITOR',
      unitId: null,
      permissions: ['members.read', 'units.read']
    }
    expect(() => auth.assertPermission(reader, 'members.write')).toThrow(auth.AuthError)
    expect(auth.assertPermission(reader, 'members.read')).toBe(reader)
  })
})

describe('units hierarchy', () => {
  it('accepts the traditional hierarchy chain', () => {
    const campo = units.create(db, {
      parentId: rootId(),
      type: 'CAMPO_ECLESIASTICO',
      name: 'Campo de Maputo',
      city: null,
      province: 'Maputo',
      country: 'Moçambique',
      foundedAt: null
    })
    const sede = units.create(db, {
      parentId: campo.id,
      type: 'IGREJA_SEDE',
      name: 'Igreja Sede Central',
      city: null,
      province: null,
      country: null,
      foundedAt: null
    })
    const congregacao = units.create(db, {
      parentId: sede.id,
      type: 'CONGREGACAO',
      name: 'Congregação Matola',
      city: null,
      province: null,
      country: null,
      foundedAt: null
    })
    expect(congregacao.parentId).toBe(sede.id)

    const tree = units.tree(db)
    expect(tree).toHaveLength(1)
    expect(tree[0].children[0].children[0].name).toBe('Igreja Sede Central')
  })

  it('rejects invalid parent types and second roots', () => {
    expect(() =>
      units.create(db, {
        parentId: rootId(),
        type: 'CONGREGACAO',
        name: 'Congregação solta',
        city: null,
        province: null,
        country: null,
        foundedAt: null
      })
    ).toThrow(units.ValidationError)

    expect(() =>
      units.create(db, {
        parentId: null,
        type: 'CONVENCAO_NACIONAL',
        name: 'Outra convenção',
        city: null,
        province: null,
        country: null,
        foundedAt: null
      })
    ).toThrow(units.ValidationError)
  })

  it('refuses to delete a unit that still has members', () => {
    const id = rootId()
    members.create(db, newMember(id, 'João Macuácua'))
    expect(() => units.remove(db, id)).toThrow(units.ValidationError)
  })
})

describe('members', () => {
  it('filters by search term and status', () => {
    const id = rootId()
    members.create(db, newMember(id, 'Ana Cossa'))
    members.create(db, { ...newMember(id, 'Bento Sitoe'), status: 'INATIVO' })

    expect(members.list(db, { search: 'ana' }).total).toBe(1)
    expect(members.list(db, { status: 'INATIVO' }).items[0].fullName).toBe('Bento Sitoe')
    expect(members.list(db, {}).total).toBe(2)
  })

  it('paginates results', () => {
    const id = rootId()
    for (let i = 0; i < 30; i++) members.create(db, newMember(id, `Membro ${String(i).padStart(2, '0')}`))
    const page = members.list(db, { limit: 10, offset: 20 })
    expect(page.total).toBe(30)
    expect(page.items).toHaveLength(10)
    expect(page.items[0].fullName).toBe('Membro 20')
  })

  it('validates the unit reference', () => {
    expect(() => members.create(db, newMember(9999, 'Sem unidade'))).toThrow(units.ValidationError)
  })
})

describe('dashboard', () => {
  it('summarises members and baptisms', () => {
    const id = rootId()
    const year = new Date().getFullYear()
    members.create(db, { ...newMember(id, 'Baptizado'), waterBaptismDate: `${year}-03-10` })
    members.create(db, { ...newMember(id, 'Inactivo'), status: 'INATIVO' })

    const stats = dashboard.stats(db)
    expect(stats.totalMembers).toBe(2)
    expect(stats.activeMembers).toBe(1)
    expect(stats.baptismsThisYear).toBe(1)
    expect(stats.newMembersThisMonth).toBe(2)
    expect(stats.growthByMonth).toHaveLength(12)
  })
})
