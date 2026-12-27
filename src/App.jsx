import { useCallback, useEffect, useState } from 'react'
import {
  clearAuthSession,
  fetchStaffProfile,
  getStoredProfile,
  getStoredToken,
} from './api'
import VantaDesign from './design/vantadesign'
import StaffAuthPage from './pages/StaffAuthPage'
import StaffDashboard from './pages/StaffDashboard'
import StudentPage from './pages/StudentPage'
import Home from './pages/Home'

function normalizePath(pathname) {
  if (pathname === '/' || pathname === '/home' || pathname === '/home/') return '/home'
  if (pathname === '/staff' || pathname === '/staff/') return '/staff'
  if (pathname === '/staff/auth' || pathname === '/staff/login' || pathname === '/staff/signup') {
    return '/staff/auth'
  }
  if (pathname === '/student' || pathname === '/student/') return '/student'
  return '/home'
}

export default function App() {
  const [path, setPath] = useState(() => {
    const normalized = normalizePath(window.location.pathname)
    if (window.location.pathname !== normalized) {
      window.history.replaceState({}, '', normalized)
    }
    return normalized
  })
  const [token, setToken] = useState(() => getStoredToken())
  const [profile, setProfile] = useState(() => getStoredProfile())

  const navigate = useCallback((nextPath) => {
    const normalized = normalizePath(nextPath)
    if (window.location.pathname !== normalized) {
      window.history.pushState({}, '', normalized)
    }
    setPath(normalized)
  }, [])

  useEffect(() => {
    const onPopState = () => setPath(normalizePath(window.location.pathname))
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  // Validate stored staff token quietly on initial mount when visiting staff routes
  useEffect(() => {
    if (!token) return
    let active = true
    fetchStaffProfile(token)
      .then((data) => {
        if (!active || !data) return
        setProfile({ staffId: data.staffId, name: data.name, email: data.email })
      })
      .catch((err) => {
        if (!active) return
        if (err?.status === 401) {
          clearAuthSession()
          setToken(null)
          setProfile(null)
        }
      })
    return () => {
      active = false
    }
  }, [token])

  const handleAuthenticated = useCallback(
    (newToken, newProfile) => {
      setToken(newToken)
      setProfile(newProfile)
      navigate('/staff')
    },
    [navigate]
  )

  const handleSignOut = useCallback(() => {
    clearAuthSession()
    setToken(null)
    setProfile(null)
    navigate('/staff/auth')
  }, [navigate])

  let page = <StudentPage onNavigate={navigate} />

  if (path === '/home') {
    page = <Home onNavigate={navigate} />
  } else if (path === '/staff') {
    page = !token ? (
      <StaffAuthPage onAuthenticated={handleAuthenticated} onNavigate={navigate} />
    ) : (
      <StaffDashboard token={token} profile={profile} onSignOut={handleSignOut} onNavigate={navigate} />
    )
  } else if (path === '/staff/auth') {
    page = token ? (
      <StaffDashboard token={token} profile={profile} onSignOut={handleSignOut} onNavigate={navigate} />
    ) : (
      <StaffAuthPage onAuthenticated={handleAuthenticated} onNavigate={navigate} />
    )
  }

  return (
    <>
      <VantaDesign />
      {page}
    </>
  )
}
