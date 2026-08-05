import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  DEPARTMENT_ROLES,
  DEPARTMENT_ROLE_LABELS,
  DEPARTMENT_TYPES,
  DEPARTMENT_TYPE_LABELS,
  type DepartmentDetail,
  type DepartmentRole,
  type DepartmentType,
  type Member,
  type Unit
} from '@shared/types'
import Modal from '../components/Modal'
import { useSession } from '../lib/session'

export default function DepartmentsPage(): JSX.Element {
  const { can } = useSession()
  const canWrite = can('departments.write')
  const [departments, setDepartments] = useState<DepartmentDetail[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [unitFilter, setUnitFilter] = useState<number | null>(null)
  const [creating, setCreating] = useState<{ unitId: number; type: DepartmentType } | null>(null)
  const [managing, setManaging] = useState<DepartmentDetail | null>(null)
  const [candidates, setCandidates] = useState<Member[]>([])
  const [assignment, setAssignment] = useState<{ memberId: number | null; role: DepartmentRole }>({
    memberId: null,
    role: 'MEMBRO'
  })
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    const list = await window.api.departments.list(unitFilter)
    setDepartments(list)
    setManaging((current) => (current ? (list.find((d) => d.id === current.id) ?? null) : null))
  }, [unitFilter])

  useEffect(() => {
    window.api.units
      .list()
      .then(setUnits)
      .catch((err: Error) => setError(err.message))
  }, [])

  useEffect(() => {
    void reload().catch((err: Error) => setError(err.message))
  }, [reload])

  useEffect(() => {
    if (!managing) return
    window.api.members
      .list({ unitId: managing.unitId, limit: 500 })
      .then((result) => setCandidates(result.items))
      .catch((err: Error) => setError(err.message))
  }, [managing])

  async function run(action: () => Promise<unknown>): Promise<void> {
    try {
      await action()
      setError(null)
      await reload()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  async function createDepartment(event: FormEvent): Promise<void> {
    event.preventDefault()
    if (!creating) return
    await run(() =>
      window.api.departments.create({
        unitId: creating.unitId,
        type: creating.type,
        name: DEPARTMENT_TYPE_LABELS[creating.type]
      })
    )
    setCreating(null)
  }

  return (
    <>
      <div className="topbar">
        <strong>Departamentos</strong>
        <select
          value={unitFilter ?? ''}
          onChange={(e) => setUnitFilter(e.target.value ? Number(e.target.value) : null)}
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
          <button
            className="btn primary"
            disabled={units.length === 0}
            onClick={() => setCreating({ unitId: unitFilter ?? units[0].id, type: 'LOUVOR' })}
          >
            + Novo departamento
          </button>
        )}
      </div>

      <div className="content grid">
        {error && <div className="alert">{error}</div>}
        <div className="grid cols-2">
          {departments.map((department) => (
            <div className="card" key={department.id}>
              <div className="row">
                <strong>{department.name}</strong>
                <span className="badge">{department.unitName}</span>
                <div className="spacer" />
                <button className="btn" onClick={() => setManaging(department)}>
                  Gerir
                </button>
                {canWrite && (
                  <button
                    className="btn danger"
                    onClick={() => void run(() => window.api.departments.remove(department.id))}
                  >
                    Remover
                  </button>
                )}
              </div>
              {department.members.length === 0 ? (
                <p className="muted">Sem membros atribuídos.</p>
              ) : (
                <table>
                  <tbody>
                    {department.members.map((member) => (
                      <tr key={member.memberId}>
                        <td>{member.fullName}</td>
                        <td className="muted">{DEPARTMENT_ROLE_LABELS[member.role]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          ))}
          {departments.length === 0 && <p className="muted">Ainda não existem departamentos.</p>}
        </div>
      </div>

      {creating && (
        <Modal title="Novo departamento" onClose={() => setCreating(null)}>
          <form className="grid" onSubmit={(e) => void createDepartment(e)}>
            <div className="grid cols-2">
              <label>
                Unidade
                <select
                  value={creating.unitId}
                  onChange={(e) => setCreating({ ...creating, unitId: Number(e.target.value) })}
                >
                  {units.map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Departamento
                <select
                  value={creating.type}
                  onChange={(e) =>
                    setCreating({ ...creating, type: e.target.value as DepartmentType })
                  }
                >
                  {DEPARTMENT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {DEPARTMENT_TYPE_LABELS[type]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="row">
              <button className="btn primary" type="submit">
                Criar
              </button>
              <button className="btn" type="button" onClick={() => setCreating(null)}>
                Cancelar
              </button>
            </div>
          </form>
        </Modal>
      )}

      {managing && (
        <Modal title={`${managing.name} — ${managing.unitName}`} onClose={() => setManaging(null)}>
          <div className="grid">
            <table>
              <thead>
                <tr>
                  <th>Membro</th>
                  <th>Cargo</th>
                  {canWrite && <th />}
                </tr>
              </thead>
              <tbody>
                {managing.members.map((member) => (
                  <tr key={member.memberId}>
                    <td>{member.fullName}</td>
                    <td>{DEPARTMENT_ROLE_LABELS[member.role]}</td>
                    {canWrite && (
                      <td>
                        <button
                          className="btn danger"
                          onClick={() =>
                            void run(() =>
                              window.api.departments.unassign(managing.id, member.memberId)
                            )
                          }
                        >
                          Retirar
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
                {managing.members.length === 0 && (
                  <tr>
                    <td colSpan={3} className="muted">
                      Sem membros atribuídos.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            {canWrite && (
              <div className="row">
                <label style={{ flex: 2 }}>
                  Membro da unidade
                  <select
                    value={assignment.memberId ?? ''}
                    onChange={(e) =>
                      setAssignment({
                        ...assignment,
                        memberId: e.target.value ? Number(e.target.value) : null
                      })
                    }
                  >
                    <option value="">— seleccionar —</option>
                    {candidates.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.fullName}
                      </option>
                    ))}
                  </select>
                </label>
                <label style={{ flex: 1 }}>
                  Cargo
                  <select
                    value={assignment.role}
                    onChange={(e) =>
                      setAssignment({ ...assignment, role: e.target.value as DepartmentRole })
                    }
                  >
                    {DEPARTMENT_ROLES.map((role) => (
                      <option key={role} value={role}>
                        {DEPARTMENT_ROLE_LABELS[role]}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className="btn primary"
                  disabled={assignment.memberId === null}
                  onClick={() =>
                    void run(() =>
                      window.api.departments.assign(
                        managing.id,
                        assignment.memberId as number,
                        assignment.role
                      )
                    )
                  }
                >
                  Atribuir
                </button>
              </div>
            )}
            {error && <div className="alert">{error}</div>}
          </div>
        </Modal>
      )}
    </>
  )
}
