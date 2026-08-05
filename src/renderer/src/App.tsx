import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import AuditPage from './pages/AuditPage'
import DashboardPage from './pages/DashboardPage'
import DepartmentsPage from './pages/DepartmentsPage'
import FinancePage from './pages/FinancePage'
import LoginPage from './pages/LoginPage'
import MembersPage from './pages/MembersPage'
import UnitsPage from './pages/UnitsPage'
import UsersPage from './pages/UsersPage'
import { useSession } from './lib/session'

export default function App(): JSX.Element {
  const { user, loading } = useSession()

  if (loading) return <div className="content muted">A carregar…</div>
  if (!user) return <LoginPage />

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/unidades" element={<UnitsPage />} />
        <Route path="/membros" element={<MembersPage />} />
        <Route path="/departamentos" element={<DepartmentsPage />} />
        <Route path="/tesouraria" element={<FinancePage />} />
        <Route path="/utilizadores" element={<UsersPage />} />
        <Route path="/auditoria" element={<AuditPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
