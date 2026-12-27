const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '')

const TOKEN_KEY = 'ams_staff_token'
const PROFILE_KEY = 'ams_staff_profile'

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function getStoredProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function saveAuthSession(loginResponse) {
  if (loginResponse?.token) {
    localStorage.setItem(TOKEN_KEY, loginResponse.token)
  }
  const profile = {
    staffId: loginResponse.staffId,
    name: loginResponse.name,
    email: loginResponse.email,
  }
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
  return profile
}

export function clearAuthSession() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(PROFILE_KEY)
}

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  })

  if (response.status === 204) {
    return null
  }

  let data = null
  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    data = await response.json()
  }

  if (!response.ok) {
    const message = data?.message || data?.error || `Request failed (${response.status})`
    const error = new Error(message)
    error.status = response.status
    throw error
  }

  return data
}

function authHeader(token) {
  return { Authorization: `Bearer ${token}` }
}

export function fetchActiveDomains() {
  return request('/domains', { method: 'GET' })
}

export function fetchSessionDomains(attendanceCode) {
  return request(`/sessions/code/${encodeURIComponent(attendanceCode)}`, { method: 'GET' })
}

export function addDomain(domainName) {
  return request('/domains', {
    method: 'POST',
    body: JSON.stringify({ domainName }),
  })
}

export function submitStudentAttendance({ studentName, studentDomain, attendanceCode }) {
  return request('/attendance/submit', {
    method: 'POST',
    body: JSON.stringify({ studentName, studentDomain, attendanceCode }),
  })
}

export function registerStaff({ name, email, password }) {
  return request('/staff/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  })
}

export function loginStaff({ email, password }) {
  return request('/staff/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export function fetchStaffProfile(token) {
  return request('/staff/me', {
    method: 'GET',
    headers: authHeader(token),
  })
}

export function generateSession(token, expectedStudentCount, domainName, domainNames) {
  return request('/sessions/generate', {
    method: 'POST',
    headers: authHeader(token),
    body: JSON.stringify({
      expectedStudentCount,
      domainName,
      domainNames: Array.isArray(domainNames) ? domainNames : domainName ? [domainName] : [],
    }),
  })
}

export function fetchCurrentSession(token) {
  return request('/sessions/current', {
    method: 'GET',
    headers: authHeader(token),
  })
}

export function closeSession(token, sessionId) {
  return request(`/sessions/${sessionId}/close`, {
    method: 'POST',
    headers: authHeader(token),
  })
}

export function buildSessionStreamUrl(token) {
  return `${API_BASE}/sessions/stream?token=${encodeURIComponent(token)}`
}

export async function downloadSessionReport(token, sessionId, code) {
  const response = await fetch(`${API_BASE}/reports/sessions/${sessionId}/csv`, {
    method: 'GET',
    headers: authHeader(token),
  })

  if (!response.ok) {
    let message = `Failed to download report (${response.status})`
    try {
      const errData = await response.json()
      if (errData?.message) message = errData.message
    } catch {
      // keep default message
    }
    const error = new Error(message)
    error.status = response.status
    throw error
  }

  const blob = await response.blob()
  const disposition = response.headers.get('content-disposition') || ''
  const filenameMatch = disposition.match(/filename="?([^";]+)"?/i)
  const today = new Date().toISOString().slice(0, 10)
  const filename = filenameMatch?.[1] || `attendance-${today}-${code || sessionId}.csv`

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
