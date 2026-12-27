import { useState } from 'react'
import { loginStaff, registerStaff, saveAuthSession } from '../api'
import AppHeader from '../design/AppHeader'
import '../design/staff.css'

export default function StaffAuthPage({ onAuthenticated, onNavigate }) {
  const [mode, setMode] = useState('signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  function switchMode(nextMode) {
    setMode(nextMode)
    setError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (mode === 'signup' && !name.trim()) {
      setError('Please enter your name.')
      return
    }
    if (!email.trim()) {
      setError('Please enter your email address.')
      return
    }
    if (!password) {
      setError('Please enter your password.')
      return
    }
    if (mode === 'signup' && password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }

    setSubmitting(true)
    try {
      const response =
        mode === 'signup'
          ? await registerStaff({ name: name.trim(), email: email.trim(), password })
          : await loginStaff({ email: email.trim(), password })

      const profile = saveAuthSession(response)
      onAuthenticated(response.token, profile)
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="student-shell">
      <div className="student-container">
        <AppHeader title="Staff Access" onBack={() => onNavigate('/home')} />

        <section className="card student-card">
          <div className="auth-tabs" role="tablist" aria-label="Staff authentication mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              className={`auth-tab${mode === 'signin' ? ' active' : ''}`}
              onClick={() => switchMode('signin')}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              className={`auth-tab${mode === 'signup' ? ' active' : ''}`}
              onClick={() => switchMode('signup')}
            >
              Sign up
            </button>
          </div>

          <form onSubmit={handleSubmit} className="student-card" style={{ padding: 0, border: 'none', boxShadow: 'none' }} noValidate>
            {mode === 'signup' && (
              <div className="field">
                <label htmlFor="staff-name">Full Name</label>
                <input
                  id="staff-name"
                  type="text"
                  className="input"
                  placeholder="Enter your full name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={100}
                  autoComplete="name"
                />
              </div>
            )}

            <div className="field">
              <label htmlFor="staff-email">Email</label>
              <input
                id="staff-email"
                type="email"
                className="input"
                placeholder="staff@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                maxLength={150}
                autoComplete="email"
              />
            </div>

            <div className="field">
              <label htmlFor="staff-password">Password</label>
              <input
                id="staff-password"
                type="password"
                className="input"
                placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              />
            </div>

            {error && (
              <div className="alert alert-error" role="alert">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="btn btn-primary btn-full"
              disabled={submitting}
            >
              {submitting
                ? mode === 'signup'
                  ? 'Creating account...'
                  : 'Signing in...'
                : mode === 'signup'
                  ? 'Sign up'
                  : 'Sign in'}
            </button>
          </form>
        </section>
      </div>
    </main>
  )
}
