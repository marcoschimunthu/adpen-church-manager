import { beforeEach, describe, expect, it } from 'vitest'
import type { Database } from 'better-sqlite3'
import { openDatabase } from '../src/main/db'
import * as departments from '../src/main/services/departments'
import * as finance from '../src/main/services/finance'
import * as members from '../src/main/services/members'
import * as units from '../src/main/services/units'
import * as usersService from '../src/main/services/users'
import type { AccountInput, MemberInput, SessionUser, TransactionInput } from '../src/shared/types'
import { ROLE_PERMISSIONS } from '../src/shared/types'

let db: Database
let unitId: number
let otherUnitId: number
let tesoureiro: SessionUser
let pastor: SessionUser

function createUser(username: string, role: 'TESOUREIRO' | 'PASTOR'): SessionUser {
  const created = usersService.create(db, {
    username,
    fullName: username,
    password: 'palavra-passe',
    role,
    unitId: null
  })
  return { ...created, permissions: ROLE_PERMISSIONS[role] }
}

function member(unit: number, fullName: string): MemberInput {
  return {
    unitId: unit,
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

function account(unit: number, name: string, opening = 0): AccountInput {
  return {
    unitId: unit,
    name,
    type: 'CAIXA',
    bankName: null,
    accountNumber: null,
    openingBalanceCents: opening,
    active: true
  }
}

function tithe(accountId: number, amountCents: number): TransactionInput {
  return {
    accountId,
    date: new Date().toISOString().slice(0, 10),
    kind: 'ENTRADA',
    category: 'DIZIMO',
    amountCents,
    description: null,
    memberId: null,
    departmentId: null,
    reference: null
  }
}

beforeEach(() => {
  db = openDatabase(':memory:')
  const root = units.list(db).find((u) => u.parentId === null)!
  const campo = units.create(db, {
    parentId: root.id,
    type: 'CAMPO_ECLESIASTICO',
    name: 'Campo',
    city: null,
    province: null,
    country: null,
    foundedAt: null
  })
  unitId = units.create(db, {
    parentId: campo.id,
    type: 'IGREJA_SEDE',
    name: 'Sede',
    city: null,
    province: null,
    country: null,
    foundedAt: null
  }).id
  otherUnitId = units.create(db, {
    parentId: unitId,
    type: 'CONGREGACAO',
    name: 'Congregação',
    city: null,
    province: null,
    country: null,
    foundedAt: null
  }).id
  tesoureiro = createUser('tesoureiro', 'TESOUREIRO')
  pastor = createUser('pastor', 'PASTOR')
})

describe('departments', () => {
  it('rejects duplicates of the same department in one unit', () => {
    departments.create(db, { unitId, type: 'LOUVOR', name: 'Ministério de Louvor' })
    expect(() =>
      departments.create(db, { unitId, type: 'LOUVOR', name: 'Louvor' })
    ).toThrow(units.ValidationError)
  })

  it('only accepts members of the same unit', () => {
    const department = departments.create(db, { unitId, type: 'JOVENS', name: 'Jovens' })
    const outsider = members.create(db, member(otherUnitId, 'Alheio'))
    expect(() => departments.assign(db, department.id, outsider.id, 'MEMBRO')).toThrow(
      units.ValidationError
    )
  })

  it('keeps leadership roles unique but allows many plain members', () => {
    const department = departments.create(db, { unitId, type: 'MISSOES', name: 'Missões' })
    const first = members.create(db, member(unitId, 'Primeiro'))
    const second = members.create(db, member(unitId, 'Segundo'))

    departments.assign(db, department.id, first.id, 'DIRECTOR')
    expect(() => departments.assign(db, department.id, second.id, 'DIRECTOR')).toThrow(
      units.ValidationError
    )

    departments.assign(db, department.id, second.id, 'MEMBRO')
    // Re-assigning the current director to the same role must not collide with itself.
    departments.assign(db, department.id, first.id, 'DIRECTOR')

    const detail = departments.list(db, unitId).find((d) => d.id === department.id)!
    expect(detail.members).toHaveLength(2)
  })
})

describe('finance', () => {
  it('counts only approved movements in the balance', () => {
    const acc = finance.createAccount(db, account(unitId, 'Caixa Geral', 100_00))
    const pending = finance.createTransaction(db, tesoureiro, tithe(acc.id, 50_00))
    expect(finance.accounts(db)[0].balanceCents).toBe(100_00)
    expect(finance.accounts(db)[0].pendingCents).toBe(50_00)

    finance.decide(db, pastor, pending.id, 'APROVADO')
    expect(finance.accounts(db)[0].balanceCents).toBe(150_00)
    expect(finance.summary(db).balanceCents).toBe(150_00)
  })

  it('enforces segregation of duties and single decision', () => {
    const acc = finance.createAccount(db, account(unitId, 'Caixa'))
    const transaction = finance.createTransaction(db, tesoureiro, tithe(acc.id, 10_00))

    expect(() => finance.decide(db, tesoureiro, transaction.id, 'APROVADO')).toThrow(
      units.ValidationError
    )
    finance.decide(db, pastor, transaction.id, 'APROVADO')
    expect(() => finance.decide(db, pastor, transaction.id, 'REJEITADO')).toThrow(
      units.ValidationError
    )
    expect(() => finance.removeTransaction(db, transaction.id)).toThrow(units.ValidationError)
  })

  it('validates amount, category and department consistency', () => {
    const acc = finance.createAccount(db, account(unitId, 'Caixa'))
    expect(() => finance.createTransaction(db, tesoureiro, tithe(acc.id, 0))).toThrow(
      units.ValidationError
    )
    expect(() =>
      finance.createTransaction(db, tesoureiro, {
        ...tithe(acc.id, 10_00),
        kind: 'SAIDA',
        category: 'DIZIMO'
      })
    ).toThrow(units.ValidationError)

    const foreign = departments.create(db, { unitId: otherUnitId, type: 'LOUVOR', name: 'Louvor' })
    expect(() =>
      finance.createTransaction(db, tesoureiro, { ...tithe(acc.id, 10_00), departmentId: foreign.id })
    ).toThrow(units.ValidationError)
  })

  it('summarises cash flow and categories from approved movements only', () => {
    const acc = finance.createAccount(db, account(unitId, 'Caixa'))
    const income = finance.createTransaction(db, tesoureiro, tithe(acc.id, 200_00))
    const expense = finance.createTransaction(db, tesoureiro, {
      ...tithe(acc.id, 80_00),
      kind: 'SAIDA',
      category: 'RENDA'
    })
    finance.createTransaction(db, tesoureiro, tithe(acc.id, 999_00)) // fica pendente

    finance.decide(db, pastor, income.id, 'APROVADO')
    finance.decide(db, pastor, expense.id, 'APROVADO')

    const summary = finance.summary(db)
    expect(summary.monthIncomeCents).toBe(200_00)
    expect(summary.monthExpenseCents).toBe(80_00)
    expect(summary.pendingCount).toBe(1)
    expect(summary.cashFlowByMonth).toHaveLength(12)
    expect(summary.incomeByCategory).toEqual([{ category: 'DIZIMO', totalCents: 200_00 }])
    expect(summary.expenseByCategory).toEqual([{ category: 'RENDA', totalCents: 80_00 }])
  })

  it('filters transactions and reports totals', () => {
    const acc = finance.createAccount(db, account(unitId, 'Caixa'))
    finance.createTransaction(db, tesoureiro, tithe(acc.id, 100_00))
    finance.createTransaction(db, tesoureiro, {
      ...tithe(acc.id, 40_00),
      kind: 'SAIDA',
      category: 'TRANSPORTE'
    })

    const all = finance.listTransactions(db, {})
    expect(all.total).toBe(2)
    expect(all.incomeCents).toBe(100_00)
    expect(all.expenseCents).toBe(40_00)

    expect(finance.listTransactions(db, { kind: 'SAIDA' }).total).toBe(1)
    expect(finance.listTransactions(db, { unitId: otherUnitId }).total).toBe(0)
  })
})
