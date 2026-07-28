import { useEffect, useState } from 'react'
import StatCard from '../components/StatCard.jsx'
import {
  MortalityByAgeChart,
  MortalityByAdmissionChart,
  MortalityByComorbidityChart,
  ICUMortalityChart,
} from '../components/MortalityChart.jsx'

const API = ''

function useAPI(url) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    fetch(url).then(r => r.json()).then(d => { setData(d); setLoading(false) }).catch(() => setLoading(false))
  }, [url])
  return { data, loading }
}

export default function Overview() {
  const { data: summary }    = useAPI('/api/stats/summary')
  const { data: byAge }      = useAPI('/api/stats/by-age-group')
  const { data: byAdm }      = useAPI('/api/stats/by-admission-type')
  const { data: byComorbid } = useAPI('/api/stats/by-comorbidity')
  const { data: icuData }    = useAPI('/api/stats/icu-analysis')

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            Mortality <span className="gradient-text">Intelligence</span> Overview
          </h1>
          <p className="page-subtitle">
            Population-level mortality analytics across {summary?.total_patients?.toLocaleString() ?? '…'} hospital patients
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            className="btn btn-primary"
            onClick={() => window.dispatchEvent(new CustomEvent('open-add-patient-modal'))}
          >
            ➕ Admit Patient
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8,
                        padding: '6px 14px', background: 'var(--teal-glow)',
                        border: '1px solid var(--border-accent)',
                        borderRadius: 20, fontSize: '0.78rem', color: 'var(--teal-400)' }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%',
                           background: 'var(--teal-500)', display: 'inline-block' }} />
            Live Data
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="stat-grid">
        <StatCard
          label="Total Patients"
          value={summary?.total_patients?.toLocaleString() ?? '…'}
          sub="Synthetic dataset"
          accent="var(--teal-500)"
          icon={<PatientsIcon />}
        />
        <StatCard
          label="Overall Mortality Rate"
          value={summary ? `${summary.overall_mortality_rate_pct}%` : '…'}
          sub={`${summary?.total_deaths?.toLocaleString() ?? '…'} deaths`}
          accent="var(--critical)"
          icon={<MortalityIcon />}
        />
        <StatCard
          label="ICU Admissions"
          value={summary ? `${summary.icu_rate_pct}%` : '…'}
          sub={`${summary?.total_icu_admissions?.toLocaleString() ?? '…'} patients`}
          accent="var(--high)"
          icon={<ICUIcon />}
        />
        <StatCard
          label="Avg Length of Stay"
          value={summary ? `${summary.avg_los_days}d` : '…'}
          sub="Days per admission"
          accent="var(--blue-400)"
          icon={<LOSIcon />}
        />
        <StatCard
          label="Avg Patient Age"
          value={summary ? `${summary.avg_age}` : '…'}
          sub="Years"
          accent="var(--moderate)"
          icon={<AgeIcon />}
        />
        <StatCard
          label="Avg Comorbidities"
          value={summary ? summary.avg_comorbidities : '…'}
          sub="Per patient"
          accent="var(--teal-300)"
          icon={<ComorbIcon />}
        />
      </div>

      {/* Charts Row 1 */}
      <div className="chart-grid">
        <div className="glass-card">
          <div className="section-label">Mortality Rate by Age Group</div>
          {byAge ? <MortalityByAgeChart data={byAge} /> : <div className="spinner" />}
        </div>
        <div className="glass-card">
          <div className="section-label">Mortality Rate by Admission Type</div>
          {byAdm ? <MortalityByAdmissionChart data={byAdm} /> : <div className="spinner" />}
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="chart-grid">
        <div className="glass-card">
          <div className="section-label">Mortality Rate by Comorbidity</div>
          {byComorbid ? <MortalityByComorbidityChart data={byComorbid} /> : <div className="spinner" />}
        </div>
        <div className="glass-card">
          <div className="section-label">ICU vs Non-ICU Mortality by Admission Type</div>
          {icuData ? <ICUMortalityChart data={icuData} /> : <div className="spinner" />}
        </div>
      </div>

      {/* Admission type table */}
      {byAdm && (
        <div className="glass-card">
          <div className="section-label">Admission Type Breakdown</div>
          <table className="data-table">
            <thead>
              <tr>
                <th>Admission Type</th>
                <th>Patients</th>
                <th>Deaths</th>
                <th>Mortality Rate</th>
                <th>ICU Rate</th>
                <th>Avg LOS</th>
              </tr>
            </thead>
            <tbody>
              {byAdm.map(row => (
                <tr key={row.admission_type} style={{ cursor: 'default' }}>
                  <td style={{ fontWeight: 600 }}>{row.admission_type}</td>
                  <td>{row.total_patients?.toLocaleString()}</td>
                  <td>{row.deaths?.toLocaleString()}</td>
                  <td style={{ color: row.mortality_rate_pct > 20 ? 'var(--critical)'
                                     : row.mortality_rate_pct > 10 ? 'var(--high)'
                                     : 'var(--teal-400)', fontWeight: 600 }}>
                    {row.mortality_rate_pct}%
                  </td>
                  <td>{row.icu_rate_pct}%</td>
                  <td>{row.avg_los_days} days</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

// Icon components
function PatientsIcon() { return <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/></svg> }
function MortalityIcon() { return <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg> }
function ICUIcon() { return <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg> }
function LOSIcon() { return <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg> }
function AgeIcon() { return <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> }
function ComorbIcon() { return <svg width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg> }
