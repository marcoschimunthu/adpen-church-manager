import { ipcMain } from 'electron'
import type { Database } from 'better-sqlite3'
import type {
  MemberInput,
  MemberListFilters,
  Permission,
  SessionUser,
  UnitInput
} from '../shared/types'
import * as audit from './services/audit'
import * as auth from './services/auth'
import * as dashboard from './services/dashboard'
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

  handle('audit:list', (limit?: number) => {
    require('audit.read')
    return audit.list(db, limit)
  })

  handle('dashboard:stats', () => {
    require('members.read')
    return dashboard.stats(db)
  })
}
