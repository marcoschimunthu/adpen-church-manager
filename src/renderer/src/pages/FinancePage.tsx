import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts'
import {
  ACCOUNT_TYPE_LABELS,
  CATEGORIES_BY_KIND,
  CATEGORY_LABELS,
  TRANSACTION_STATUS_LABELS,
  type AccountBalance,
  type AccountType,
  type DepartmentDetail,
  type FinanceSummary,
  type TransactionCategory,
  type TransactionKind,
  type TransactionListResult,
  type TransactionStatus,
  type Unit
} from '@shared/types'
import Modal from '../components/Modal'
import { useSession } from '../lib/session'
import { formatCents, parseAmountToCents } from '../lib/money'

const PAGE_SIZE = 25

interface AccountForm {
  unitId: number
  name: string
  type: AccountType
  bankName: string
  accountNumber: string
  openingBalance: string
}

interface TransactionForm {
  accountId: number
  date: string
  kind: TransactionKind
  category: TransactionCategory
  amount: string
  description: string
  departmentId: number | null
  reference: string
}

export default function FinancePage(): JSX.Element {
  const { can } = useSession()
  const canWrite = can('finance.write')
  const canApprove = can('finance.approve')

  const [units, setUnits] = useState<Unit[]>([])
  const [departments, setDepartments] = useState<DepartmentDetail[]>([])
  const [accounts, setAccounts] = useState<AccountBalance[]>([])
  const [summary, setSummary] = useState<FinanceSummary | null>(null)
  const [result, setResult] = useState<TransactionListResult | null>(null)
  const [page, setPage] = useState(0)
  const [unitFilter, setUnitFilter] = useState<number | null>(null)
  const [statusFilter, setStatusFilter] = useState<TransactionStatus | null>(null)
  const [kindFilter, setKindFilter] = useState<TransactionKind | null>(null)
  const [accountForm, setAccountForm] = useState<AccountForm | null>(null)
  const [transactionForm, setTransactionForm] = useState<TransactionForm | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    window.api.units
      .list()
      .then(setUnits)
      .catch((err: Error) => setError(err.message))
  }, [])

  const reload = useCallback(async () => {
    setAccounts(await window.api.finance.accounts())
    setSummary(await window.api.finance.summary(unitFilter))
    setDepartments(await window.api.departments.list(unitFilter))
    setResult(
      await window.api.finance.transactions({
        unitId: unitFilter,
        status: statusFilter,
        kind: kindFilter,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE
      })
    )
  }, [unitFilter, statusFilter, kindFilter, page])

  useEffect(() => {
    void reload().catch((err: Error) => setError(err.message))
  }, [reload])

  async function run(action: () => Promise<unknown>): Promise<boolean> {
    try {
      await action()
      setError(null)
      await reload()
      return true
    } catch (err) {
      setError((err as Error).message)
      return false
    }
  }

  async function saveAccount(event: FormEvent): Promise<void> {
    event.preventDefault()
    if (!accountForm) return
    const opening = parseAmountToCents(accountForm.openingBalance || '0')
    if (opening === null) {
      setError('Saldo inicial inválido')
      return
    }
    const ok = await run(() =>
      window.api.finance.createAccount({
        unitId: accountForm.unitId,
        name: accountForm.name,
        type: accountForm.type,
        bankName: accountForm.bankName || null,
        accountNumber: accountForm.accountNumber || null,
        openingBalanceCents: opening,
        active: true
      })
    )
    if (ok) setAccountForm(null)
  }

  async function saveTransaction(event: FormEvent): Promise<void> {
    event.preventDefault()
    if (!transactionForm) return
    const amount = parseAmountToCents(transactionForm.amount)
    if (amount === null || amount <= 0) {
      setError('Valor inválido')
      return
    }
    const ok = await run(() =>
      window.api.finance.createTransaction({
        accountId: transactionForm.accountId,
        date: transactionForm.date,
        kind: transactionForm.kind,
        category: transactionForm.category,
        amountCents: amount,
        description: transactionForm.description || null,
        memberId: null,
        departmentId: transactionForm.departmentId,
        reference: transactionForm.reference || null
      })
    )
    if (ok) setTransactionForm(null)
  }

  const cashFlow = (summary?.cashFlowByMonth ?? []).map((r) => ({
    month: r.month,
    Entradas: r.entradas / 100,
    Saídas: r.saidas / 100
  }))
  const lastPage = Math.max(0, Math.ceil((result?.total ?? 0) / PAGE_SIZE) - 1)

  return (
    <>
      <div className="topbar">
        <strong>Tesouraria e Finanças</strong>
        <select
          value={unitFilter ?? ''}
          onChange={(e) => {
            setPage(0)
            setUnitFilter(e.target.value ? Number(e.target.value) : null)
          }}
        >
          <option value="">Todas as unidades</option>
          {units.map((unit) => (
            <option key={unit.id} value={unit.id}>
              {unit.name}
            </option>
          ))}
        </select>
        <div className="spacer" />
        {canWrite && (
          <>
            <button
              className="btn"
              disabled={units.length === 0}
              onClick={() =>
                setAccountForm({
                  unitId: unitFilter ?? units[0].id,
                  name: '',
                  type: 'CAIXA',
                  bankName: '',
                  accountNumber: '',
                  openingBalance: '0'
                })
              }
            >
              + Nova conta
            </button>
            <button
              className="btn primary"
              disabled={accounts.length === 0}
              onClick={() =>
                setTransactionForm({
                  accountId: accounts[0].id,
                  date: new Date().toISOString().slice(0, 10),
                  kind: 'ENTRADA',
                  category: 'DIZIMO',
                  amount: '',
                  description: '',
                  departmentId: null,
                  reference: ''
                })
              }
            >
              + Novo movimento
            </button>
          </>
        )}
      </div>

      <div className="content grid">
        {error && <div className="alert">{error}</div>}

        {summary && (
          <div className="grid cols-4">
            <div className="card">
              <div className="stat-label">Saldo aprovado</div>
              <div className="stat-value">{formatCents(summary.balanceCents)}</div>
            </div>
            <div className="card">
              <div className="stat-label">Entradas do mês</div>
              <div className="stat-value">{formatCents(summary.monthIncomeCents)}</div>
            </div>
            <div className="card">
              <div className="stat-label">Saídas do mês</div>
              <div className="stat-value">{formatCents(summary.monthExpenseCents)}</div>
            </div>
            <div className="card">
              <div className="stat-label">Movimentos pendentes</div>
              <div className="stat-value">{summary.pendingCount}</div>
            </div>
          </div>
        )}

        <div className="card">
          <div className="stat-label">Fluxo de caixa (12 meses)</div>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={cashFlow}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
              <XAxis dataKey="month" fontSize={11} />
              <YAxis fontSize={11} />
              <Tooltip />
              <Legend />
              <Bar dataKey="Entradas" fill="#16a34a" />
              <Bar dataKey="Saídas" fill="#dc2626" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <div className="stat-label">Contas</div>
          <table>
            <thead>
              <tr>
                <th>Conta</th>
                <th>Unidade</th>
                <th>Tipo</th>
                <th>Saldo</th>
                <th>Pendente</th>
                {canWrite && <th />}
              </tr>
            </thead>
            <tbody>
              {accounts.map((account) => (
                <tr key={account.id}>
                  <td>
                    {account.name}
                    {account.bankName ? <span className="muted"> · {account.bankName}</span> : null}
                  </td>
                  <td>{account.unitName}</td>
                  <td>{ACCOUNT_TYPE_LABELS[account.type]}</td>
                  <td>{formatCents(account.balanceCents)}</td>
                  <td className="muted">{formatCents(account.pendingCents)}</td>
                  {canWrite && (
                    <td>
                      <button
                        className="btn"
                        onClick={() =>
                          void run(() =>
                            window.api.finance.setAccountActive(account.id, !account.active)
                          )
                        }
                      >
                        {account.active ? 'Desactivar' : 'Activar'}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {accounts.length === 0 && (
                <tr>
                  <td colSpan={6} className="muted">
                    Ainda não existem contas.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="card">
          <div className="row">
            <div className="stat-label">Movimentos</div>
            <div className="spacer" />
            <select
              value={kindFilter ?? ''}
              onChange={(e) => {
                setPage(0)
                setKindFilter((e.target.value || null) as TransactionKind | null)
              }}
            >
              <option value="">Entradas e saídas</option>
              <option value="ENTRADA">Entradas</option>
              <option value="SAIDA">Saídas</option>
            </select>
            <select
              value={statusFilter ?? ''}
              onChange={(e) => {
                setPage(0)
                setStatusFilter((e.target.value || null) as TransactionStatus | null)
              }}
            >
              <option value="">Todos os estados</option>
              {Object.entries(TRANSACTION_STATUS_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <table>
            <thead>
              <tr>
                <th>Data</th>
                <th>Conta</th>
                <th>Categoria</th>
                <th>Departamento</th>
                <th>Valor</th>
                <th>Estado</th>
                {(canApprove || canWrite) && <th />}
              </tr>
            </thead>
            <tbody>
              {result?.items.map((transaction) => (
                <tr key={transaction.id}>
                  <td>{transaction.date}</td>
                  <td>{transaction.accountName}</td>
                  <td>
                    {CATEGORY_LABELS[transaction.category]}
                    {transaction.description ? (
                      <div className="muted">{transaction.description}</div>
                    ) : null}
                  </td>
                  <td>{transaction.departmentName ?? '—'}</td>
                  <td style={{ color: transaction.kind === 'ENTRADA' ? '#16a34a' : '#dc2626' }}>
                    {transaction.kind === 'ENTRADA' ? '+' : '−'}
                    {formatCents(transaction.amountCents)}
                  </td>
                  <td>
                    <span className="badge">{TRANSACTION_STATUS_LABELS[transaction.status]}</span>
                  </td>
                  {(canApprove || canWrite) && (
                    <td>
                      <div className="row">
                        {canApprove && transaction.status === 'PENDENTE' && (
                          <>
                            <button
                              className="btn"
                              onClick={() =>
                                void run(() =>
                                  window.api.finance.decide(transaction.id, 'APROVADO')
                                )
                              }
                            >
                              Aprovar
                            </button>
                            <button
                              className="btn danger"
                              onClick={() =>
                                void run(() =>
                                  window.api.finance.decide(transaction.id, 'REJEITADO')
                                )
                              }
                            >
                              Rejeitar
                            </button>
                          </>
                        )}
                        {canWrite && transaction.status !== 'APROVADO' && (
                          <button
                            className="btn danger"
                            onClick={() =>
                              void run(() =>
                                window.api.finance.removeTransaction(transaction.id)
                              )
                            }
                          >
                            Remover
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {result?.items.length === 0 && (
                <tr>
                  <td colSpan={7} className="muted">
                    Sem movimentos para os filtros seleccionados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          <div className="row" style={{ marginTop: 12 }}>
            <span className="muted">
              {result?.total ?? 0} movimentos · entradas {formatCents(result?.incomeCents ?? 0)} ·
              saídas {formatCents(result?.expenseCents ?? 0)}
            </span>
            <div className="spacer" />
            <button className="btn" disabled={page === 0} onClick={() => setPage(page - 1)}>
              Anterior
            </button>
            <span className="muted">
              {page + 1} / {lastPage + 1}
            </span>
            <button className="btn" disabled={page >= lastPage} onClick={() => setPage(page + 1)}>
              Seguinte
            </button>
          </div>
        </div>
      </div>

      {accountForm && (
        <Modal title="Nova conta" onClose={() => setAccountForm(null)}>
          <form className="grid" onSubmit={(e) => void saveAccount(e)}>
            <div className="grid cols-2">
              <label>
                Unidade
                <select
                  value={accountForm.unitId}
                  onChange={(e) =>
                    setAccountForm({ ...accountForm, unitId: Number(e.target.value) })
                  }
                >
                  {units.map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Tipo
                <select
                  value={accountForm.type}
                  onChange={(e) =>
                    setAccountForm({ ...accountForm, type: e.target.value as AccountType })
                  }
                >
                  {Object.entries(ACCOUNT_TYPE_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Nome
                <input
                  value={accountForm.name}
                  onChange={(e) => setAccountForm({ ...accountForm, name: e.target.value })}
                />
              </label>
              <label>
                Banco
                <input
                  value={accountForm.bankName}
                  onChange={(e) => setAccountForm({ ...accountForm, bankName: e.target.value })}
                />
              </label>
              <label>
                Número da conta
                <input
                  value={accountForm.accountNumber}
                  onChange={(e) =>
                    setAccountForm({ ...accountForm, accountNumber: e.target.value })
                  }
                />
              </label>
              <label>
                Saldo inicial (MZN)
                <input
                  value={accountForm.openingBalance}
                  onChange={(e) =>
                    setAccountForm({ ...accountForm, openingBalance: e.target.value })
                  }
                />
              </label>
            </div>
            <div className="row">
              <button className="btn primary" type="submit">
                Criar
              </button>
              <button className="btn" type="button" onClick={() => setAccountForm(null)}>
                Cancelar
              </button>
            </div>
          </form>
        </Modal>
      )}

      {transactionForm && (
        <Modal title="Novo movimento" onClose={() => setTransactionForm(null)}>
          <form className="grid" onSubmit={(e) => void saveTransaction(e)}>
            <div className="grid cols-2">
              <label>
                Conta
                <select
                  value={transactionForm.accountId}
                  onChange={(e) =>
                    setTransactionForm({ ...transactionForm, accountId: Number(e.target.value) })
                  }
                >
                  {accounts.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.name} — {account.unitName}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Data
                <input
                  type="date"
                  value={transactionForm.date}
                  onChange={(e) =>
                    setTransactionForm({ ...transactionForm, date: e.target.value })
                  }
                />
              </label>
              <label>
                Tipo
                <select
                  value={transactionForm.kind}
                  onChange={(e) => {
                    const kind = e.target.value as TransactionKind
                    setTransactionForm({
                      ...transactionForm,
                      kind,
                      category: CATEGORIES_BY_KIND[kind][0]
                    })
                  }}
                >
                  <option value="ENTRADA">Entrada</option>
                  <option value="SAIDA">Saída</option>
                </select>
              </label>
              <label>
                Categoria
                <select
                  value={transactionForm.category}
                  onChange={(e) =>
                    setTransactionForm({
                      ...transactionForm,
                      category: e.target.value as TransactionCategory
                    })
                  }
                >
                  {CATEGORIES_BY_KIND[transactionForm.kind].map((category) => (
                    <option key={category} value={category}>
                      {CATEGORY_LABELS[category]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Valor (MZN)
                <input
                  value={transactionForm.amount}
                  placeholder="0,00"
                  onChange={(e) =>
                    setTransactionForm({ ...transactionForm, amount: e.target.value })
                  }
                />
              </label>
              <label>
                Departamento
                <select
                  value={transactionForm.departmentId ?? ''}
                  onChange={(e) =>
                    setTransactionForm({
                      ...transactionForm,
                      departmentId: e.target.value ? Number(e.target.value) : null
                    })
                  }
                >
                  <option value="">— nenhum —</option>
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name} — {department.unitName}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Referência
                <input
                  value={transactionForm.reference}
                  onChange={(e) =>
                    setTransactionForm({ ...transactionForm, reference: e.target.value })
                  }
                />
              </label>
              <label>
                Descrição
                <input
                  value={transactionForm.description}
                  onChange={(e) =>
                    setTransactionForm({ ...transactionForm, description: e.target.value })
                  }
                />
              </label>
            </div>
            <p className="muted">
              O movimento fica pendente até ser aprovado por um utilizador com permissão de
              aprovação.
            </p>
            <div className="row">
              <button className="btn primary" type="submit">
                Registar
              </button>
              <button className="btn" type="button" onClick={() => setTransactionForm(null)}>
                Cancelar
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
