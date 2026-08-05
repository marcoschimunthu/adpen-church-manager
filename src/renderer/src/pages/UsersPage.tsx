import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ROLE_LABELS, ROLE_PERMISSIONS, type RoleName, type Unit } from '@shared/types'
import Modal from '../components/Modal'
import { useSession } from '../lib/session'

interface UserRow {
  id: number
  username: string
  fullName: string
  role: RoleName
  unitId: number | null
  active: boolean
  lastLoginAt: string | null
}

interface NewUser {
  username: string
  fullName: string
  password: string
  role: RoleName
  unitId: number | null
}

const EMPTY: NewUser = { username: '', fullName: '', password: '', role: 'LEITOR', unitId: null }

export default function UsersPage(): JSX.Element {
  const { can, user: current } = useSession()
  const canWrite = can('users.write')
  const [users, setUsers] = useState<UserRow[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [creating, setCreating] = useState<NewUser | null>(null)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    setUsers(await window.api.users.list())
    setUnits(await window.api.units.list())
  }, [])

  useEffect(() => {
    void reload().catch((err: Error) => setError(err.message))
  }, [reload])

  async function save(event: FormEvent): Promise<void> {
    event.preventDefault()
    if (!creating) return
    try {
      await window.api.users.create(creating)
      setCreating(null)
      setError(null)
      await reload()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  async function toggleActive(row: UserRow): Promise<void> {
    try {
      await window.api.users.setActive(row.id, !row.active)
      setError(null)
      await reload()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <>
      <div className="topbar">
        <strong>Utilizadores e Permissões</strong>
        <div className="spacer" />
        {canWrite && (
          <button className="btn primary" onClick={() => setCreating(EMPTY)}>
            + Novo utilizador
          </button>
        )}
      </div>
      <div className="content grid">
        {error && <div className="alert">{error}</div>}
        <div className="card">
          <table>
            <thead>
              <tr>
                <th>Utilizador</th>
                <th>Nome</th>
                <th>Perfil</th>
                <th>Unidade</th>
                <th>Último acesso</th>
                <th>Estado</th>
                {canWrite && <th />}
              </tr>
            </thead>
            <tbody>
              {users.map((row) => (
                <tr key={row.id}>
                  <td>{row.username}</td>
                  <td>{row.fullName}</td>
                  <td>{ROLE_LABELS[row.role]}</td>
                  <td>{units.find((u) => u.id === row.unitId)?.name ?? '—'}</td>
                  <td>{row.lastLoginAt ?? '—'}</td>
                  <td>
                    <span className="badge">{row.active ? 'Activo' : 'Desactivado'}</span>
                  </td>
                  {canWrite && (
                    <td>
                      <button
                        className="btn"
                        disabled={row.id === current?.id}
                        onClick={() => void toggleActive(row)}
                      >
                        {row.active ? 'Desactivar' : 'Activar'}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <div className="stat-label">Permissões por perfil</div>
          <table>
            <tbody>
              {(Object.keys(ROLE_PERMISSIONS) as RoleName[]).map((role) => (
                <tr key={role}>
                  <td>
                    <strong>{ROLE_LABELS[role]}</strong>
                  </td>
                  <td>
                    {ROLE_PERMISSIONS[role].map((permission) => (
                      <span key={permission} className="badge" style={{ marginRight: 6 }}>
                        {permission}
                      </span>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {creating && (
        <Modal title="Novo utilizador" onClose={() => setCreating(null)}>
          <form className="grid" onSubmit={(e) => void save(e)}>
            <div className="grid cols-2">
              <label>
                Utilizador
                <input
                  value={creating.username}
                  onChange={(e) => setCreating({ ...creating, username: e.target.value })}
                />
              </label>
              <label>
                Nome completo
                <input
                  value={creating.fullName}
                  onChange={(e) => setCreating({ ...creating, fullName: e.target.value })}
                />
              </label>
              <label>
                Palavra-passe inicial
                <input
                  type="password"
                  value={creating.password}
                  onChange={(e) => setCreating({ ...creating, password: e.target.value })}
                />
              </label>
              <label>
                Perfil
                <select
                  value={creating.role}
                  onChange={(e) => setCreating({ ...creating, role: e.target.value as RoleName })}
                >
                  {(Object.keys(ROLE_PERMISSIONS) as RoleName[]).map((role) => (
                    <option key={role} value={role}>
                      {ROLE_LABELS[role]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Unidade
                <select
                  value={creating.unitId ?? ''}
                  onChange={(e) =>
                    setCreating({
                      ...creating,
                      unitId: e.target.value ? Number(e.target.value) : null
                    })
                  }
                >
                  <option value="">— todas —</option>
                  {units.map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.name}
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
    </>
  )
}
