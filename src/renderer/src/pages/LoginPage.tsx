import { useState } from 'react'
import type { FormEvent } from 'react'
import { useSession } from '../lib/session'

export default function LoginPage(): JSX.Element {
  const { login } = useSession()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent): Promise<void> {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await login(username, password)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login">
      <form className="card" onSubmit={(e) => void submit(e)}>
        <h1 className="page-title">ADPen Gestão</h1>
        <p className="page-subtitle">Assembleia de Deus Pentecostal</p>
        {error && <div className="alert">{error}</div>}
        <label>
          Utilizador
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoFocus />
        </label>
        <label>
          Palavra-passe
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <button className="btn primary" type="submit" disabled={busy}>
          {busy ? 'A entrar…' : 'Entrar'}
        </button>
        <p className="muted">Primeiro acesso: admin / admin123 — altere a palavra-passe.</p>
      </form>
    </div>
  )
}
