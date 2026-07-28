import { NavLink } from 'react-router-dom'

const navItems = [
  { path: '/',         label: 'Overview',  icon: '⬡' },
  { path: '/patients', label: 'Patients',  icon: '⬡' },
  { path: '/alerts',   label: 'Alerts',    icon: '⬡' },
  { path: '/nlq',      label: 'Query',     icon: '⬡' },
]

const styles = {
  sidebar: {
    position: 'fixed', top: 0, left: 0,
    width: 'var(--sidebar-w)', height: '100vh',
    background: 'var(--bg-surface)',
    borderRight: '1px solid var(--border)',
    display: 'flex', flexDirection: 'column',
    zIndex: 100, overflowY: 'auto',
  },
  logo: {
    padding: '28px 24px 20px',
    borderBottom: '1px solid var(--border)',
  },
  logoTop: {
    display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px',
  },
  logoIcon: {
    width: 34, height: 34,
    background: 'linear-gradient(135deg, var(--teal-500), var(--blue-500))',
    borderRadius: 8,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontSize: '1rem', color: '#080d18', fontWeight: 800,
  },
  logoName: {
    fontFamily: "'Poppins', sans-serif",
    fontWeight: 700, fontSize: '1.1rem',
    color: 'var(--text-primary)',
  },
  logoSub: {
    fontSize: '0.7rem', color: 'var(--text-muted)',
    letterSpacing: '0.04em',
  },
  nav: {
    padding: '16px 12px', flex: 1, display: 'flex', flexDirection: 'column', gap: '4px',
  },
  navLabel: {
    fontSize: '0.65rem', fontWeight: 700, letterSpacing: '0.1em',
    textTransform: 'uppercase', color: 'var(--text-muted)',
    padding: '8px 12px 6px',
  },
  link: {
    display: 'flex', alignItems: 'center', gap: '10px',
    padding: '10px 12px', borderRadius: 'var(--radius-sm)',
    fontSize: '0.875rem', fontWeight: 500,
    color: 'var(--text-secondary)',
    textDecoration: 'none',
    transition: 'all var(--t-fast)',
  },
  footer: {
    padding: '16px 24px',
    borderTop: '1px solid var(--border)',
    fontSize: '0.72rem',
    color: 'var(--text-muted)',
  }
}

const ICONS = {
  '/':         <OverviewIcon />,
  '/patients': <PatientsIcon />,
  '/alerts':   <AlertsIcon />,
  '/nlq':      <NLQIcon />,
}

export default function Sidebar() {
  return (
    <aside style={styles.sidebar}>
      <div style={styles.logo}>
        <div style={styles.logoTop}>
          <div style={styles.logoIcon}>M</div>
          <span style={styles.logoName}>MedRisk AI</span>
        </div>
        <div style={styles.logoSub}>Mortality Intelligence Platform</div>
      </div>

      <nav style={styles.nav}>
        <div style={styles.navLabel}>Navigation</div>
        {navItems.map(item => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/'}
            style={({ isActive }) => ({
              ...styles.link,
              ...(isActive ? {
                background: 'var(--teal-glow)',
                color: 'var(--teal-400)',
                borderLeft: '2px solid var(--teal-500)',
                paddingLeft: '10px',
              } : {})
            })}
          >
            {ICONS[item.path]}
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div style={{ padding: '0 16px 16px' }}>
        <button
          className="btn btn-primary"
          onClick={() => window.dispatchEvent(new CustomEvent('open-add-patient-modal'))}
          style={{ width: '100%', padding: '10px 12px', fontSize: '0.82rem' }}
        >
          ➕ Admit Patient
        </button>
      </div>

      <div style={styles.footer}>
        <div style={{ fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 2 }}>
          Live Hospital Database
        </div>
        <div>Real-time SHAP Scoring</div>
      </div>
    </aside>
  )
}

function OverviewIcon() {
  return <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
}
function PatientsIcon() {
  return <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
}
function AlertsIcon() {
  return <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
}
function NLQIcon() {
  return <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
}
