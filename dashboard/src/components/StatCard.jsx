export default function StatCard({ label, value, sub, accent, icon, trend }) {
  const accentColor = accent || 'var(--teal-500)'

  return (
    <div className="glass-card" style={{ position: 'relative', overflow: 'hidden' }}>
      {/* Background glow */}
      <div style={{
        position: 'absolute', top: -30, right: -30,
        width: 100, height: 100,
        background: accentColor,
        opacity: 0.06,
        borderRadius: '50%',
        filter: 'blur(30px)',
        pointerEvents: 'none',
      }} />

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
        <span style={{
          fontSize: '0.72rem', fontWeight: 600, letterSpacing: '0.06em',
          textTransform: 'uppercase', color: 'var(--text-muted)'
        }}>
          {label}
        </span>
        {icon && (
          <span style={{
            padding: '6px', borderRadius: 8,
            background: `${accentColor}18`,
            color: accentColor, fontSize: '1rem',
            display: 'flex', alignItems: 'center',
          }}>
            {icon}
          </span>
        )}
      </div>

      <div style={{
        fontSize: '2rem', fontWeight: 700,
        fontFamily: "'Poppins', sans-serif",
        color: accentColor,
        lineHeight: 1.1, marginBottom: 6,
      }}>
        {value ?? '—'}
      </div>

      {(sub || trend) && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
          {sub && <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{sub}</span>}
          {trend && (
            <span className={trend > 0 ? 'trend-up' : 'trend-down'}>
              {trend > 0 ? '▲' : '▼'} {Math.abs(trend)}%
            </span>
          )}
        </div>
      )}
    </div>
  )
}
