import { useEffect, useState } from 'react'
import { fetchSessionDomains, submitStudentAttendance } from '../api'
import AppHeader from '../design/AppHeader'
import '../design/student.css'

export default function StudentPage({ onNavigate }) {
  const [name, setName] = useState('')
  const [domain, setDomain] = useState('')
  const [code, setCode] = useState('')
  const [domains, setDomains] = useState([])
  const [domainsLoading, setDomainsLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [waitingCode, setWaitingCode] = useState('')
  const [showCompleted, setShowCompleted] = useState(false)

  useEffect(() => {
    if (code.length !== 6) {
      setDomains([])
      setDomain('')
      setDomainsLoading(false)
      return undefined
    }

    let active = true
    setDomainsLoading(true)
    setDomains([])
    setDomain('')
    setFeedback(null)
    fetchSessionDomains(code)
      .then((session) => {
        if (!active) return
        const list = Array.isArray(session?.domainNames)
          ? session.domainNames
          : session?.domainName
            ? [session.domainName]
          : []
        setDomains(list)
        setDomain(list[0] || '')
      })
      .catch((error) => {
        if (!active) return
        setDomains([])
        setDomain('')
        setFeedback({ type: 'error', text: error.message || 'Invalid attendance code.' })
      })
      .finally(() => {
        if (active) setDomainsLoading(false)
      })
    return () => {
      active = false
    }
  }, [code])

  useEffect(() => {
    if (!waitingCode || showCompleted) return undefined

    let active = true
    const checkStatus = async () => {
      try {
        const session = await fetchSessionDomains(waitingCode)
        if (!active) return
        if (['CLOSED', 'EXPIRED', 'COMPLETED', 'REPLACED'].includes(session?.sessionStatus)) {
          setShowCompleted(true)
          setWaitingCode('')
        }
      } catch {
        // Keep waiting during temporary network/API errors.
      }
    }

    checkStatus()
    const intervalId = setInterval(checkStatus, 2000)
    return () => {
      active = false
      clearInterval(intervalId)
    }
  }, [waitingCode, showCompleted])

  function handleCodeChange(event) {
    const digitsOnly = event.target.value.replace(/\D/g, '').slice(0, 6)
    setCode(digitsOnly)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFeedback(null)

    const trimmedName = name.trim()
    if (!trimmedName) {
      setFeedback({ type: 'error', text: 'Please enter your name.' })
      return
    }
    if (!domain) {
      setFeedback({ type: 'error', text: 'Please select your domain.' })
      return
    }
    if (code.length !== 6) {
      setFeedback({ type: 'error', text: 'Please enter the 6-digit attendance code.' })
      return
    }

    setSubmitting(true)
    try {
      const result = await submitStudentAttendance({
        studentName: trimmedName,
        studentDomain: domain,
        attendanceCode: code,
      })
      setFeedback({
        type: 'success',
        text: `Attendance recorded for ${result.studentName} (${result.studentDomain}).`,
      })
      setWaitingCode(code)
      setCode('')
      setDomain('')
      setDomains([])
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error.message || 'Unable to submit attendance. Please try again.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  const codeSlots = Array.from({ length: 6 }, (_, index) => code[index] || '')

  return (
    <main className="student-shell">
      <div className="student-container">
        <AppHeader title="Student" onBack={() => onNavigate('/home')} />

        {waitingCode ? (
          <section className="card heartbeat-card" aria-live="polite">
            <div className="heartbeat-icon" aria-hidden="true">
              <svg viewBox="0 0 120 120" role="img">
                <path className="heartbeat-heart" d="M60 98S20 72 20 42c0-14 10-24 24-24 8 0 14 4 16 10 2-6 8-10 16-10 14 0 24 10 24 24 0 30-40 56-40 56z" />
                <path className="heartbeat-line" d="M17 62h18l8-15 12 30 11-24 9 9h28" />
              </svg>
            </div>
            <h2>Attendance recorded</h2>
            <p>Please wait while the staff timer is running.</p>
          </section>
        ) : (
        <form className="card student-card" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="student-name">Name</label>
            <input
              id="student-name"
              type="text"
              className="input"
              placeholder="Enter your name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={100}
              autoComplete="name"
            />
          </div>

          <div className="field">
            <label htmlFor="attendance-code">Code</label>
            <div className="code-box-wrapper">
              <div className="code-box-slots" aria-hidden="true">
                {codeSlots.map((digit, index) => (
                  <span
                    key={index}
                    className={`code-slot-char${digit ? '' : ' empty'}`}
                  >
                    {digit || '–'}
                  </span>
                ))}
              </div>
              <input
                id="attendance-code"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="one-time-code"
                aria-label="6-digit attendance code"
                className="code-box-input"
                value={code}
                onChange={handleCodeChange}
                maxLength={6}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="student-domain">Domain</label>
            <select
              id="student-domain"
              className="select"
              value={domain}
              onChange={(event) => setDomain(event.target.value)}
              disabled={domainsLoading || domains.length === 0}
            >
              {domainsLoading ? (
                <option value="">Loading domains...</option>
              ) : domains.length === 0 ? (
                <option value="">Enter code to load domains</option>
              ) : (
                <>
                  <option value="">Select a domain</option>
                  {domains.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </>
              )}
            </select>
          </div>

          {feedback && (
            <div
              className={`alert ${feedback.type === 'success' ? 'alert-success' : 'alert-error'}`}
              role="status"
            >
              {feedback.type === 'success' && <span className="success-icon" aria-hidden="true">&#10003;</span>}
              <span>{feedback.text}</span>
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={submitting}
          >
            {submitting ? (
              <>
                <span className="spinner" aria-hidden="true"></span>
                Submitting...
              </>
            ) : 'Submit'}
          </button>
        </form>
        )}

        {showCompleted && (
          <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="attendance-complete-title">
            <div className="modal-card completion-modal">
              <div className="completion-check" aria-hidden="true">&#10003;</div>
              <h2 id="attendance-complete-title" className="modal-title">Attendance complete</h2>
              <p className="modal-body">The staff timer has ended. Thank you for submitting your attendance.</p>
              <button
                type="button"
                className="btn btn-primary btn-full"
                onClick={() => {
                  setShowCompleted(false)
                  setWaitingCode('')
                  setFeedback(null)
                  setName('')
                  setDomain('')
                  setCode('')
                  setDomains([])
                }}
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
