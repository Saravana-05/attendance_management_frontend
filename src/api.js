const BASE_URL = 'http://localhost:8000'

// ── Employees ──────────────────────────────────────────────────────────────

export async function addEmployee({ name, photo, encoding }) {
  const res = await fetch(`${BASE_URL}/employees`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, photo, encoding }),
  })
  return res.json()
}

export async function deleteEmployee(id) {
  const res = await fetch(`${BASE_URL}/employees/${id}`, { method: 'DELETE' })
  if (!res.ok && res.status !== 204 && res.status !== 404) {
    const text = await res.text().catch(() => '')
    throw new Error(text || `Delete failed with status ${res.status}`)
  }
  return true
}

// ── Attendance ─────────────────────────────────────────────────────────────

export async function recordLogin(employeeId, employeeName, loginPhoto = null) {
  const res = await fetch(`${BASE_URL}/attendance`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ employeeId, employeeName, loginPhoto }),
  })
  return res.json()
}

export async function recordLogout(attendanceId, logoutPhoto = null) {
  const res = await fetch(`${BASE_URL}/attendance/logout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ attendanceId, logoutPhoto }),
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.detail || `Logout failed with status ${res.status}`)
  }
  return res.json()
}

export async function deleteAttendanceRecord(id) {
  await fetch(`${BASE_URL}/attendance/${id}`, { method: 'DELETE' })
}

export async function fetchTodayRecord(employeeId) {
  const res = await fetch(`${BASE_URL}/attendance/today/${employeeId}`)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Failed to fetch today record: ${res.status}`)
  return res.json()
}

// ── Breaks ─────────────────────────────────────────────────────────────────

export async function startBreak(attendanceId) {
  const res = await fetch(`${BASE_URL}/attendance/break/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ attendanceId }),
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.detail || `Start break failed with status ${res.status}`)
  }
  return res.json()
}

export async function endBreak(attendanceId) {
  const res = await fetch(`${BASE_URL}/attendance/break/end`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ attendanceId }),
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.detail || `End break failed with status ${res.status}`)
  }
  return res.json()
}

// ── Daily Summary ──────────────────────────────────────────────────────────

export async function fetchDailySummary(dateStr) {
  const res = await fetch(`${BASE_URL}/attendance/daily?date=${encodeURIComponent(dateStr)}`)
  if (!res.ok) throw new Error(`Failed to fetch daily summary: ${res.status}`)
  return res.json()
}

// ── Weekly Hours ───────────────────────────────────────────────────────────

export async function fetchWeeklyHours(weekStartDate) {
  const param = weekStartDate ? `?week_start=${encodeURIComponent(weekStartDate)}` : ''
  const res = await fetch(`${BASE_URL}/attendance/weekly${param}`)
  if (!res.ok) throw new Error(`Failed to fetch weekly hours: ${res.status}`)
  return res.json()
}

// ── Leave ──────────────────────────────────────────────────────────────────

export async function submitLeaveRequest({ employeeId, employeeName, leaveType, fromDate, toDate, reason }) {
  const res = await fetch(`${BASE_URL}/leave`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ employeeId, employeeName, leaveType, fromDate, toDate, reason }),
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.detail || 'Submission failed.')
  }
  return res.json()
}

export async function fetchTodayLeave(employeeId) {
  const today = new Date()
  const ds = new Date(today.getTime() - today.getTimezoneOffset() * 60000)
    .toISOString().split('T')[0]
  const res = await fetch(`${BASE_URL}/leave/check?employeeId=${employeeId}&date=${ds}`)
  if (res.status === 404) return null
  if (!res.ok) return null
  return res.json()
}


export async function fetchTodayWithLeave(employeeId) {
  const [rec, leave] = await Promise.all([
    fetchTodayRecord(employeeId).catch(() => null),
    fetchTodayLeave(employeeId).catch(() => null),
  ])
  if (!rec && !leave) return null
  return { ...(rec ?? {}), onLeave: !!leave }
}