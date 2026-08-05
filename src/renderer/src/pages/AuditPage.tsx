import { useEffect, useState } from 'react'
import type { AuditEntry } from '@shared/types'

export default function AuditPage(): JSX.Element {
  const [entries, setEntries] = useState<AuditEntry[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    window.api.audit
      .list(300)
      .then(setEntries)
      .catch((err: Error) => setError(err.message))
  }, [])

  return (
    <>
      <div className="topbar">
        <strong>Registo de Actividades</strong>
      </div>
      <div className="content grid">
        {error && <div className="alert">{error}</div>}
        <div className="card">
          <table>
            <thead>
              <tr>
                <th>Data</th>
                <th>Utilizador</th>
                <th>Acção</th>
                <th>Entidade</th>
                <th>Detalhes</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.createdAt}</td>
                  <td>{entry.username ?? '—'}</td>
                  <td>{entry.action}</td>
                  <td>
                    {entry.entity}
                    {entry.entityId ? ` #${entry.entityId}` : ''}
                  </td>
                  <td>{entry.details ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}
