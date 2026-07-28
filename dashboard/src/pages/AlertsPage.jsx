import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

export default function AlertsPage() {
  const navigate = useNavigate()
  const [threshold, setThreshold] = useState(0.70)
  const [alerts, setAlerts] = useState([])
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    fetch(`/api/alerts?threshold=${threshold}&include_shap=true`)
      .then(r => r.json())
      .then(d => {
        setSummary(d)
        setAlerts(d.alerts || [])
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [threshold])

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">High-Risk <span className="gradient-text">Alert Engine</span></h1>
          <p className="page-subtitle">Real-time surveillance flagging patients breaching risk score thresholds</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <label style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
            Threshold: <strong style={{ color: 'var(--teal-400)' }}>{(threshold * 100).toFixed(0)}%</strong>
          </label>
          <input
            id="alert-threshold-slider"
            type="range" min="0.4" max="0.9" step="0.05"
            value={threshold}
            onChange={e => setThreshold(parseFloat(e.target.value))}
            style={{ accentColor: 'var(--teal-500)', width: 140 }}
          />
        </div>
      </div>

      {/* Alert KPI Summary */}
      <div className="stat-grid">
        <div className="glass-card">
          <div className="section-label">Flagged Patients</div>
          <div style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            {summary?.total_flagged ?? 0}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>≥ {(threshold * 100).toFixed(0)}% risk score</div>
        </div>
        <div className="glass-card">
          <div className="section-label">Critical Level</div>
          <div style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--critical)' }}>
            {summary?.critical_count ?? 0}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>≥ 85% risk score</div>
        </div>
        <div className="glass-card">
          <div className="section-label">High Level</div>
          <div style={{ fontSize: '2rem', fontWeight: 700, color: 'var(--high)' }}>
            {summary?.high_count ?? 0}
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{ (threshold * 100).toFixed(0) }-84% risk score</div>
        </div>
      </div>

      {/* Alerts list */}
      {loading ? (
        <div className="loading-center"><div className="spinner" /><p>Evaluating threshold alerts & loading SHAP summaries…</p></div>
      ) : alerts.length === 0 ? (
        <div className="glass-card empty-state">
          <p>No patients currently exceed the {(threshold * 100).toFixed(0)}% risk threshold.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {alerts.map(alert => (
            <div
              key={alert.patient_id}
              className="alert-card"
              onClick={() => navigate(`/patients/${alert.patient_id}`)}
              style={{ cursor: 'pointer' }}
            >
              <div className={`alert-stripe ${alert.alert_level}`} />
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                  <span style={{ fontWeight: 700, color: 'var(--teal-400)' }}>Patient #{alert.patient_id}</span>
                  <span className={`risk-badge ${alert.alert_level}`}>{alert.risk_score_pct}% Risk</span>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Age {alert.age} • {alert.gender}</span>
                  {alert.icu_flag === 1 && (
                    <span style={{ fontSize: '0.75rem', padding: '2px 8px', borderRadius: 4, background: 'rgba(249,115,22,0.2)', color: 'var(--high)', fontWeight: 600 }}>ICU</span>
                  )}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Admission: {alert.admission_type} | Comorbidities: {alert.comorbidity_count}
                </div>
                {alert.top_risk_factors?.length > 0 && (
                  <div className="metric-row">
                    {alert.top_risk_factors.map((factor, i) => (
                      <span key={i} className="pill active" style={{ fontSize: '0.72rem' }}>
                        ⚡ {factor}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <button className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '0.78rem' }}>
                View SHAP →
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
