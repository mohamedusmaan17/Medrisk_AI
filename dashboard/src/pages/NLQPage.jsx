import NLQBox from '../components/NLQBox.jsx'

export default function NLQPage() {
  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Natural Language <span className="gradient-text">SQL Query Interface</span></h1>
          <p className="page-subtitle">Ask questions in plain English to query the hospital database safely via parameterized SQL</p>
        </div>
      </div>

      <div className="glass-card">
        <NLQBox />
      </div>
    </>
  )
}
