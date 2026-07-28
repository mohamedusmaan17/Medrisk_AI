import { useState } from 'react'

export default function AddPatientModal({ isOpen, onClose, onPatientAdded }) {
  const [form, setForm] = useState({
    age: 65,
    gender: 'M',
    bmi: 28.5,
    admission_type: 'Emergency',
    heart_rate: 90,
    length_of_stay: 5,
    icu_flag: 1,
    diabetes: 1,
    hypertension: 1,
    chf: 0,
    copd: 0,
    ckd: 0,
    mortality_outcome: 0
  })

  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)

  if (!isOpen) return null

  const handleChange = (field, val) => {
    setForm(prev => ({ ...prev, [field]: val }))
    setResult(null)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setResult(null)

    try {
      const res = await fetch('/api/patients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      })
      const json = await res.json()
      if (!res.ok || json.error) {
        setError(json.error || 'Failed to add patient')
      } else {
        setResult(json)
        onPatientAdded?.(json)
      }
    } catch (err) {
      setError('Network error. Is the backend server running?')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(5, 9, 18, 0.82)',
      backdropFilter: 'blur(8px)',
      zIndex: 1000,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '20px',
      animation: 'fadeIn 0.25s ease'
    }}>
      <div className="glass-card" style={{
        width: '100%', maxWidth: '840px', maxHeight: '90vh',
        overflowY: 'auto', padding: '28px',
        border: '1px solid var(--border-accent)',
        boxShadow: 'var(--shadow-lg)'
      }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <div>
            <h2 style={{ fontFamily: "'Poppins', sans-serif", fontSize: '1.4rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              ➕ Admit Upcoming Patient & Calculate Mortality Risk
            </h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 4 }}>
              Enter clinical vitals to calculate real-time ML risk score & persist in database
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'transparent', border: 'none', color: 'var(--text-muted)',
              fontSize: '1.4rem', cursor: 'pointer', padding: '4px 8px'
            }}
          >
            ✕
          </button>
        </div>

        {error && (
          <div style={{ padding: '10px 14px', background: 'var(--critical-glow)', border: '1px solid var(--critical)', borderRadius: 'var(--radius-sm)', color: 'var(--critical)', fontSize: '0.85rem', marginBottom: 16 }}>
            ⚠ {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '20px' }}>
            
            {/* Column 1: Demographics & Admission */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="section-label">Patient Demographics</div>

              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>
                  Age: <strong style={{ color: 'var(--teal-400)' }}>{form.age} years</strong>
                </label>
                <input
                  type="range" min="18" max="100" value={form.age}
                  onChange={e => handleChange('age', parseInt(e.target.value))}
                  style={{ width: '100%', accentColor: 'var(--teal-500)' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>Gender</label>
                <div style={{ display: 'flex', gap: 10 }}>
                  {['M', 'F'].map(g => (
                    <button
                      key={g} type="button"
                      className={`pill ${form.gender === g ? 'active' : ''}`}
                      style={{ flex: 1, padding: '8px', textAlign: 'center', cursor: 'pointer' }}
                      onClick={() => handleChange('gender', g)}
                    >
                      {g === 'M' ? '♂ Male' : '♀ Female'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>
                  BMI (kg/m²): <strong style={{ color: 'var(--teal-400)' }}>{form.bmi}</strong>
                </label>
                <input
                  type="number" step="0.1" min="12" max="60" className="input-field"
                  value={form.bmi} onChange={e => handleChange('bmi', parseFloat(e.target.value) || 25)}
                />
              </div>

              <div className="section-label" style={{ marginTop: 8 }}>Admission Vitals</div>

              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>Admission Type</label>
                <select
                  className="filter-select" style={{ width: '100%' }}
                  value={form.admission_type} onChange={e => handleChange('admission_type', e.target.value)}
                >
                  <option value="Emergency">Emergency</option>
                  <option value="Urgent">Urgent</option>
                  <option value="Elective">Elective</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>
                  Heart Rate: <strong style={{ color: 'var(--teal-400)' }}>{form.heart_rate} bpm</strong>
                </label>
                <input
                  type="range" min="40" max="180" value={form.heart_rate}
                  onChange={e => handleChange('heart_rate', parseInt(e.target.value))}
                  style={{ width: '100%', accentColor: 'var(--teal-500)' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>
                  Length of Stay: <strong style={{ color: 'var(--teal-400)' }}>{form.length_of_stay} days</strong>
                </label>
                <input
                  type="range" min="1" max="30" value={form.length_of_stay}
                  onChange={e => handleChange('length_of_stay', parseInt(e.target.value))}
                  style={{ width: '100%', accentColor: 'var(--teal-500)' }}
                />
              </div>
            </div>

            {/* Column 2: ICU & Comorbidities */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="section-label">ICU & Comorbidity Profile</div>

              <label style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '10px 14px', background: form.icu_flag ? 'var(--high-glow)' : 'var(--bg-surface)',
                border: form.icu_flag ? '1px solid var(--high)' : '1px solid var(--border)',
                borderRadius: 'var(--radius-sm)', cursor: 'pointer', transition: 'all var(--t-fast)'
              }}>
                <input
                  type="checkbox" checked={form.icu_flag === 1}
                  onChange={e => handleChange('icu_flag', e.target.checked ? 1 : 0)}
                  style={{ accentColor: 'var(--high)' }}
                />
                <span style={{ fontSize: '0.875rem', fontWeight: 600, color: form.icu_flag ? 'var(--high)' : 'var(--text-primary)' }}>
                  {form.icu_flag ? '⚠ ICU Admission Required' : 'Regular Ward Admission'}
                </span>
              </label>

              <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                Select Active Comorbidities:
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                {[
                  ['diabetes', 'Diabetes'],
                  ['hypertension', 'Hypertension'],
                  ['chf', 'CHF (Heart Failure)'],
                  ['copd', 'COPD (Lung)'],
                  ['ckd', 'CKD (Kidney)'],
                ].map(([key, label]) => (
                  <label key={key} style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    padding: '8px 10px', background: form[key] ? 'var(--teal-glow)' : 'var(--bg-surface)',
                    border: form[key] ? '1px solid var(--border-accent)' : '1px solid var(--border)',
                    borderRadius: 'var(--radius-sm)', cursor: 'pointer', fontSize: '0.78rem',
                    color: form[key] ? 'var(--teal-400)' : 'var(--text-secondary)'
                  }}>
                    <input
                      type="checkbox" checked={form[key] === 1}
                      onChange={e => handleChange(key, e.target.checked ? 1 : 0)}
                      style={{ accentColor: 'var(--teal-500)' }}
                    />
                    {label}
                  </label>
                ))}
              </div>

              <div className="section-label" style={{ marginTop: 12 }}>Recorded Outcome</div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  className={`pill ${form.mortality_outcome === 0 ? 'active' : ''}`}
                  style={{ flex: 1, padding: '8px', textAlign: 'center', cursor: 'pointer' }}
                  onClick={() => handleChange('mortality_outcome', 0)}
                >
                  ✓ Survived (0)
                </button>
                <button
                  type="button"
                  className={`pill ${form.mortality_outcome === 1 ? 'active' : ''}`}
                  style={{ flex: 1, padding: '8px', textAlign: 'center', cursor: 'pointer' }}
                  onClick={() => handleChange('mortality_outcome', 1)}
                >
                  ✕ Deceased (1)
                </button>
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={loading}
                style={{ marginTop: 'auto', padding: '12px', fontSize: '0.95rem', width: '100%' }}
              >
                {loading ? '⚡ Calculating ML Risk…' : '⚡ Calculate Risk & Save to Database'}
              </button>
            </div>
          </div>
        </form>

        {/* Calculation Result Banner */}
        {result && (
          <div className="glass-card" style={{ marginTop: 24, background: 'var(--bg-surface)', border: '1px solid var(--teal-500)', animation: 'fadeIn 0.3s ease' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div>
                <span className="section-label" style={{ color: 'var(--teal-400)' }}>✓ Patient Saved to Database</span>
                <h3 style={{ fontSize: '1.2rem', color: 'var(--text-primary)' }}>Patient #{result.patient_id} Calculated Risk Profile</h3>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className={`risk-score-number ${result.risk_level}`} style={{ fontSize: '2.5rem' }}>
                  {result.risk_score_pct}%
                </div>
                <span className={`risk-badge ${result.risk_level}`}>{result.risk_level}</span>
              </div>
            </div>

            {/* SHAP Explanation preview */}
            {result.shap_factors?.length > 0 && (
              <div style={{ marginTop: 12, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 8, fontWeight: 600 }}>
                  TOP SHAP RISK FACTORS FOR PATIENT #{result.patient_id}:
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {result.shap_factors.map((f, i) => (
                    <span key={i} className="pill active" style={{ fontSize: '0.75rem' }}>
                      {f.direction === 'increases risk' ? '▲' : '▼'} {f.label} ({f.shap_value > 0 ? '+' : ''}{f.shap_value})
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
              <button className="btn btn-secondary" onClick={onClose}>
                Close Modal
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
