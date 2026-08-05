import { ipcMain } from 'electron'
import type { Database } from 'better-sqlite3'
import type {
  AccountInput,
  DepartmentInput,
  DepartmentRole,
  MemberInput,
  MemberListFilters,
  Permission,
  SessionUser,
  TransactionFilters,
  TransactionInput,
  UnitInput
} from '../shared/types'
import * as audit from './services/audit'
import * as auth from './services/auth'
import * as dashboard from './services/dashboard'
import * as departments from './services/departments'
import * as finance from './services/finance'
import * as members from './services/members'
import * as units from './services/units'
import * as users from './services/users'

/** Single in-process session: the desktop app serves one signed-in operator at a time. */
let session: SessionUser | null = null

export function getSession(): SessionUser | null {
  return session
}

function require(permission: Permission): SessionUser {
  return auth.assertPermission(session, permission)
}

export function registerIpc(db: Database): void {
  const handle = (channel: string, fn: (...args: never[]) => unknown): void => {
    ipcMain.handle(channel, async (_event, ...args) => {
      try {
        return { ok: true, data: await (fn as (...a: unknown[]) => unknown)(...args) }
      } catch (error) {
        return { ok: false, error: (error as Error).message }
      }
    })
  }

  handle('auth:login', (username: string, password: string) => {
    session = auth.login(db, username, password)
    return session
  })
  handle('auth:logout', () => {
    if (session) audit.record(db, session, 'LOGOUT', 'user', session.id)
    session = null
    return true
  })
  handle('auth:session', () => session)
  handle('auth:changePassword', (currentPassword: string, newPassword: string) => {
    if (!session) throw new auth.AuthError('Sessão não iniciada')
    auth.changePassword(db, session, currentPassword, newPassword)
    return true
  })

  handle('units:tree', () => {
    require('units.read')
    return units.tree(db)
  })
  handle('units:list', () => {
    require('units.read')
    return units.list(db)
  })
  handle('units:create', (input: UnitInput) => {
    const user = require('units.write')
    const unit = units.create(db, input)
    audit.record(db, user, 'CRIAR', 'unit', unit.id, unit.name)
    return unit
  })
  handle('units:update', (id: number, input: UnitInput) => {
    const user = require('units.write')
    const unit = units.update(db, id, input)
    audit.record(db, user, 'ACTUALIZAR', 'unit', unit.id, unit.name)
    return unit
  })
  handle('units:delete', (id: number) => {
    const user = require('units.write')
    units.remove(db, id)
    audit.record(db, user, 'REMOVER', 'unit', id)
    return true
  })

  handle('members:list', (filters: MemberListFilters) => {
    require('members.read')
    return members.list(db, filters)
  })
  handle('members:get', (id: number) => {
    require('members.read')
    return members.get(db, id)
  })
  handle('members:create', (input: MemberInput) => {
    const user = require('members.write')
    const member = members.create(db, input)
    audit.record(db, user, 'CRIAR', 'member', member.id, member.fullName)
    return member
  })
  handle('members:update', (id: number, input: MemberInput) => {
    const user = require('members.write')
    const member = members.update(db, id, input)
    audit.record(db, user, 'ACTUALIZAR', 'member', member.id, member.fullName)
    return member
  })
  handle('members:delete', (id: number) => {
    const user = require('members.write')
    members.remove(db, id)
    audit.record(db, user, 'REMOVER', 'member', id)
    return true
  })

  handle('users:list', () => {
    require('users.read')
    return users.list(db)
  })
  handle('users:create', (input: users.CreateUserInput) => {
    const actor = require('users.write')
    const created = users.create(db, input)
    audit.record(db, actor, 'CRIAR', 'user', created.id, created.username)
    return created
  })
  handle('users:setActive', (id: number, active: boolean) => {
    const actor = require('users.write')
    users.setActive(db, id, active)
    audit.record(db, actor, active ? 'ACTIVAR' : 'DESACTIVAR', 'user', id)
    return true
  })

  handle('departments:list', (unitId?: number | null) => {
    require('departments.read')
    return departments.list(db, unitId)
  })
  handle('departments:create', (input: DepartmentInput) => {
    const user = require('departments.write')
    const department = departments.create(db, input)
    audit.record(db, user, 'CRIAR', 'department', department.id, department.name)
    return department
  })
  handle('departments:rename', (id: number, name: string) => {
    const user = require('departments.write')
    const department = departments.rename(db, id, name)
    audit.record(db, user, 'ACTUALIZAR', 'department', id, department.name)
    return department
  })
  handle('departments:delete', (id: number) => {
    const user = require('departments.write')
    departments.remove(db, id)
    audit.record(db, user, 'REMOVER', 'department', id)
    return true
  })
  handle('departments:assign', (departmentId: number, memberId: number, role: DepartmentRole) => {
    const user = require('departments.write')
    departments.assign(db, departmentId, memberId, role)
    audit.record(db, user, 'NOMEAR', 'department', departmentId, `membro ${memberId} como ${role}`)
    return true
  })
  handle('departments:unassign', (departmentId: number, memberId: number) => {
    const user = require('departments.write')
    departments.unassign(db, departmentId, memberId)
    audit.record(db, user, 'EXONERAR', 'department', departmentId, `membro ${memberId}`)
    return true
  })

  handle('finance:accounts', () => {
    require('finance.read')
    return finance.accounts(db)
  })
  handle('finance:createAccount', (input: AccountInput) => {
    const user = require('finance.write')
    const account = finance.createAccount(db, input)
    audit.record(db, user, 'CRIAR', 'account', account.id, account.name)
    return account
  })
  handle('finance:setAccountActive', (id: number, active: boolean) => {
    const user = require('finance.write')
    finance.setAccountActive(db, id, active)
    audit.record(db, user, active ? 'ACTIVAR' : 'DESACTIVAR', 'account', id)
    return true
  })
  handle('finance:transactions', (filters: TransactionFilters) => {
    require('finance.read')
    return finance.listTransactions(db, filters)
  })
  handle('finance:createTransaction', (input: TransactionInput) => {
    const user = require('finance.write')
    const transaction = finance.createTransaction(db, user, input)
    audit.record(
      db,
      user,
      'REGISTAR',
      'transaction',
      transaction.id,
      `${transaction.kind} ${transaction.category} ${transaction.amountCents}`
    )
    return transaction
  })
  handle('finance:decide', (id: number, status: 'APROVADO' | 'REJEITADO') => {
    const user = require('finance.approve')
    const transaction = finance.decide(db, user, id, status)
    audit.record(db, user, status, 'transaction', id)
    return transaction
  })
  handle('finance:deleteTransaction', (id: number) => {
    const user = require('finance.write')
    finance.removeTransaction(db, id)
    audit.record(db, user, 'REMOVER', 'transaction', id)
    return true
  })
  handle('finance:summary', (unitId?: number | null) => {
    require('finance.read')
    return finance.summary(db, unitId)
  })

  handle('audit:list', (limit?: number) => {
    require('audit.read')
    return audit.list(db, limit)
  })

  handle('dashboard:stats', () => {
    require('members.read')
    return dashboard.stats(db)
  })
}
