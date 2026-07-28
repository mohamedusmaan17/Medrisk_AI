import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

function RiskBadge({ level, score }) {
  return (
    <span className={`risk-badge ${level}`}>
      {score != null ? `${(score * 100).toFixed(1)}%` : level}
    </span>
  )
}

function ComorbidityIcons({ row }) {
  const flags = [
    ['DM', row.diabetes],
    ['HTN', row.hypertension],
    ['CHF', row.chf],
    ['COPD', row.copd],
    ['CKD', row.ckd],
  ]
  return (
    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
      {flags.map(([name, val]) => (
        <span key={name} className={`comorbidity-chip ${val ? 'active' : 'inactive'}`}>{name}</span>
      ))}
    </div>
  )
}

export default function PatientTable({ patients = [], loading = false, total = 0,
  page = 1, totalPages = 1, onPageChange, onSearch, onFilterAdmission, onFilterICU }) {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [admission, setAdmission] = useState('')
  const [icuOnly, setIcuOnly] = useState(false)

  const handleSearch = (v) => { setSearch(v); onSearch?.(v) }
  const handleAdm = (v) => { setAdmission(v); onFilterAdmission?.(v) }
  const handleICU = (v) => { setIcuOnly(v); onFilterICU?.(v) }

  return (
    <div className="glass-card" style={{ padding: 0, overflow: 'hidden' }}>
      {/* Filter bar */}
      <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
        <div className="filter-bar">
          <input
            id="patient-search"
            className="input-field"
            placeholder="Search patient ID…"
            value={search}
            onChange={e => handleSearch(e.target.value)}
            style={{ maxWidth: 200 }}
          />
          <select
            id="admission-filter"
            className="filter-select"
            value={admission}
            onChange={e => handleAdm(e.target.value)}
          >
            <option value="">All Admissions</option>
            <option value="Emergency">Emergency</option>
            <option value="Urgent">Urgent</option>
            <option value="Elective">Elective</option>
            <option value="Other">Other</option>
          </select>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8,
                          fontSize: '0.875rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <input type="checkbox" checked={icuOnly} onChange={e => handleICU(e.target.checked)}
                   style={{ accentColor: 'var(--teal-500)' }} />
            ICU Only
          </label>
          <span style={{ marginLeft: 'auto', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            {total.toLocaleString()} patients
          </span>
        </div>
      </div>

      {/* Table */}
      <div style={{ overflowX: 'auto', maxHeight: 480, overflowY: 'auto' }}>
        {loading ? (
          <div className="loading-center"><div className="spinner" /><p>Loading patients…</p></div>
        ) : patients.length === 0 ? (
          <div className="empty-state">
            <p>No patients match the current filters.</p>
          </div>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Patient ID</th>
                <th>Age</th>
                <th>Gender</th>
                <th>Admission</th>
                <th>ICU</th>
                <th>LOS (days)</th>
                <th>Comorbidities</th>
                <th>Risk Score</th>
                <th>Outcome</th>
              </tr>
            </thead>
            <tbody>
              {patients.map(p => (
                <tr key={p.patient_id} onClick={() => navigate(`/patients/${p.patient_id}`)}>
                  <td style={{ fontWeight: 600, color: 'var(--teal-400)' }}>
                    #{p.patient_id}
                  </td>
                  <td>{p.age}</td>
                  <td>{p.gender === 'M' ? '♂ M' : '♀ F'}</td>
                  <td>
                    <span style={{
                      color: p.admission_type === 'Emergency' ? 'var(--critical)'
                           : p.admission_type === 'Urgent' ? 'var(--high)'
                           : 'var(--text-secondary)'
                    }}>
                      {p.admission_type}
                    </span>
                  </td>
                  <td>
                    {p.icu_flag ? (
                      <span style={{ color: 'var(--high)', fontWeight: 600 }}>● ICU</span>
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>–</span>
                    )}
                  </td>
                  <td>{p.length_of_stay}</td>
                  <td><ComorbidityIcons row={p} /></td>
                  <td><RiskBadge level={p.risk_level} score={p.risk_score} /></td>
                  <td>
                    {p.mortality_outcome === 1
                      ? <span style={{ color: 'var(--critical)', fontWeight: 600 }}>✕ Died</span>
                      : <span style={{ color: 'var(--low)' }}>✓ Survived</span>
                    }
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div style={{ padding: '12px 20px', borderTop: '1px solid var(--border)' }}>
          <div className="pagination">
            <span className="pagination-info">Page {page} of {totalPages}</span>
            <div className="pagination-controls">
              <button className="page-btn" disabled={page <= 1} onClick={() => onPageChange?.(page - 1)}>← Prev</button>
              {[...Array(Math.min(5, totalPages))].map((_, i) => {
                const p = Math.max(1, page - 2) + i
                if (p > totalPages) return null
                return (
                  <button key={p} className={`page-btn ${p === page ? 'active' : ''}`}
                          onClick={() => onPageChange?.(p)}>
                    {p}
                  </button>
                )
              })}
              <button className="page-btn" disabled={page >= totalPages} onClick={() => onPageChange?.(page + 1)}>Next →</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
