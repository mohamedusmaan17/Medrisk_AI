import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import PatientDetail from '../components/PatientDetail.jsx'

export default function PatientView() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    setLoading(true)
    setError(null)
    fetch(`/api/patients/${id}`)
      .then(r => r.json())
      .then(d => {
        if (d.error) setError(d.error)
        else setData(d)
      })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false))
  }, [id])

  return (
    <>
      <div className="page-header">
        <div>
          <button className="btn btn-secondary" onClick={() => navigate(-1)} style={{ marginBottom: 12, padding: '6px 12px' }}>
            ← Back
          </button>
          <h1 className="page-title">Patient <span className="gradient-text">#{id}</span> Details</h1>
          <p className="page-subtitle">Personalized predictive risk profile and SHAP factor attribution</p>
        </div>
      </div>

      {loading ? (
        <div className="loading-center">
          <div className="spinner" />
          <p>Analyzing patient features & generating SHAP explanation…</p>
        </div>
      ) : error ? (
        <div className="glass-card" style={{ color: 'var(--critical)' }}>
          ⚠ {error}
        </div>
      ) : (
        <PatientDetail data={data} />
      )}
    </>
  )
}
