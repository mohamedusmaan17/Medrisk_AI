import { useState, useEffect, useCallback } from 'react'
import PatientTable from '../components/PatientTable.jsx'
import AddPatientModal from '../components/AddPatientModal.jsx'

export default function Patients() {
  const [patients, setPatients] = useState([])
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [isModalOpen, setIsModalOpen] = useState(false)

  // Filter state
  const [search, setSearch] = useState('')
  const [admission, setAdmission] = useState('')
  const [icuOnly, setIcuOnly] = useState(false)
  const [minRisk, setMinRisk] = useState(0)

  const fetchPatients = useCallback(async (p = page) => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: p, page_size: 50,
        search, admission_type: admission,
        icu_only: icuOnly, min_risk: minRisk,
        sort_by: 'risk_score', sort_dir: 'desc'
      })
      const res = await fetch(`/api/patients?${params}`)
      const json = await res.json()
      setPatients(json.patients || [])
      setTotal(json.total || 0)
      setTotalPages(json.total_pages || 1)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [page, search, admission, icuOnly, minRisk])

  useEffect(() => { fetchPatients(1); setPage(1) }, [search, admission, icuOnly, minRisk])
  useEffect(() => { fetchPatients(page) }, [page])

  const handlePatientAdded = () => {
    fetchPatients(1)
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Patient <span className="gradient-text">Risk Table</span></h1>
          <p className="page-subtitle">Browse, search, and filter all {total.toLocaleString()} patients by risk score</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="btn btn-primary" onClick={() => setIsModalOpen(true)}>
            ➕ Admit New Patient
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Min Risk:
            </label>
            <input
              id="min-risk-slider"
              type="range" min="0" max="0.9" step="0.05"
              value={minRisk}
              onChange={e => setMinRisk(parseFloat(e.target.value))}
              style={{ accentColor: 'var(--teal-500)', width: 100 }}
            />
            <span style={{ fontSize: '0.8rem', color: 'var(--teal-400)', minWidth: 36 }}>
              {(minRisk * 100).toFixed(0)}%
            </span>
          </div>
        </div>
      </div>

      <PatientTable
        patients={patients}
        loading={loading}
        total={total}
        page={page}
        totalPages={totalPages}
        onPageChange={setPage}
        onSearch={setSearch}
        onFilterAdmission={setAdmission}
        onFilterICU={setIcuOnly}
      />

      <AddPatientModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onPatientAdded={handlePatientAdded}
      />
    </>
  )
}
