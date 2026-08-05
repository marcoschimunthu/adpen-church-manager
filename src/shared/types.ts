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
  'users.read',
  'users.write',
  'audit.read'
] as const

export type Permission = (typeof PERMISSIONS)[number]

export type RoleName = 'ADMIN' | 'PASTOR' | 'SECRETARIO' | 'LEITOR'

export const ROLE_PERMISSIONS: Record<RoleName, Permission[]> = {
  ADMIN: [...PERMISSIONS],
  PASTOR: ['units.read', 'units.write', 'members.read', 'members.write', 'audit.read'],
  SECRETARIO: ['units.read', 'members.read', 'members.write'],
  LEITOR: ['units.read', 'members.read']
}

export const ROLE_LABELS: Record<RoleName, string> = {
  ADMIN: 'Administrador',
  PASTOR: 'Pastor',
  SECRETARIO: 'Secretário',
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
