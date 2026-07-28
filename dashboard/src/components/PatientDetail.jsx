function SHAPBar({ feature, shap_value, feature_value, direction, label }) {
  const maxAbs = 1.5  // visual normalization
  const pct = Math.min(Math.abs(shap_value) / maxAbs * 100, 100)
  const isPositive = shap_value > 0

  return (
    <div className="shap-row">
      <div className="shap-label" title={`${feature} = ${feature_value}`}>{label || feature}</div>
      <div className="shap-bar-wrap">
        <div
          className={`shap-bar ${isPositive ? 'positive' : 'negative'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="shap-value" style={{ color: isPositive ? 'var(--critical)' : 'var(--teal-500)' }}>
        {isPositive ? '+' : ''}{shap_value.toFixed(3)}
      </div>
    </div>
  )
}

export default function PatientDetail({ data }) {
  if (!data) return null

  const { patient_id, risk_score, risk_score_pct, risk_level, shap_factors, patient_data } = data
  const p = patient_data || {}

  const comorbidities = [
    ['Diabetes', p.diabetes],
    ['Hypertension', p.hypertension],
    ['CHF', p.chf],
    ['COPD', p.copd],
    ['CKD', p.ckd],
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* Risk Hero + Vitals Row */}
      <div className="detail-grid">
        {/* Risk score card */}
        <div className="glass-card" style={{ textAlign: 'center' }}>
          <div className="section-label">Predicted Mortality Risk</div>
          <div className="risk-hero">
            <div className={`risk-score-number ${risk_level}`}>
              {risk_score_pct?.toFixed(1)}%
            </div>
            <span className={`risk-badge ${risk_level}`} style={{ fontSize: '0.8rem' }}>
              {risk_level}
            </span>
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 8 }}>
            Raw score: {risk_score?.toFixed(4)}
          </div>
        </div>

        {/* Demographics */}
        <div className="glass-card">
          <div className="section-label">Patient Demographics</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            {[
              ['Patient ID', `#${patient_id}`],
              ['Age', p.age],
              ['Gender', p.gender === 'M' ? '♂ Male' : '♀ Female'],
              ['BMI', p.bmi?.toFixed(1)],
            ].map(([label, val]) => (
              <div key={label} className="detail-field">
                <span className="detail-label">{label}</span>
                <span className="detail-value">{val ?? '—'}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Admission */}
        <div className="glass-card">
          <div className="section-label">Admission Details</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            {[
              ['Admission Type', p.admission_type],
              ['ICU', p.icu_flag ? '⚠ Yes' : 'No'],
              ['Heart Rate', p.heart_rate ? `${p.heart_rate} bpm` : '—'],
              ['Length of Stay', p.length_of_stay ? `${p.length_of_stay} days` : '—'],
            ].map(([label, val]) => (
              <div key={label} className="detail-field">
                <span className="detail-label">{label}</span>
                <span className="detail-value" style={{
                  color: label === 'ICU' && p.icu_flag ? 'var(--high)'
                       : label === 'Admission Type' && p.admission_type === 'Emergency' ? 'var(--critical)'
                       : 'var(--text-primary)'
                }}>{val ?? '—'}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Comorbidities */}
      <div className="glass-card">
        <div className="section-label">Comorbidities</div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {comorbidities.map(([name, val]) => (
            <span key={name} className={`comorbidity-chip ${val ? 'active' : 'inactive'}`}
                  style={{ fontSize: '0.85rem', padding: '5px 14px' }}>
              {val ? '✓' : '○'} {name}
            </span>
          ))}
        </div>
        <div style={{ marginTop: 12, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          Total comorbidities: <strong style={{ color: 'var(--text-secondary)' }}>{p.comorbidity_count ?? 0}</strong>
        </div>
      </div>

      {/* SHAP Explanation */}
      {shap_factors?.length > 0 && (
        <div className="glass-card">
          <div className="section-label">SHAP Risk Explanation</div>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 16 }}>
            Top factors driving this patient's risk score. Red bars increase risk; teal bars decrease risk.
          </p>
          {shap_factors.map((f, i) => (
            <SHAPBar key={i} {...f} />
          ))}
          <div style={{ marginTop: 16, padding: '10px 14px', background: 'var(--bg-surface)',
                        borderRadius: 'var(--radius-sm)', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            SHAP values represent the marginal contribution of each feature to the log-odds of the prediction,
            relative to the model's expected value.
          </div>
        </div>
      )}

      {/* Outcome */}
      <div className="glass-card">
        <div className="section-label">Recorded Outcome</div>
        {p.mortality_outcome === 1 ? (
          <div style={{ color: 'var(--critical)', fontSize: '1.1rem', fontWeight: 600 }}>
            ✕ Patient deceased (mortality_outcome = 1)
          </div>
        ) : (
          <div style={{ color: 'var(--low)', fontSize: '1.1rem', fontWeight: 600 }}>
            ✓ Patient survived (mortality_outcome = 0)
          </div>
        )}
        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 8 }}>
          Synthetic dataset only. This outcome was generated by the data simulation model.
        </p>
      </div>
    </div>
  )
}
