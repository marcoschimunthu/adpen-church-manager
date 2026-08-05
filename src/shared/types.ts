export const UNIT_TYPES = [
  'CONVENCAO_NACIONAL',
  'CAMPO_ECLESIASTICO',
  'SUPERINTENDENCIA',
  'IGREJA_SEDE',
  'IGREJA_FILIAL',
  'CONGREGACAO',
  'PONTO_DE_PREGACAO'
] as const

export type UnitType = (typeof UNIT_TYPES)[number]

export const UNIT_TYPE_LABELS: Record<UnitType, string> = {
  CONVENCAO_NACIONAL: 'Convenção Nacional',
  CAMPO_ECLESIASTICO: 'Campo Eclesiástico',
  SUPERINTENDENCIA: 'Superintendência',
  IGREJA_SEDE: 'Igreja Sede',
  IGREJA_FILIAL: 'Igreja Filial',
  CONGREGACAO: 'Congregação',
  PONTO_DE_PREGACAO: 'Ponto de Pregação'
}

/** Allowed parent types for each unit type, ordered from top of the hierarchy. */
export const UNIT_PARENT_TYPES: Record<UnitType, UnitType[]> = {
  CONVENCAO_NACIONAL: [],
  CAMPO_ECLESIASTICO: ['CONVENCAO_NACIONAL'],
  SUPERINTENDENCIA: ['CAMPO_ECLESIASTICO'],
  IGREJA_SEDE: ['SUPERINTENDENCIA', 'CAMPO_ECLESIASTICO'],
  IGREJA_FILIAL: ['IGREJA_SEDE'],
  CONGREGACAO: ['IGREJA_SEDE', 'IGREJA_FILIAL'],
  PONTO_DE_PREGACAO: ['IGREJA_SEDE', 'IGREJA_FILIAL', 'CONGREGACAO']
}

export const MINISTRY_ROLES = [
  'PASTOR_PRESIDENTE',
  'PASTOR_VICE',
  'PASTOR_AUXILIAR',
  'EVANGELISTA',
  'PRESBITERO',
  'DIACONO',
  'COOPERADOR',
  'SECRETARIO',
  'TESOUREIRO',
  'RESPONSAVEL_DEPARTAMENTO',
  'MEMBRO'
] as const

export type MinistryRole = (typeof MINISTRY_ROLES)[number]

export const MINISTRY_ROLE_LABELS: Record<MinistryRole, string> = {
  PASTOR_PRESIDENTE: 'Pastor Presidente',
  PASTOR_VICE: 'Pastor Vice',
  PASTOR_AUXILIAR: 'Pastor Auxiliar',
  EVANGELISTA: 'Evangelista',
  PRESBITERO: 'Presbítero',
  DIACONO: 'Diácono',
  COOPERADOR: 'Cooperador',
  SECRETARIO: 'Secretário',
  TESOUREIRO: 'Tesoureiro',
  RESPONSAVEL_DEPARTAMENTO: 'Responsável de Departamento',
  MEMBRO: 'Membro'
}

export const PERMISSIONS = [
  'units.read',
  'units.write',
  'members.read',
  'members.write',
  'departments.read',
  'departments.write',
  'finance.read',
  'finance.write',
  'finance.approve',
  'users.read',
  'users.write',
  'audit.read'
] as const

export type Permission = (typeof PERMISSIONS)[number]

export type RoleName = 'ADMIN' | 'PASTOR' | 'SECRETARIO' | 'TESOUREIRO' | 'LEITOR'

export const ROLE_PERMISSIONS: Record<RoleName, Permission[]> = {
  ADMIN: [...PERMISSIONS],
  PASTOR: [
    'units.read',
    'units.write',
    'members.read',
    'members.write',
    'departments.read',
    'departments.write',
    'finance.read',
    'finance.approve',
    'audit.read'
  ],
  SECRETARIO: [
    'units.read',
    'members.read',
    'members.write',
    'departments.read',
    'departments.write',
    'finance.read'
  ],
  TESOUREIRO: ['units.read', 'members.read', 'departments.read', 'finance.read', 'finance.write'],
  LEITOR: ['units.read', 'members.read', 'departments.read']
}

export const ROLE_LABELS: Record<RoleName, string> = {
  ADMIN: 'Administrador',
  PASTOR: 'Pastor',
  SECRETARIO: 'Secretário',
  TESOUREIRO: 'Tesoureiro',
  LEITOR: 'Leitor'
}

export interface Unit {
  id: number
  parentId: number | null
  type: UnitType
  name: string
  city: string | null
  province: string | null
  country: string | null
  foundedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface UnitNode extends Unit {
  memberCount: number
  children: UnitNode[]
}

export type UnitInput = Omit<Unit, 'id' | 'createdAt' | 'updatedAt'>

export type MemberStatus = 'ATIVO' | 'INATIVO' | 'TRANSFERIDO' | 'DISCIPLINADO' | 'FALECIDO'

export const MEMBER_STATUS_LABELS: Record<MemberStatus, string> = {
  ATIVO: 'Activo',
  INATIVO: 'Inactivo',
  TRANSFERIDO: 'Transferido',
  DISCIPLINADO: 'Disciplinado',
  FALECIDO: 'Falecido'
}

export interface Member {
  id: number
  unitId: number
  fullName: string
  sex: 'M' | 'F'
  maritalStatus: string | null
  birthDate: string | null
  documentType: 'BI' | 'PASSAPORTE' | null
  documentNumber: string | null
  nuit: string | null
  phone: string | null
  email: string | null
  address: string | null
  profession: string | null
  education: string | null
  photoPath: string | null
  conversionDate: string | null
  waterBaptismDate: string | null
  spiritBaptismDate: string | null
  spiritualGifts: string | null
  ministryRole: MinistryRole
  originChurch: string | null
  status: MemberStatus
  notes: string | null
  createdAt: string
  updatedAt: string
}

export type MemberInput = Omit<Member, 'id' | 'createdAt' | 'updatedAt'>

export interface MemberListFilters {
  search?: string
  unitId?: number | null
  status?: MemberStatus | null
  ministryRole?: MinistryRole | null
  limit?: number
  offset?: number
}

export interface MemberListResult {
  items: (Member & { unitName: string })[]
  total: number
}

export interface SessionUser {
  id: number
  username: string
  fullName: string
  role: RoleName
  unitId: number | null
  permissions: Permission[]
}

export interface AuditEntry {
  id: number
  userId: number | null
  username: string | null
  action: string
  entity: string
  entityId: string | null
  details: string | null
  createdAt: string
}

export const DEPARTMENT_TYPES = [
  'LOUVOR',
  'JOVENS',
  'ADOLESCENTES',
  'CRIANCAS',
  'ESCOLA_DOMINICAL',
  'MISSOES',
  'EVANGELISMO',
  'MULHERES',
  'HOMENS',
  'CASAIS',
  'ACAO_SOCIAL',
  'INTERCESSAO',
  'COMUNICACAO',
  'PATRIMONIO',
  'FINANCAS'
] as const

export type DepartmentType = (typeof DEPARTMENT_TYPES)[number]

export const DEPARTMENT_TYPE_LABELS: Record<DepartmentType, string> = {
  LOUVOR: 'Ministério de Louvor',
  JOVENS: 'Jovens',
  ADOLESCENTES: 'Adolescentes',
  CRIANCAS: 'Crianças',
  ESCOLA_DOMINICAL: 'Escola Dominical',
  MISSOES: 'Missões',
  EVANGELISMO: 'Evangelismo',
  MULHERES: 'Mulheres',
  HOMENS: 'Homens',
  CASAIS: 'Casais',
  ACAO_SOCIAL: 'Acção Social',
  INTERCESSAO: 'Intercessão',
  COMUNICACAO: 'Comunicação',
  PATRIMONIO: 'Património',
  FINANCAS: 'Finanças'
}

export const DEPARTMENT_ROLES = ['DIRECTOR', 'VICE_DIRECTOR', 'SECRETARIO', 'TESOUREIRO', 'MEMBRO'] as const

export type DepartmentRole = (typeof DEPARTMENT_ROLES)[number]

export const DEPARTMENT_ROLE_LABELS: Record<DepartmentRole, string> = {
  DIRECTOR: 'Director',
  VICE_DIRECTOR: 'Vice Director',
  SECRETARIO: 'Secretário',
  TESOUREIRO: 'Tesoureiro',
  MEMBRO: 'Membro'
}

/** Roles that only one member may hold in a department at a time. */
export const UNIQUE_DEPARTMENT_ROLES: DepartmentRole[] = [
  'DIRECTOR',
  'VICE_DIRECTOR',
  'SECRETARIO',
  'TESOUREIRO'
]

export interface Department {
  id: number
  unitId: number
  type: DepartmentType
  name: string
  createdAt: string
  updatedAt: string
}

export type DepartmentInput = Omit<Department, 'id' | 'createdAt' | 'updatedAt'>

export interface DepartmentMember {
  memberId: number
  fullName: string
  role: DepartmentRole
  joinedAt: string
}

export interface DepartmentDetail extends Department {
  unitName: string
  members: DepartmentMember[]
}

export type AccountType = 'BANCO' | 'CAIXA'

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  BANCO: 'Conta bancária',
  CAIXA: 'Caixa'
}

export interface Account {
  id: number
  unitId: number
  name: string
  type: AccountType
  bankName: string | null
  accountNumber: string | null
  openingBalanceCents: number
  active: boolean
  createdAt: string
}

export type AccountInput = Omit<Account, 'id' | 'createdAt'>

export interface AccountBalance extends Account {
  unitName: string
  /** Opening balance plus every approved movement on the account. */
  balanceCents: number
  pendingCents: number
}

export type TransactionKind = 'ENTRADA' | 'SAIDA'

export const INCOME_CATEGORIES = [
  'DIZIMO',
  'OFERTA',
  'CONSTRUCAO',
  'CAMPANHA',
  'MISSOES',
  'PROJETO',
  'DOACAO',
  'OUTRA_ENTRADA'
] as const

export const EXPENSE_CATEGORIES = [
  'SALARIOS',
  'RENDA',
  'AGUA_LUZ',
  'MANUTENCAO',
  'TRANSPORTE',
  'MATERIAL',
  'ACAO_SOCIAL',
  'EVENTOS',
  'OUTRA_SAIDA'
] as const

export type TransactionCategory =
  | (typeof INCOME_CATEGORIES)[number]
  | (typeof EXPENSE_CATEGORIES)[number]

export const CATEGORY_LABELS: Record<TransactionCategory, string> = {
  DIZIMO: 'Dízimo',
  OFERTA: 'Oferta',
  CONSTRUCAO: 'Construção',
  CAMPANHA: 'Campanha',
  MISSOES: 'Missões',
  PROJETO: 'Projecto',
  DOACAO: 'Doação',
  OUTRA_ENTRADA: 'Outra entrada',
  SALARIOS: 'Salários',
  RENDA: 'Renda',
  AGUA_LUZ: 'Água e electricidade',
  MANUTENCAO: 'Manutenção',
  TRANSPORTE: 'Transporte',
  MATERIAL: 'Material',
  ACAO_SOCIAL: 'Acção social',
  EVENTOS: 'Eventos',
  OUTRA_SAIDA: 'Outra saída'
}

export const CATEGORIES_BY_KIND: Record<TransactionKind, readonly TransactionCategory[]> = {
  ENTRADA: INCOME_CATEGORIES,
  SAIDA: EXPENSE_CATEGORIES
}

export type TransactionStatus = 'PENDENTE' | 'APROVADO' | 'REJEITADO'

export const TRANSACTION_STATUS_LABELS: Record<TransactionStatus, string> = {
  PENDENTE: 'Pendente',
  APROVADO: 'Aprovado',
  REJEITADO: 'Rejeitado'
}

export interface Transaction {
  id: number
  accountId: number
  unitId: number
  date: string
  kind: TransactionKind
  category: TransactionCategory
  /** Always positive; the sign comes from `kind`. Stored in cents (meticais × 100). */
  amountCents: number
  description: string | null
  memberId: number | null
  departmentId: number | null
  reference: string | null
  status: TransactionStatus
  createdBy: number | null
  approvedBy: number | null
  approvedAt: string | null
  createdAt: string
}

export type TransactionInput = Pick<
  Transaction,
  | 'accountId'
  | 'date'
  | 'kind'
  | 'category'
  | 'amountCents'
  | 'description'
  | 'memberId'
  | 'departmentId'
  | 'reference'
>

export interface TransactionRow extends Transaction {
  accountName: string
  unitName: string
  memberName: string | null
  departmentName: string | null
}

export interface TransactionFilters {
  accountId?: number | null
  unitId?: number | null
  kind?: TransactionKind | null
  category?: TransactionCategory | null
  status?: TransactionStatus | null
  from?: string | null
  to?: string | null
  limit?: number
  offset?: number
}

export interface TransactionListResult {
  items: TransactionRow[]
  total: number
  incomeCents: number
  expenseCents: number
}

export interface FinanceSummary {
  balanceCents: number
  monthIncomeCents: number
  monthExpenseCents: number
  pendingCount: number
  cashFlowByMonth: { month: string; entradas: number; saidas: number }[]
  incomeByCategory: { category: TransactionCategory; totalCents: number }[]
  expenseByCategory: { category: TransactionCategory; totalCents: number }[]
}

export interface DashboardStats {
  totalMembers: number
  activeMembers: number
  newMembersThisMonth: number
  baptismsThisYear: number
  unitCount: number
  membersByUnitType: { type: UnitType; count: number }[]
  growthByMonth: { month: string; members: number }[]
  birthdaysThisMonth: { id: number; fullName: string; birthDate: string; unitName: string }[]
}
