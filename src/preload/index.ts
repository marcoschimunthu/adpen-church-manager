import { contextBridge, ipcRenderer } from 'electron'
import type {
  AuditEntry,
  DashboardStats,
  Member,
  MemberInput,
  MemberListFilters,
  MemberListResult,
  SessionUser,
  Unit,
  UnitInput,
  UnitNode
} from '../shared/types'

export interface IpcResult<T> {
  ok: boolean
  data?: T
  error?: string
}

async function invoke<T>(channel: string, ...args: unknown[]): Promise<T> {
  const result = (await ipcRenderer.invoke(channel, ...args)) as IpcResult<T>
  if (!result.ok) throw new Error(result.error ?? 'Erro desconhecido')
  return result.data as T
}

export interface UserSummary {
  id: number
  username: string
  fullName: string
  role: SessionUser['role']
  unitId: number | null
  active: boolean
  lastLoginAt: string | null
}

export const api = {
  auth: {
    login: (username: string, password: string) =>
      invoke<SessionUser>('auth:login', username, password),
    logout: () => invoke<boolean>('auth:logout'),
    session: () => invoke<SessionUser | null>('auth:session'),
    changePassword: (currentPassword: string, newPassword: string) =>
      invoke<boolean>('auth:changePassword', currentPassword, newPassword)
  },
  units: {
    tree: () => invoke<UnitNode[]>('units:tree'),
    list: () => invoke<Unit[]>('units:list'),
    create: (input: UnitInput) => invoke<Unit>('units:create', input),
    update: (id: number, input: UnitInput) => invoke<Unit>('units:update', id, input),
    remove: (id: number) => invoke<boolean>('units:delete', id)
  },
  members: {
    list: (filters: MemberListFilters) => invoke<MemberListResult>('members:list', filters),
    get: (id: number) => invoke<Member>('members:get', id),
    create: (input: MemberInput) => invoke<Member>('members:create', input),
    update: (id: number, input: MemberInput) => invoke<Member>('members:update', id, input),
    remove: (id: number) => invoke<boolean>('members:delete', id)
  },
  users: {
    list: () => invoke<UserSummary[]>('users:list'),
    create: (input: {
      username: string
      fullName: string
      password: string
      role: SessionUser['role']
      unitId: number | null
    }) => invoke<UserSummary>('users:create', input),
    setActive: (id: number, active: boolean) => invoke<boolean>('users:setActive', id, active)
  },
  audit: {
    list: (limit?: number) => invoke<AuditEntry[]>('audit:list', limit)
  },
  dashboard: {
    stats: () => invoke<DashboardStats>('dashboard:stats')
  }
}

export type Api = typeof api

contextBridge.exposeInMainWorld('api', api)
