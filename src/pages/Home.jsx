import AppHeader from '../design/AppHeader'
import AppFooter from '../design/AppFooter'
import '../design/home.css'

export default function Home({ onNavigate }) {
  return (
    <main className="home-shell">
      <div className="home-container">
        <AppHeader onBack={null} />
        <section className="card home-hero">
          <span className="home-badge">Attendance Management System</span>
          <h1>Fast, simple, and reliable attendance</h1>
          <p className="home-description">
            AMS helps staff generate secure attendance codes and helps students submit
            attendance quickly using their name, domain, and active session code.
          </p>

          <div className="home-actions">
            <button
              type="button"
              className="btn btn-primary home-action-button"
              onClick={() => onNavigate('/staff')}
            >
              Staff
            </button>
            <button
              type="button"
              className="btn btn-outline home-action-button"
              onClick={() => onNavigate('/student')}
            >
              Student
            </button>
          </div>
        </section>

        <section className="home-features" aria-label="Attendance system features">
          <article className="card home-feature">
            <span className="home-feature-number">01</span>
            <h2>Generate secure codes</h2>
            <p>Staff create time-limited attendance codes with student limits and domains.</p>
          </article>
          <article className="card home-feature">
            <span className="home-feature-number">02</span>
            <h2>Submit attendance</h2>
            <p>Students enter their details and the active code to mark attendance instantly.</p>
          </article>
          <article className="card home-feature">
            <span className="home-feature-number">03</span>
            <h2>Track live sessions</h2>
            <p>Monitor submissions, countdown timers, attendance status, and reports.</p>
          </article>
        </section>
        <AppFooter />
      </div>
    </main>
  )
}