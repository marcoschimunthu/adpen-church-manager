import { useEffect, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts'
import { UNIT_TYPE_LABELS, type DashboardStats } from '@shared/types'

function Stat({ label, value }: { label: string; value: number }): JSX.Element {
  return (
    <div className="card">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value.toLocaleString('pt-PT')}</div>
    </div>
  )
}

export default function DashboardPage(): JSX.Element {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    window.api.dashboard
      .stats()
      .then(setStats)
      .catch((err: Error) => setError(err.message))
  }, [])

  if (error) return <div className="content alert">{error}</div>
  if (!stats) return <div className="content muted">A carregar…</div>

  const byType = stats.membersByUnitType.map((r) => ({
    name: UNIT_TYPE_LABELS[r.type],
    membros: r.count
  }))

  return (
    <>
      <div className="topbar">
        <strong>Dashboard Executivo</strong>
      </div>
      <div className="content grid">
        <div className="grid cols-4">
          <Stat label="Total de membros" value={stats.totalMembers} />
          <Stat label="Membros activos" value={stats.activeMembers} />
          <Stat label="Novos este mês" value={stats.newMembersThisMonth} />
          <Stat label="Baptismos este ano" value={stats.baptismsThisYear} />
        </div>

        <div className="grid cols-2">
          <div className="card">
            <div className="stat-label">Crescimento (12 meses)</div>
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={stats.growthByMonth}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                <XAxis dataKey="month" fontSize={11} />
                <YAxis allowDecimals={false} fontSize={11} />
                <Tooltip />
                <Line type="monotone" dataKey="members" name="Membros" stroke="#3b82f6" />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="card">
            <div className="stat-label">Membros por tipo de unidade</div>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={byType}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                <XAxis dataKey="name" fontSize={11} />
                <YAxis allowDecimals={false} fontSize={11} />
                <Tooltip />
                <Bar dataKey="membros" fill="#1d4ed8" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="stat-label">Aniversariantes do mês</div>
          {stats.birthdaysThisMonth.length === 0 ? (
            <p className="muted">Sem aniversariantes registados este mês.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Data</th>
                  <th>Unidade</th>
                </tr>
              </thead>
              <tbody>
                {stats.birthdaysThisMonth.map((b) => (
                  <tr key={b.id}>
                    <td>{b.fullName}</td>
                    <td>{b.birthDate}</td>
                    <td>{b.unitName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  )
}
