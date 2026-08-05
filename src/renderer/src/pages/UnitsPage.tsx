import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  UNIT_PARENT_TYPES,
  UNIT_TYPES,
  UNIT_TYPE_LABELS,
  type Unit,
  type UnitInput,
  type UnitNode,
  type UnitType
} from '@shared/types'
import Modal from '../components/Modal'
import { useSession } from '../lib/session'

const EMPTY: UnitInput = {
  parentId: null,
  type: 'IGREJA_SEDE',
  name: '',
  city: null,
  province: null,
  country: null,
  foundedAt: null
}

function TreeView({
  nodes,
  onEdit,
  onDelete,
  canWrite
}: {
  nodes: UnitNode[]
  onEdit: (unit: UnitNode) => void
  onDelete: (unit: UnitNode) => void
  canWrite: boolean
}): JSX.Element {
  return (
    <ul className="tree">
      {nodes.map((node) => (
        <li key={node.id}>
          <div className="tree-item">
            <strong>{node.name}</strong>
            <span className="type">{UNIT_TYPE_LABELS[node.type]}</span>
            <span className="badge">{node.memberCount} membros</span>
            {canWrite && (
              <>
                <button className="btn" onClick={() => onEdit(node)}>
                  Editar
                </button>
                <button className="btn danger" onClick={() => onDelete(node)}>
                  Remover
                </button>
              </>
            )}
          </div>
          {node.children.length > 0 && (
            <TreeView
              nodes={node.children}
              onEdit={onEdit}
              onDelete={onDelete}
              canWrite={canWrite}
            />
          )}
        </li>
      ))}
    </ul>
  )
}

export default function UnitsPage(): JSX.Element {
  const { can } = useSession()
  const canWrite = can('units.write')
  const [tree, setTree] = useState<UnitNode[]>([])
  const [units, setUnits] = useState<Unit[]>([])
  const [editing, setEditing] = useState<{ id: number | null; input: UnitInput } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    setTree(await window.api.units.tree())
    setUnits(await window.api.units.list())
  }, [])

  useEffect(() => {
    void reload().catch((err: Error) => setError(err.message))
  }, [reload])

  async function save(event: FormEvent): Promise<void> {
    event.preventDefault()
    if (!editing) return
    try {
      if (editing.id === null) await window.api.units.create(editing.input)
      else await window.api.units.update(editing.id, editing.input)
      setEditing(null)
      setError(null)
      await reload()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  async function remove(unit: UnitNode): Promise<void> {
    try {
      await window.api.units.remove(unit.id)
      setError(null)
      await reload()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  const allowedParents = editing
    ? units.filter(
        (u) => UNIT_PARENT_TYPES[editing.input.type].includes(u.type) && u.id !== editing.id
      )
    : []

  return (
    <>
      <div className="topbar">
        <strong>Estrutura Organizacional</strong>
        <div className="spacer" />
        {canWrite && (
          <button className="btn primary" onClick={() => setEditing({ id: null, input: EMPTY })}>
            + Nova unidade
          </button>
        )}
      </div>
      <div className="content grid">
        {error && <div className="alert">{error}</div>}
        <div className="card">
          <TreeView
            nodes={tree}
            canWrite={canWrite}
            onEdit={(unit) =>
              setEditing({
                id: unit.id,
                input: {
                  parentId: unit.parentId,
                  type: unit.type,
                  name: unit.name,
                  city: unit.city,
                  province: unit.province,
                  country: unit.country,
                  foundedAt: unit.foundedAt
                }
              })
            }
            onDelete={(unit) => void remove(unit)}
          />
        </div>
      </div>

      {editing && (
        <Modal
          title={editing.id === null ? 'Nova unidade' : 'Editar unidade'}
          onClose={() => setEditing(null)}
        >
          <form className="grid" onSubmit={(e) => void save(e)}>
            <div className="grid cols-2">
              <label>
                Tipo
                <select
                  value={editing.input.type}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      input: { ...editing.input, type: e.target.value as UnitType, parentId: null }
                    })
                  }
                >
                  {UNIT_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {UNIT_TYPE_LABELS[type]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Unidade superior
                <select
                  value={editing.input.parentId ?? ''}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      input: {
                        ...editing.input,
                        parentId: e.target.value ? Number(e.target.value) : null
                      }
                    })
                  }
                  disabled={UNIT_PARENT_TYPES[editing.input.type].length === 0}
                >
                  <option value="">— nenhuma —</option>
                  {allowedParents.map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {unit.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Nome
                <input
                  value={editing.input.name}
                  onChange={(e) =>
                    setEditing({ ...editing, input: { ...editing.input, name: e.target.value } })
                  }
                />
              </label>
              <label>
                Cidade
                <input
                  value={editing.input.city ?? ''}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      input: { ...editing.input, city: e.target.value || null }
                    })
                  }
                />
              </label>
              <label>
                Província
                <input
                  value={editing.input.province ?? ''}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      input: { ...editing.input, province: e.target.value || null }
                    })
                  }
                />
              </label>
              <label>
                País
                <input
                  value={editing.input.country ?? ''}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      input: { ...editing.input, country: e.target.value || null }
                    })
                  }
                />
              </label>
              <label>
                Data de fundação
                <input
                  type="date"
                  value={editing.input.foundedAt ?? ''}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      input: { ...editing.input, foundedAt: e.target.value || null }
                    })
                  }
                />
              </label>
            </div>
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
