import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  MEMBER_STATUS_LABELS,
  MINISTRY_ROLES,
  MINISTRY_ROLE_LABELS,
  type Member,
  type MemberInput,
  type MemberStatus,
  type MinistryRole,
  type Unit
} from '@shared/types'
import Modal from '../components/Modal'
import { useSession } from '../lib/session'

const PAGE_SIZE = 25

function emptyMember(unitId: number): MemberInput {
  return {
    unitId,
    fullName: '',
    sex: 'M',
    maritalStatus: null,
    birthDate: null,
    documentType: 'BI',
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

function toInput(member: Member): MemberInput {
  const { id, createdAt, updatedAt, ...input } = member
  void id
  void createdAt
  void updatedAt
  return input
}

export default function MembersPage(): JSX.Element {
  const { can } = useSession()
  const canWrite = can('members.write')
  const [units, setUnits] = useState<Unit[]>([])
  const [items, setItems] = useState<(Member & { unitName: string })[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const [unitFilter, setUnitFilter] = useState<number | null>(null)
  const [statusFilter, setStatusFilter] = useState<MemberStatus | null>(null)
  const [editing, setEditing] = useState<{ id: number | null; input: MemberInput } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    window.api.units
      .list()
      .then(setUnits)
      .catch((err: Error) => setError(err.message))
  }, [])

  const reload = useCallback(async () => {
    const result = await window.api.members.list({
      search,
      unitId: unitFilter,
      status: statusFilter,
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE
    })
    setItems(result.items)
    setTotal(result.total)
  }, [search, unitFilter, statusFilter, page])

  useEffect(() => {
    void reload().catch((err: Error) => setError(err.message))
  }, [reload])

  async function save(event: FormEvent): Promise<void> {
    event.preventDefault()
    if (!editing) return
    try {
      if (editing.id === null) await window.api.members.create(editing.input)
      else await window.api.members.update(editing.id, editing.input)
      setEditing(null)
      setError(null)
      await reload()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  async function remove(id: number): Promise<void> {
    try {
      await window.api.members.remove(id)
      await reload()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  function set<K extends keyof MemberInput>(key: K, value: MemberInput[K]): void {
    if (!editing) return
    setEditing({ ...editing, input: { ...editing.input, [key]: value } })
  }

  const text = (
    label: string,
    key: keyof MemberInput,
    type: 'text' | 'date' = 'text'
  ): JSX.Element => (
    <label>
      {label}
      <input
        type={type}
        value={(editing?.input[key] as string | null) ?? ''}
        onChange={(e) => set(key, (e.target.value || null) as MemberInput[typeof key])}
      />
    </label>
  )

  const lastPage = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1)

  return (
    <>
      <div className="topbar">
        <strong>Membros</strong>
        <input
          placeholder="Pesquisar por nome, documento ou telefone…"
          value={search}
          onChange={(e) => {
            setPage(0)
            setSearch(e.target.value)
          }}
        />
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
        <select
          value={statusFilter ?? ''}
          onChange={(e) => {
            setPage(0)
            setStatusFilter((e.target.value || null) as MemberStatus | null)
          }}
        >
          <option value="">Todos os estados</option>
          {Object.entries(MEMBER_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        {canWrite && (
          <button
            className="btn primary"
            disabled={units.length === 0}
            onClick={() => setEditing({ id: null, input: emptyMember(units[0].id) })}
          >
            + Novo membro
          </button>
        )}
      </div>

      <div className="content grid">
        {error && <div className="alert">{error}</div>}
        <div className="card">
          <table>
            <thead>
              <tr>
                <th>Nome</th>
                <th>Unidade</th>
                <th>Cargo</th>
                <th>Contacto</th>
                <th>Estado</th>
                {canWrite && <th />}
              </tr>
            </thead>
            <tbody>
              {items.map((member) => (
                <tr key={member.id}>
                  <td>{member.fullName}</td>
                  <td>{member.unitName}</td>
                  <td>{MINISTRY_ROLE_LABELS[member.ministryRole]}</td>
                  <td>{member.phone ?? '—'}</td>
                  <td>
                    <span className={`badge ${member.status}`}>
                      {MEMBER_STATUS_LABELS[member.status]}
                    </span>
                  </td>
                  {canWrite && (
                    <td>
                      <div className="row">
                        <button
                          className="btn"
                          onClick={() => setEditing({ id: member.id, input: toInput(member) })}
                        >
                          Editar
                        </button>
                        <button className="btn danger" onClick={() => void remove(member.id)}>
                          Remover
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={6} className="muted">
                    Sem membros para os filtros seleccionados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          <div className="row" style={{ marginTop: 12 }}>
            <span className="muted">{total.toLocaleString('pt-PT')} membros</span>
            <div className="spacer" />
            <button className="btn" disabled={page === 0} onClick={() => setPage(page - 1)}>
              Anterior
            </button>
            <span className="muted">
              {page + 1} / {lastPage + 1}
            </span>
            <button
              className="btn"
              disabled={page >= lastPage}
              onClick={() => setPage(page + 1)}
            >
              Seguinte
            </button>
          </div>
        </div>
      </div>

      {editing && (
        <Modal
          title={editing.id === null ? 'Novo membro' : 'Editar membro'}
          onClose={() => setEditing(null)}
        >
          <form className="grid" onSubmit={(e) => void save(e)}>
            <h3>Dados pessoais</h3>
            <div className="grid cols-2">
              {text('Nome completo', 'fullName')}
              <label>
                Sexo
                <select
                  value={editing.input.sex}
                  onChange={(e) => set('sex', e.target.value as 'M' | 'F')}
                >
                  <option value="M">Masculino</option>
                  <option value="F">Feminino</option>
                </select>
              </label>
              {text('Estado civil', 'maritalStatus')}
              {text('Data de nascimento', 'birthDate', 'date')}
              <label>
                Tipo de documento
                <select
                  value={editing.input.documentType ?? ''}
                  onChange={(e) =>
                    set('documentType', (e.target.value || null) as MemberInput['documentType'])
                  }
                >
                  <option value="">—</option>
                  <option value="BI">BI</option>
                  <option value="PASSAPORTE">Passaporte</option>
                </select>
              </label>
              {text('Número do documento', 'documentNumber')}
              {text('NUIT', 'nuit')}
              {text('Telefone', 'phone')}
              {text('Email', 'email')}
              {text('Endereço', 'address')}
              {text('Profissão', 'profession')}
              {text('Escolaridade', 'education')}
            </div>

            <h3>Dados espirituais</h3>
            <div className="grid cols-2">
              {text('Data da conversão', 'conversionDate', 'date')}
              {text('Baptismo nas águas', 'waterBaptismDate', 'date')}
              {text('Baptismo no Espírito Santo', 'spiritBaptismDate', 'date')}
              {text('Dons espirituais', 'spiritualGifts')}
              {text('Igreja de origem', 'originChurch')}
              <label>
                Cargo / ministério
                <select
                  value={editing.input.ministryRole}
                  onChange={(e) => set('ministryRole', e.target.value as MinistryRole)}
                >
                  {MINISTRY_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {MINISTRY_ROLE_LABELS[role]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Unidade
                <select
                  value={editing.input.unitId}
                  onChange={(e) => set('unitId', Number(e.target.value))}
                >
                  {units.map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Estado
                <select
                  value={editing.input.status}
                  onChange={(e) => set('status', e.target.value as MemberStatus)}
                >
                  {Object.entries(MEMBER_STATUS_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label>
              Observações
              <textarea
                rows={3}
                value={editing.input.notes ?? ''}
                onChange={(e) => set('notes', e.target.value || null)}
              />
            </label>

            <div className="row">
              <button className="btn primary" type="submit">
                Guardar
              </button>
              <button className="btn" type="button" onClick={() => setEditing(null)}>
                Cancelar
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
