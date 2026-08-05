import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import type { Permission } from '@shared/types'
import { ROLE_LABELS } from '@shared/types'
import { useSession } from '../lib/session'
import { useTheme } from '../lib/theme'

interface NavItem {
  to: string
  label: string
  icon: string
  permission: Permission
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: '▤', permission: 'members.read' },
  { to: '/unidades', label: 'Estrutura Organizacional', icon: '⛪', permission: 'units.read' },
  { to: '/membros', label: 'Membros', icon: '👥', permission: 'members.read' },
  { to: '/departamentos', label: 'Departamentos', icon: '🎵', permission: 'departments.read' },
  { to: '/tesouraria', label: 'Tesouraria e Finanças', icon: '💰', permission: 'finance.read' },
  { to: '/utilizadores', label: 'Utilizadores', icon: '🔑', permission: 'users.read' },
  { to: '/auditoria', label: 'Auditoria', icon: '🧾', permission: 'audit.read' }
]

export default function Layout(): JSX.Element {
  const { user, logout, can } = useSession()
  const { theme, toggle } = useTheme()
  const navigate = useNavigate()

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span aria-hidden>✝</span>
          <span>
            ADPen Gestão
            <small>Assembleia de Deus Pentecostal</small>
          </span>
        </div>
        {NAV_ITEMS.filter((item) => can(item.permission)).map((item) => (
          <NavLink key={item.to} to={item.to} end={item.to === '/'} className="nav-link">
            <span aria-hidden>{item.icon}</span>
            {item.label}
          </NavLink>
        ))}
        <div className="sidebar-footer">
          <div>
            <strong>{user?.fullName}</strong>
            <div className="muted">{user ? ROLE_LABELS[user.role] : ''}</div>
          </div>
          <button className="btn" onClick={toggle}>
            {theme === 'light' ? '🌙 Tema escuro' : '☀️ Tema claro'}
          </button>
          <button
            className="btn danger"
            onClick={() => {
              void logout().then(() => navigate('/'))
            }}
          >
            Terminar sessão
          </button>
        </div>
      </aside>
      <div className="main">
        <Outlet />
      </div>
    </div>
  )
}
