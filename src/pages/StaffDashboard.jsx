import { useCallback, useEffect, useState } from 'react'
import {
  addDomain,
  buildSessionStreamUrl,
  closeSession,
  downloadSessionReport,
  fetchActiveDomains,
  fetchCurrentSession,
  generateSession,
} from '../api'
import AppHeader from '../design/AppHeader'
import '../design/staff.css'

function formatTimer(seconds) {
  const safe = Math.max(0, Math.floor(seconds))
  const mins = Math.floor(safe / 60)
  const secs = safe % 60
  return `${mins}:${String(secs).padStart(2, '0')}`
}

function formatTime(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  })
}

function formatCode(code) {
  if (!code) return '------'
  return String(code).split('').join(' ')
}

function getStatusBadge(status) {
  switch (status) {
    case 'ACTIVE':
      return { label: 'Code active', className: 'status-pill status-active' }
    case 'COMPLETED':
      return { label: 'Completed', className: 'status-pill status-completed' }
    case 'EXPIRED':
      return { label: 'Expired', className: 'status-pill status-expired' }
    case 'CLOSED':
      return { label: 'Closed', className: 'status-pill status-closed' }
    case 'REPLACED':
      return { label: 'Replaced', className: 'status-pill status-replaced' }
    default:
      return { label: 'No active code', className: 'status-pill status-idle' }
  }
}

export default function StaffDashboard({ token, profile, onSignOut, onNavigate }) {
  const [studentCount, setStudentCount] = useState(24)
  const [domainName, setDomainName] = useState('')
  const [selectedDomains, setSelectedDomains] = useState([])
  const [domains, setDomains] = useState([])
  const [domainsLoading, setDomainsLoading] = useState(true)
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [endingTimer, setEndingTimer] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [reportDownloadedForSessionId, setReportDownloadedForSessionId] = useState(null)
  const [pendingAction, setPendingAction] = useState(null) // 'refresh' | 'signout' | null
  const [error, setError] = useState('')
  const [nowMs, setNowMs] = useState(() => Date.now())

  const handleUnauthorized = useCallback(
    (err) => {
      if (err?.status === 401) {
        onSignOut()
        return true
      }
      return false
    },
    [onSignOut]
  )

  const reloadSession = useCallback(async () => {
    setLoading(true)
    try {
      const data = await fetchCurrentSession(token)
      setSession(data)
      if (!data) {
        setSelectedDomains([])
      }
      if (data?.expectedStudentCount) {
        setStudentCount(data.expectedStudentCount)
      }
      setNowMs(Date.now())
      setError('')
    } catch (err) {
      if (!handleUnauthorized(err)) {
        setError(err.message || 'Unable to load current session.')
      }
    } finally {
      setLoading(false)
    }
  }, [token, handleUnauthorized])

  useEffect(() => {
    let active = true
    fetchCurrentSession(token)
      .then((data) => {
        if (!active) return
        setSession(data)
        if (!data) {
          setSelectedDomains([])
        }
        if (data?.expectedStudentCount) {
          setStudentCount(data.expectedStudentCount)
        }
        setSelectedDomains(Array.isArray(data?.domainNames)
          ? data.domainNames
          : data?.domainName ? [data.domainName] : [])
        setSelectedDomains(Array.isArray(data?.domainNames)
          ? data.domainNames
          : data?.domainName ? [data.domainName] : [])
        setError('')
      })
      .catch((err) => {
        if (!active) return
        if (!handleUnauthorized(err)) {
          setError(err.message || 'Unable to load current session.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [token, handleUnauthorized])

  useEffect(() => {
    let active = true
    fetchActiveDomains()
      .then((list) => {
        if (active) setDomains(Array.isArray(list) ? list : [])
      })
      .catch(() => {
        if (active) setDomains([])
      })
      .finally(() => {
        if (active) setDomainsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  // Real-time SSE updates
  useEffect(() => {
    if (!token) return undefined
    const source = new EventSource(buildSessionStreamUrl(token))

    source.addEventListener('session-update', (event) => {
      try {
        const payload = JSON.parse(event.data)
        if (payload && payload.sessionId) {
          setSession(payload)
          setSelectedDomains(Array.isArray(payload?.domainNames)
            ? payload.domainNames
            : payload?.domainName ? [payload.domainName] : [])
          setNowMs(Date.now())
          setError('')
        }
      } catch {
        // ignore malformed event payload
      }
    })

    return () => {
      source.close()
    }
  }, [token])

  const isSessionActive = session?.sessionStatus === 'ACTIVE'
  const sessionExpiresAt = session?.expiresAt || null

  // Fallback polling while session is active
  useEffect(() => {
    if (!isSessionActive) return undefined
    const intervalId = setInterval(() => {
      fetchCurrentSession(token)
        .then((data) => {
          if (data) setSession(data)
        })
        .catch(() => {
          // SSE/next poll will recover
        })
    }, 5000)
    return () => clearInterval(intervalId)
  }, [isSessionActive, token])

  // Live 1-second clock tick for countdown timer
  useEffect(() => {
    if (!isSessionActive || !sessionExpiresAt) return undefined
    const timerId = setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    return () => clearInterval(timerId)
  }, [isSessionActive, sessionExpiresAt])

  // Warn before browser tab refresh/close if there is an active/un-downloaded session
  const needsReportPrompt =
    Boolean(session?.sessionId) && reportDownloadedForSessionId !== session.sessionId

  useEffect(() => {
    if (!needsReportPrompt) return undefined
    const handleBeforeUnload = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [needsReportPrompt])

  const remainingSeconds =
    isSessionActive && sessionExpiresAt
      ? Math.max(0, Math.ceil((new Date(sessionExpiresAt).getTime() - nowMs) / 1000))
      : 0

  function adjustCount(delta) {
    setStudentCount((prev) => {
      const next = (Number(prev) || 1) + delta
      return Math.min(500, Math.max(1, next))
    })
  }

  function handleCountInput(event) {
    const raw = event.target.value
    if (raw === '') {
      setStudentCount('')
      return
    }
    const parsed = parseInt(raw, 10)
    if (!Number.isNaN(parsed)) {
      setStudentCount(Math.min(500, Math.max(1, parsed)))
    }
  }

  async function handleGenerateCode() {
    setError('')
    const count = parseInt(studentCount, 10)
    const domainsToGenerate = [...selectedDomains]
    if (domainName.trim()) {
      const customDomain = domainName.trim()
      if (!domainsToGenerate.some((item) => item.toLowerCase() === customDomain.toLowerCase())) {
        domainsToGenerate.push(customDomain)
      }
    }
    if (Number.isNaN(count) || count <= 0) {
      setError('Student count must be at least 1.')
      return
    }
    if (domainsToGenerate.length === 0) {
      setError('Domain is required.')
      return
    }

    setGenerating(true)
    try {
      const created = await generateSession(token, count, domainsToGenerate[0], domainsToGenerate)
      setSession(created)
      setReportDownloadedForSessionId(null)
      setNowMs(Date.now())
    } catch (err) {
      if (!handleUnauthorized(err)) {
        setError(err.message || 'Unable to generate a new code.')
      }
    } finally {
      setGenerating(false)
    }
  }

  async function handleEndTimer() {
    if (!session?.sessionId || !isSessionActive) return
    setError('')
    setEndingTimer(true)
    try {
      const closed = await closeSession(token, session.sessionId)
      setSession(closed)
      setNowMs(Date.now())
    } catch (err) {
      if (!handleUnauthorized(err)) {
        setError(err.message || 'Unable to end timer.')
      }
    } finally {
      setEndingTimer(false)
    }
  }

  async function handleDownloadReport() {
    if (!session?.sessionId) return false
    setError('')
    setDownloading(true)
    try {
      await downloadSessionReport(token, session.sessionId, session.attendanceCode)
      setReportDownloadedForSessionId(session.sessionId)
      return true
    } catch (err) {
      if (!handleUnauthorized(err)) {
        setError(err.message || 'Unable to download report.')
      }
      return false
    } finally {
      setDownloading(false)
    }
  }

  function requestRefresh() {
    if (needsReportPrompt) {
      setPendingAction('refresh')
      return
    }
    reloadSession()
  }

  function requestSignOut() {
    if (needsReportPrompt) {
      setPendingAction('signout')
      return
    }
    onSignOut()
  }

  function executePendingAction() {
    const action = pendingAction
    setPendingAction(null)
    if (action === 'refresh') {
      reloadSession()
    } else if (action === 'signout') {
      onSignOut()
    }
  }

  async function handleDownloadAndContinue() {
    const ok = await handleDownloadReport()
    if (ok) {
      executePendingAction()
    }
  }

  const students = Array.isArray(session?.students) ? session.students : []
  const expectedCount = session?.expectedStudentCount || Number(studentCount) || 0
  const totalSlots = Math.max(expectedCount, students.length)
  const badge = getStatusBadge(session?.sessionStatus)

  return (
    <main className="staff-shell">
      <div className="staff-container">
        <AppHeader title="Staff Dashboard" onBack={() => onNavigate?.('/home')} />

        <section className="card staff-toolbar">
          <div className="staff-toolbar-left">
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleGenerateCode}
              disabled={generating}
            >
              {generating ? 'Generating...' : 'Generate New Code'}
            </button>

            <div className="count-control">
              <span className="count-label">Student count</span>
              <button
                type="button"
                className="btn btn-outline btn-icon"
                aria-label="Decrease student count"
                onClick={() => adjustCount(-1)}
              >
                &minus;
              </button>
              <input
                type="number"
                className="count-input"
                aria-label="Expected student count"
                min={1}
                max={500}
                value={studentCount}
                onChange={handleCountInput}
              />
              <button
                type="button"
                className="btn btn-outline btn-icon"
                aria-label="Increase student count"
                onClick={() => adjustCount(1)}
              >
                +
              </button>
            </div>

            <div className="domain-control">
              <label className="count-label" htmlFor="staff-domain">Domain</label>
              <input
                id="staff-domain"
                type="text"
                className="count-input domain-input"
                list="staff-domain-options"
                value={domainName}
                onChange={(event) => setDomainName(event.target.value)}
                placeholder={domainsLoading ? 'Loading domains...' : 'Enter or choose domain'}
                maxLength={100}
              />
              <datalist id="staff-domain-options">
                {domains.map((item) => (
                  <option key={item.domainId} value={item.domainName} />
                ))}
              </datalist>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={async () => {
                  const value = domainName.trim().replace(/\s+/g, ' ')
                  if (!value) return
                  setError('')
                  try {
                    const saved = await addDomain(value)
                    const savedName = saved?.domainName || value
                    setSelectedDomains((current) =>
                      current.some((item) => item.toLowerCase() === savedName.toLowerCase())
                        ? current
                        : [...current, savedName]
                    )
                    setDomains((current) => {
                      if (current.some((item) => item.domainName?.toLowerCase() === savedName.toLowerCase())) {
                        return current
                      }
                      return [...current, saved]
                    })
                    setDomainName('')
                  } catch (err) {
                    setError(err.message || 'Unable to add domain.')
                  }
                }}
              >
                Add
              </button>
              {selectedDomains.length > 0 && (
                <div className="domain-chips" aria-label="Selected domains">
                  {selectedDomains.map((item) => (
                    <span className="domain-chip" key={item}>
                      {item}
                      <button
                        type="button"
                        aria-label={`Remove ${item}`}
                        onClick={() => setSelectedDomains((current) =>
                          current.filter((domain) => domain !== item)
                        )}
                      >
                        &times;
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="staff-toolbar-right">
            {profile?.name && <span className="staff-user-name">{profile.name}</span>}
            <button
              type="button"
              className="btn btn-outline"
              onClick={requestRefresh}
              disabled={loading}
            >
              Refresh
            </button>
            <button type="button" className="btn btn-outline" onClick={requestSignOut}>
              Sign out
            </button>
          </div>
        </section>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <section className="card session-card">
          {loading ? (
            <div className="empty-state">
              <p>Loading attendance session...</p>
            </div>
          ) : !session ? (
            <div className="empty-state">
              <h3>No attendance session yet</h3>
              <p>Set the expected student count and click &ldquo;Generate New Code&rdquo; to start.</p>
            </div>
          ) : (
            <>
              <div className="session-header">
                <div className="session-header-left">
                  <span className={badge.className}>{badge.label}</span>
                  <div className="session-code-display" aria-label={`Attendance code ${session.attendanceCode}`}>
                    {formatCode(session.attendanceCode)}
                  </div>
                  <span className="session-timer">
                    Timing: {isSessionActive ? formatTimer(remainingSeconds) : '0:00'}
                  </span>
                  {isSessionActive && (
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-sm"
                      onClick={handleEndTimer}
                      disabled={endingTimer}
                    >
                      {endingTimer ? 'Ending...' : 'End Timer'}
                    </button>
                  )}
                </div>

                <div className="session-header-right">
                  <span className="present-counter">
                    <strong>{students.length}</strong> / {session.expectedStudentCount} present
                  </span>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={handleDownloadReport}
                    disabled={downloading}
                  >
                    {downloading ? 'Downloading...' : 'Download Report'}
                  </button>
                </div>
              </div>

              <div className="attendance-grid">
                {Array.from({ length: totalSlots }, (_, index) => {
                  const student = students[index]
                  if (student) {
                    return (
                      <div
                        key={student.attendanceId || index}
                        className="slot-tile slot-filled"
                        title={`${student.studentName} — ${student.studentDomain}`}
                      >
                        <span className="slot-student-name">{student.studentName}</span>
                        <span className="slot-student-time">{formatTime(student.attendanceTime)}</span>
                      </div>
                    )
                  }
                  return (
                    <div key={`empty-${index}`} className="slot-tile slot-empty">
                      <span className="slot-number">{index + 1}</span>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </section>
      </div>

      {pendingAction && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="report-hint-title">
          <div className="modal-card">
            <h2 id="report-hint-title" className="modal-title">
              Download attendance report?
            </h2>
            <p className="modal-body">
              Hint: You haven&apos;t downloaded the CSV report for code{' '}
              <strong>{session?.attendanceCode}</strong> ({students.length} /{' '}
              {session?.expectedStudentCount} present). Would you like to download the report before{' '}
              {pendingAction === 'refresh' ? 'refreshing the page' : 'signing out'}?
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setPendingAction(null)}
                disabled={downloading}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-outline"
                onClick={executePendingAction}
                disabled={downloading}
              >
                {pendingAction === 'refresh' ? 'Refresh Anyway' : 'Sign out Anyway'}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleDownloadAndContinue}
                disabled={downloading}
              >
                {downloading
                  ? 'Downloading...'
                  : pendingAction === 'refresh'
                    ? 'Download & Refresh'
                    : 'Download & Sign out'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
