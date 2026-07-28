import { useState, useRef } from 'react'

const SUGGESTIONS = [
  'patients over 60 with diabetes admitted via emergency',
  'show ICU patients with high risk',
  'mortality rate by age group',
  'mortality by comorbidity',
  'female patients with CHF and COPD',
  'top 10 patients by risk ranking',
  'urgent admissions who survived',
  'patients between 40 and 55 with hypertension',
]

function ResultTable({ columns = [], data = [] }) {
  if (!data.length) return <div className="empty-state"><p>No results returned.</p></div>
  return (
    <div style={{ overflowX: 'auto', maxHeight: 380, overflowY: 'auto' }}>
      <table className="data-table">
        <thead>
          <tr>{columns.map(c => <th key={c}>{c.replace(/_/g, ' ')}</th>)}</tr>
        </thead>
        <tbody>
          {data.map((row, i) => (
            <tr key={i}>
              {columns.map(c => (
                <td key={c} style={{
                  color: c === 'mortality_rate_pct' || c === 'true_risk'
                    ? row[c] > 20 ? 'var(--critical)' : row[c] > 10 ? 'var(--high)' : 'var(--teal-400)'
                    : 'var(--text-primary)'
                }}>
                  {row[c] != null
                    ? (typeof row[c] === 'number' && !Number.isInteger(row[c]))
                      ? row[c].toFixed(2)
                      : String(row[c])
                    : '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function NLQBox() {
  const [question, setQuestion] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [history, setHistory] = useState([])
  const inputRef = useRef()

  const submit = async (q = question) => {
    const trimmed = (q || '').trim()
    if (!trimmed) return
    setLoading(true)
    setError(null)
    setResult(null)
    try {
      const res = await fetch('/api/nlq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: trimmed })
      })
      const json = await res.json()
      if (json.error) { setError(json.error) }
      else {
        setResult(json)
        setHistory(prev => [trimmed, ...prev.filter(h => h !== trimmed)].slice(0, 8))
      }
    } catch (e) {
      setError('Failed to connect to API. Is the backend running?')
    } finally {
      setLoading(false)
    }
  }

  const handleKey = (e) => { if (e.key === 'Enter') submit() }
  const useChip = (chip) => { setQuestion(chip); submit(chip) }

  return (
    <div className="nlq-container">
      <div className="nlq-input-row">
        <input
          id="nlq-input"
          ref={inputRef}
          className="input-field"
          placeholder='Try: "patients over 60 with diabetes admitted via emergency"'
          value={question}
          onChange={e => setQuestion(e.target.value)}
          onKeyDown={handleKey}
        />
        <button id="nlq-submit" className="btn btn-primary" onClick={() => submit()} disabled={loading}>
          {loading ? '…' : 'Run Query'}
        </button>
      </div>

      {/* Suggestion chips */}
      <div>
        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: 8, letterSpacing: '0.05em' }}>
          EXAMPLE QUERIES
        </div>
        <div className="nlq-suggestions">
          {SUGGESTIONS.map(s => (
            <button key={s} className="nlq-chip" onClick={() => useChip(s)}>{s}</button>
          ))}
        </div>
      </div>

      {/* Error */}
      {error && (
        <div style={{ padding: '12px 16px', background: 'var(--critical-glow)',
                      border: '1px solid rgba(255,59,107,0.3)', borderRadius: 'var(--radius-sm)',
                      color: 'var(--critical)', fontSize: '0.875rem' }}>
          ⚠ {error}
        </div>
      )}

      {/* Result */}
      {result && (
        <div className="nlq-result-box">
          <div className="nlq-result-header">
            <span className="nlq-intent">🔍 {result.intent}</span>
            <span className="nlq-row-count">{result.row_count} rows</span>
          </div>
          <div className="nlq-sql-block">{result.sql}</div>
          <ResultTable columns={result.columns || []} data={result.data || []} />
        </div>
      )}
    </div>
  )
}
