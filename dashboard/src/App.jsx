import { useState, useEffect } from 'react'
import { Routes, Route, useNavigate } from 'react-router-dom'
import Sidebar from './components/Sidebar.jsx'
import Overview from './pages/Overview.jsx'
import Patients from './pages/Patients.jsx'
import PatientView from './pages/PatientView.jsx'
import AlertsPage from './pages/AlertsPage.jsx'
import NLQPage from './pages/NLQPage.jsx'
import AddPatientModal from './components/AddPatientModal.jsx'

export default function App() {
  const [isModalOpen, setIsModalOpen] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    const handleOpen = () => setIsModalOpen(true)
    window.addEventListener('open-add-patient-modal', handleOpen)
    return () => window.removeEventListener('open-add-patient-modal', handleOpen)
  }, [])

  const handlePatientAdded = (patient) => {
    if (patient?.patient_id) {
      navigate(`/patients/${patient.patient_id}`)
    }
  }

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="main-content">
        <Routes>
          <Route path="/"           element={<Overview />} />
          <Route path="/patients"   element={<Patients />} />
          <Route path="/patients/:id" element={<PatientView />} />
          <Route path="/alerts"     element={<AlertsPage />} />
          <Route path="/nlq"        element={<NLQPage />} />
        </Routes>
      </main>

      <AddPatientModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onPatientAdded={handlePatientAdded}
      />
    </div>
  )
}
