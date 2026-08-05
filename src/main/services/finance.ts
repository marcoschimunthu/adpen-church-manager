import type { Database } from 'better-sqlite3'
import {
  CATEGORIES_BY_KIND,
  type Account,
  type AccountBalance,
  type AccountInput,
  type AccountType,
  type FinanceSummary,
  type SessionUser,
  type Transaction,
  type TransactionCategory,
  type TransactionFilters,
  type TransactionInput,
  type TransactionKind,
  type TransactionListResult,
  type TransactionRow,
  type TransactionStatus
} from '../../shared/types'
import { ValidationError } from './units'

function mapAccount(r: Record<string, unknown>): Account {
  return {
    id: r.id as number,
    unitId: r.unit_id as number,
    name: r.name as string,
    type: r.type as AccountType,
    bankName: r.bank_name as string | null,
    accountNumber: r.account_number as string | null,
    openingBalanceCents: r.opening_balance_cents as number,
    active: Boolean(r.active),
    createdAt: r.created_at as string
  }
}

/**
 * Balances only count approved movements; pending ones are reported separately so the
 * treasurer sees what is still waiting for approval.
 */
export function accounts(db: Database): AccountBalance[] {
  const rows = db
    .prepare(
      `SELECT a.*, u.name AS unit_name,
              COALESCE(SUM(CASE WHEN t.status = 'APROVADO'
                                THEN CASE t.kind WHEN 'ENTRADA' THEN t.amount_cents ELSE -t.amount_cents END
                           END), 0) AS movement_cents,
              COALESCE(SUM(CASE WHEN t.status = 'PENDENTE'
                                THEN CASE t.kind WHEN 'ENTRADA' THEN t.amount_cents ELSE -t.amount_cents END
                           END), 0) AS pending_cents
       FROM accounts a
       JOIN units u ON u.id = a.unit_id
       LEFT JOIN transactions t ON t.account_id = a.id
       GROUP BY a.id ORDER BY u.name, a.name`
    )
    .all() as Record<string, unknown>[]

  return rows.map((r) => ({
    ...mapAccount(r),
    unitName: r.unit_name as string,
    balanceCents: (r.opening_balance_cents as number) + (r.movement_cents as number),
    pendingCents: r.pending_cents as number
  }))
}

export function createAccount(db: Database, input: AccountInput): Account {
  if (!input.name.trim()) throw new ValidationError('O nome da conta é obrigatório')
  if (input.type !== 'BANCO' && input.type !== 'CAIXA') throw new ValidationError('Tipo de conta inválido')
  if (!Number.isInteger(input.openingBalanceCents)) {
    throw new ValidationError('Saldo inicial inválido')
  }
  const unit = db.prepare('SELECT id FROM units WHERE id = ?').get(input.unitId)
  if (!unit) throw new ValidationError('Unidade inválida')

  const info = db
    .prepare(
      `INSERT INTO accounts (unit_id, name, type, bank_name, account_number, opening_balance_cents, active)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.unitId,
      input.name.trim(),
      input.type,
      input.bankName,
      input.accountNumber,
      input.openingBalanceCents,
      input.active ? 1 : 0
    )
  return mapAccount(
    db.prepare('SELECT * FROM accounts WHERE id = ?').get(Number(info.lastInsertRowid)) as Record<
      string,
      unknown
    >
  )
}

export function setAccountActive(db: Database, id: number, active: boolean): void {
  db.prepare('UPDATE accounts SET active = ? WHERE id = ?').run(active ? 1 : 0, id)
}

function mapTransaction(r: Record<string, unknown>): Transaction {
  return {
    id: r.id as number,
    accountId: r.account_id as number,
    unitId: r.unit_id as number,
    date: r.date as string,
    kind: r.kind as TransactionKind,
    category: r.category as TransactionCategory,
    amountCents: r.amount_cents as number,
    description: r.description as string | null,
    memberId: r.member_id as number | null,
    departmentId: r.department_id as number | null,
    reference: r.reference as string | null,
    status: r.status as TransactionStatus,
    createdBy: r.created_by as number | null,
    approvedBy: r.approved_by as number | null,
    approvedAt: r.approved_at as string | null,
    createdAt: r.created_at as string
  }
}

export function createTransaction(
  db: Database,
  user: SessionUser,
  input: TransactionInput
): Transaction {
  const account = db.prepare('SELECT * FROM accounts WHERE id = ?').get(input.accountId) as
    | Record<string, unknown>
    | undefined
  if (!account) throw new ValidationError('Conta inválida')
  if (!account.active) throw new ValidationError('A conta está inactiva')
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
    throw new ValidationError('O valor deve ser maior que zero')
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) throw new ValidationError('Data inválida')
  if (!CATEGORIES_BY_KIND[input.kind]?.includes(input.category)) {
    throw new ValidationError('A categoria não corresponde ao tipo de movimento')
  }
  if (input.departmentId !== null) {
    const department = db.prepare('SELECT unit_id FROM departments WHERE id = ?').get(
      input.departmentId
    ) as { unit_id: number } | undefined
    if (!department) throw new ValidationError('Departamento inválido')
    if (department.unit_id !== account.unit_id) {
      throw new ValidationError('O departamento pertence a outra unidade')
    }
  }

  const info = db
    .prepare(
      `INSERT INTO transactions (account_id, unit_id, date, kind, category, amount_cents,
        description, member_id, department_id, reference, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      input.accountId,
      account.unit_id,
      input.date,
      input.kind,
      input.category,
      input.amountCents,
      input.description,
      input.memberId,
      input.departmentId,
      input.reference,
      user.id
    )
  return getTransaction(db, Number(info.lastInsertRowid))
}

export function getTransaction(db: Database, id: number): Transaction {
  const row = db.prepare('SELECT * FROM transactions WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined
  if (!row) throw new ValidationError('Movimento não encontrado')
  return mapTransaction(row)
}

/** Approving or rejecting is only allowed while the movement is still pending. */
export function decide(
  db: Database,
  user: SessionUser,
  id: number,
  status: Extract<TransactionStatus, 'APROVADO' | 'REJEITADO'>
): Transaction {
  const current = getTransaction(db, id)
  if (current.status !== 'PENDENTE') throw new ValidationError('O movimento já foi decidido')
  if (current.createdBy === user.id) {
    throw new ValidationError('Não pode aprovar um movimento que registou')
  }
  db.prepare(
    `UPDATE transactions SET status = ?, approved_by = ?, approved_at = datetime('now') WHERE id = ?`
  ).run(status, user.id, id)
  return getTransaction(db, id)
}

export function removeTransaction(db: Database, id: number): void {
  const current = getTransaction(db, id)
  if (current.status === 'APROVADO') {
    throw new ValidationError('Movimentos aprovados não podem ser removidos; registe um estorno')
  }
  db.prepare('DELETE FROM transactions WHERE id = ?').run(id)
}

function buildWhere(filters: TransactionFilters): { clause: string; params: unknown[] } {
  const where: string[] = []
  const params: unknown[] = []
  const add = (sql: string, value: unknown): void => {
    where.push(sql)
    params.push(value)
  }

  if (filters.accountId) add('t.account_id = ?', filters.accountId)
  if (filters.unitId) add('t.unit_id = ?', filters.unitId)
  if (filters.kind) add('t.kind = ?', filters.kind)
  if (filters.category) add('t.category = ?', filters.category)
  if (filters.status) add('t.status = ?', filters.status)
  if (filters.from) add('t.date >= ?', filters.from)
  if (filters.to) add('t.date <= ?', filters.to)

  return { clause: where.length ? `WHERE ${where.join(' AND ')}` : '', params }
}

export function listTransactions(
  db: Database,
  filters: TransactionFilters = {}
): TransactionListResult {
  const { clause, params } = buildWhere(filters)

  const totals = db
    .prepare(
      `SELECT COUNT(*) AS n,
              COALESCE(SUM(CASE WHEN t.kind = 'ENTRADA' THEN t.amount_cents END), 0) AS income,
              COALESCE(SUM(CASE WHEN t.kind = 'SAIDA' THEN t.amount_cents END), 0) AS expense
       FROM transactions t ${clause}`
    )
    .get(...params) as { n: number; income: number; expense: number }

  const limit = Math.min(filters.limit ?? 50, 500)
  const rows = db
    .prepare(
      `SELECT t.*, a.name AS account_name, u.name AS unit_name,
              m.full_name AS member_name, d.name AS department_name
       FROM transactions t
       JOIN accounts a ON a.id = t.account_id
       JOIN units u ON u.id = t.unit_id
       LEFT JOIN members m ON m.id = t.member_id
       LEFT JOIN departments d ON d.id = t.department_id
       ${clause} ORDER BY t.date DESC, t.id DESC LIMIT ? OFFSET ?`
    )
    .all(...params, limit, filters.offset ?? 0) as Record<string, unknown>[]

  const items: TransactionRow[] = rows.map((r) => ({
    ...mapTransaction(r),
    accountName: r.account_name as string,
    unitName: r.unit_name as string,
    memberName: r.member_name as string | null,
    departmentName: r.department_name as string | null
  }))

  return { items, total: totals.n, incomeCents: totals.income, expenseCents: totals.expense }
}

function lastMonths(count: number): string[] {
  const now = new Date()
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (count - 1 - i), 1))
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
  })
}

export function summary(db: Database, unitId?: number | null): FinanceSummary {
  const unitClause = unitId ? 'AND t.unit_id = ?' : ''
  const unitParams = unitId ? [unitId] : []
  const month = new Date().toISOString().slice(0, 7)

  const balance = db
    .prepare(
      `SELECT COALESCE(SUM(a.opening_balance_cents), 0) AS opening FROM accounts a
       ${unitId ? 'WHERE a.unit_id = ?' : ''}`
    )
    .get(...unitParams) as { opening: number }

  const approved = db
    .prepare(
      `SELECT COALESCE(SUM(CASE t.kind WHEN 'ENTRADA' THEN t.amount_cents ELSE -t.amount_cents END), 0) AS net
       FROM transactions t WHERE t.status = 'APROVADO' ${unitClause}`
    )
    .get(...unitParams) as { net: number }

  const monthTotals = db
    .prepare(
      `SELECT COALESCE(SUM(CASE WHEN t.kind = 'ENTRADA' THEN t.amount_cents END), 0) AS income,
              COALESCE(SUM(CASE WHEN t.kind = 'SAIDA' THEN t.amount_cents END), 0) AS expense
       FROM transactions t
       WHERE t.status = 'APROVADO' AND substr(t.date, 1, 7) = ? ${unitClause}`
    )
    .get(month, ...unitParams) as { income: number; expense: number }

  const pending = db
    .prepare(
      `SELECT COUNT(*) AS n FROM transactions t WHERE t.status = 'PENDENTE' ${unitClause}`
    )
    .get(...unitParams) as { n: number }

  const monthly = new Map(
    (
      db
        .prepare(
          `SELECT substr(t.date, 1, 7) AS month,
                  COALESCE(SUM(CASE WHEN t.kind = 'ENTRADA' THEN t.amount_cents END), 0) AS income,
                  COALESCE(SUM(CASE WHEN t.kind = 'SAIDA' THEN t.amount_cents END), 0) AS expense
           FROM transactions t WHERE t.status = 'APROVADO' ${unitClause}
           GROUP BY month`
        )
        .all(...unitParams) as { month: string; income: number; expense: number }[]
    ).map((r) => [r.month, r])
  )

  const byCategory = (kind: TransactionKind): { category: TransactionCategory; totalCents: number }[] =>
    (
      db
        .prepare(
          `SELECT t.category AS category, SUM(t.amount_cents) AS total
           FROM transactions t WHERE t.status = 'APROVADO' AND t.kind = ? ${unitClause}
           GROUP BY t.category ORDER BY total DESC`
        )
        .all(kind, ...unitParams) as { category: TransactionCategory; total: number }[]
    ).map((r) => ({ category: r.category, totalCents: r.total }))

  return {
    balanceCents: balance.opening + approved.net,
    monthIncomeCents: monthTotals.income,
    monthExpenseCents: monthTotals.expense,
    pendingCount: pending.n,
    cashFlowByMonth: lastMonths(12).map((m) => ({
      month: m,
      entradas: monthly.get(m)?.income ?? 0,
      saidas: monthly.get(m)?.expense ?? 0
    })),
    incomeByCategory: byCategory('ENTRADA'),
    expenseByCategory: byCategory('SAIDA')
  }
}
