import { contextBridge, ipcRenderer } from 'electron'
import type {
  Account,
  AccountBalance,
  AccountInput,
  AuditEntry,
  DashboardStats,
  Department,
  DepartmentDetail,
  DepartmentInput,
  DepartmentRole,
  FinanceSummary,
  Member,
  MemberInput,
  MemberListFilters,
  MemberListResult,
  SessionUser,
  Transaction,
  TransactionFilters,
  TransactionInput,
  TransactionListResult,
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
  departments: {
    list: (unitId?: number | null) => invoke<DepartmentDetail[]>('departments:list', unitId),
    create: (input: DepartmentInput) => invoke<Department>('departments:create', input),
    rename: (id: number, name: string) => invoke<Department>('departments:rename', id, name),
    remove: (id: number) => invoke<boolean>('departments:delete', id),
    assign: (departmentId: number, memberId: number, role: DepartmentRole) =>
      invoke<boolean>('departments:assign', departmentId, memberId, role),
    unassign: (departmentId: number, memberId: number) =>
      invoke<boolean>('departments:unassign', departmentId, memberId)
  },
  finance: {
    accounts: () => invoke<AccountBalance[]>('finance:accounts'),
    createAccount: (input: AccountInput) => invoke<Account>('finance:createAccount', input),
    setAccountActive: (id: number, active: boolean) =>
      invoke<boolean>('finance:setAccountActive', id, active),
    transactions: (filters: TransactionFilters) =>
      invoke<TransactionListResult>('finance:transactions', filters),
    createTransaction: (input: TransactionInput) =>
      invoke<Transaction>('finance:createTransaction', input),
    decide: (id: number, status: 'APROVADO' | 'REJEITADO') =>
      invoke<Transaction>('finance:decide', id, status),
    removeTransaction: (id: number) => invoke<boolean>('finance:deleteTransaction', id),
    summary: (unitId?: number | null) => invoke<FinanceSummary>('finance:summary', unitId)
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
