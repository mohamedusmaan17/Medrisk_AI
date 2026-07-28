import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, LineChart, Line, Legend,
} from 'recharts'

const COLORS = {
  primary: '#00d4aa',
  secondary: '#3b82f6',
  warning: '#f97316',
  danger: '#ff3b6b',
  muted: '#334155',
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="custom-tooltip">
      <div className="label">{label}</div>
      {payload.map((p, i) => (
        <div key={i} className="value" style={{ color: p.color }}>
          {p.name}: {typeof p.value === 'number' ? p.value.toFixed(1) : p.value}
          {p.name?.includes('rate') || p.name?.includes('Rate') ? '%' : ''}
        </div>
      ))}
    </div>
  )
}

export function MortalityByAgeChart({ data = [] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 16, left: -10, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="age_group" tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
               axisLine={false} tickLine={false} />
        <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
               axisLine={false} tickLine={false} tickFormatter={v => `${v}%`} />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
        <Bar dataKey="mortality_rate_pct" name="Mortality Rate" radius={[4, 4, 0, 0]}>
          {data.map((_, i) => (
            <Cell key={i} fill={`hsl(${165 + i * 5}, 70%, ${45 + i * 2}%)`} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export function MortalityByAdmissionChart({ data = [] }) {
  const admColors = {
    Emergency: COLORS.danger,
    Urgent: COLORS.warning,
    Elective: COLORS.primary,
    Other: COLORS.secondary,
  }
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 16, left: -10, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="admission_type" tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
               axisLine={false} tickLine={false} />
        <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
               axisLine={false} tickLine={false} tickFormatter={v => `${v}%`} />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
        <Bar dataKey="mortality_rate_pct" name="Mortality Rate" radius={[4, 4, 0, 0]}>
          {data.map((d, i) => (
            <Cell key={i} fill={admColors[d.admission_type] || COLORS.secondary} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export function MortalityByComorbidityChart({ data = [] }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, left: 60, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
        <XAxis type="number" tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
               axisLine={false} tickLine={false} tickFormatter={v => `${v}%`} />
        <YAxis type="category" dataKey="condition" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
               axisLine={false} tickLine={false} width={55} />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
        <Bar dataKey="mortality_rate_pct" name="Mortality Rate" radius={[0, 4, 4, 0]}>
          {data.map((d, i) => {
            const rate = d.mortality_rate_pct || 0
            const hue = rate > 25 ? 0 : rate > 15 ? 25 : 165
            return <Cell key={i} fill={`hsl(${hue}, 75%, 55%)`} />
          })}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

export function ICUMortalityChart({ data = [] }) {
  const icu = data.filter(d => d.icu_flag === 1)
  const nonIcu = data.filter(d => d.icu_flag === 0)

  const merged = ['Emergency', 'Urgent', 'Elective', 'Other'].map(type => ({
    admission_type: type,
    ICU: icu.find(d => d.admission_type === type)?.mortality_rate_pct ?? null,
    'Non-ICU': nonIcu.find(d => d.admission_type === type)?.mortality_rate_pct ?? null,
  })).filter(d => d.ICU !== null || d['Non-ICU'] !== null)

  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={merged} margin={{ top: 8, right: 16, left: -10, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="admission_type" tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
               axisLine={false} tickLine={false} />
        <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
               axisLine={false} tickLine={false} tickFormatter={v => `${v}%`} />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
        <Legend wrapperStyle={{ fontSize: 11, color: 'var(--text-secondary)' }} />
        <Bar dataKey="ICU" fill={COLORS.danger} radius={[4, 4, 0, 0]} />
        <Bar dataKey="Non-ICU" fill={COLORS.secondary} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}
