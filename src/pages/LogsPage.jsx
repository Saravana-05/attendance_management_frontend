import { useState, useEffect } from 'react'
import DailyView from '../components/DailyView'
import WeeklyView from '../components/WeeklyView'
import { fetchDailySummary, fetchWeeklyHours } from '../api'

const BASE_URL = 'http://localhost:8000'

async function fetchAllEmployees() {
  const res = await fetch(`${BASE_URL}/employees`)
  if (!res.ok) return []
  return res.json()
}

// ── Helpers ───────────────────────────────────────────────────────────────────
export function toYMD(d) {
  if (!d || !(d instanceof Date) || isNaN(d)) return ''
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
  return local.toISOString().split('T')[0]
}

function getWeekMonday(d = new Date()) {
  const day = new Date(d)
  day.setDate(day.getDate() - (day.getDay() + 6) % 7)
  day.setHours(0, 0, 0, 0)
  return day
}

function getWeekDates(monday) {
  return Array.from({ length: 5 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(d.getDate() + i)
    return toYMD(d)
  })
}

// Inject absent rows for every employee that has no attendance record that day.
// The backend already sets onLeave:true on absent rows where applicable, so we
// only need to handle the truly absent (no-leave) case here as a fallback for
// any employees missing entirely from the response.
function fillAbsentDaily(records, allEmployees) {
  const present = new Set(records.map(r => String(r.employeeId)))
  const absentRows = allEmployees
    .filter(e => !present.has(String(e.id)))
    .map(e => ({
      id:           `absent-${e.id}`,
      employeeId:   e.id,
      employeeName: e.name,
      loginTime:    null,
      logoutTime:   null,
      breaks:       [],
      onLeave:      false,  // backend handles onLeave; this is the client-side fallback
    }))
  return [...records, ...absentRows]
}

// Inject absent days for every employee missing from weekly data,
// and fill absent day-entries for employees who were absent on specific days.
// Preserves {onLeave:true} sentinels set by the backend — only injects null
// for days that are genuinely missing (not already flagged as leave).
function fillAbsentWeekly(employees, allEmployees, weekDates) {
  const today = toYMD(new Date())

  // Build a map of existing employee data keyed by id
  const empMap = {}
  for (const e of employees) {
    empMap[String(e.employeeId)] = { ...e }
  }

  // Add any employee with zero records this week
  for (const e of allEmployees) {
    if (!empMap[String(e.id)]) {
      empMap[String(e.id)] = {
        employeeId:   e.id,
        employeeName: e.name,
        days:         {},
        totalHours:   0,
      }
    }
  }

  // For each employee, ensure past/today dates that have no entry are marked
  // absent (null). Days already set to {onLeave:true} by the backend are left
  // untouched — the `ds in days` check (not `days[ds]`) preserves falsy nulls
  // that were explicitly set.
  return Object.values(empMap).map(emp => {
    const days = { ...emp.days }
    for (const ds of weekDates) {
      if (!(ds in days) && ds <= today) {
        days[ds] = null   // null = absent — deriveDayStatus in WeeklyView handles this
      }
    }
    return { ...emp, days }
  })
}

// ── Shared UI primitives ──────────────────────────────────────────────────────
function GlassCard({ children, highlight }) {
  return (
    <div style={{
      background: 'rgba(255,255,255,0.03)',
      border: `1px solid ${highlight ? 'rgba(59,130,246,0.4)' : 'var(--c-border,rgba(255,255,255,0.08))'}`,
      borderRadius: '0.75rem', padding: '1.25rem', backdropFilter: 'blur(8px)',
    }}>
      {children}
    </div>
  )
}

function NavBtn({ onClick, disabled, children, ghost }) {
  const [hov, setHov] = useState(false)
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        background: hov ? 'rgba(255,255,255,0.06)' : 'transparent',
        border: '1px solid var(--c-border,rgba(255,255,255,0.1))',
        borderRadius: '0.45rem',
        padding: ghost ? '0.25rem 0.7rem' : '0.3rem 0.55rem',
        cursor: disabled ? 'not-allowed' : 'pointer',
        color: disabled ? 'var(--c-text3,#555)' : 'var(--c-text2,#aaa)',
        opacity: disabled ? 0.5 : 1,
        fontSize: ghost ? '0.68rem' : '0.85rem',
        fontFamily: 'inherit',
        display: 'flex', alignItems: 'center', gap: 4,
        transition: 'background 0.15s',
      }}>
      {children}
    </button>
  )
}

function WorkerAvatar({ name }) {
  const initials = (name ?? '?').split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase()
  return (
    <div style={{
      width: 28, height: 28, borderRadius: '50%',
      background: 'rgba(59,130,246,0.15)',
      border: '1px solid rgba(59,130,246,0.25)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: '0.62rem', fontWeight: 700,
      color: 'var(--color-primary,#3b82f6)', flexShrink: 0,
    }}>{initials}</div>
  )
}

// ── LogsPage ──────────────────────────────────────────────────────────────────
export default function LogsPage() {
  const [tab, setTab] = useState('daily')
  const tabs = [
    { key: 'daily',  label: 'Daily'  },
    { key: 'weekly', label: 'Weekly' },
  ]

  const [allEmployees, setAllEmployees] = useState([])

  // Fetch employee list once on mount
  useEffect(() => {
    fetchAllEmployees().then(setAllEmployees).catch(() => {})
  }, [])

  // ── Daily state ─────────────────────────────────────────────────────────────
  const [selectedDate, setSelectedDate] = useState(() => new Date())
  const [records, setRecords]           = useState([])
  const [dailyLoading, setDailyLoading] = useState(false)
  const [dailyError, setDailyError]     = useState(null)

  useEffect(() => {
    if (tab !== 'daily') return
    const dateStr = toYMD(selectedDate)
    if (!dateStr) return

    setDailyLoading(true)
    setDailyError(null)

    fetchDailySummary(dateStr)
      .then(data => {
        // Backend returns onLeave:true on absent rows where applicable.
        // fillAbsentDaily handles any employees missing entirely from the response.
        const raw = Array.isArray(data) ? data : []
        setRecords(fillAbsentDaily(raw, allEmployees))
        setDailyLoading(false)
      })
      .catch(err => {
        setDailyError(err.message ?? 'Failed to load records')
        setDailyLoading(false)
      })
  }, [selectedDate, tab, allEmployees])

  // ── Weekly state ────────────────────────────────────────────────────────────
  const [weekMonday, setWeekMonday]       = useState(() => getWeekMonday())
  const [weekDates, setWeekDates]         = useState(() => getWeekDates(getWeekMonday()))
  const [weekEmployees, setWeekEmployees] = useState([])
  const [weeklyLoading, setWeeklyLoading] = useState(false)
  const [weeklyError, setWeeklyError]     = useState(null)

  useEffect(() => {
    if (tab !== 'weekly') return
    const mondayStr = toYMD(weekMonday)
    const dates = getWeekDates(weekMonday)
    setWeekDates(dates)
    setWeeklyLoading(true)
    setWeeklyError(null)

    fetchWeeklyHours(mondayStr)
      .then(data => {
        const raw = Array.isArray(data?.employees) ? data.employees : []
        setWeekEmployees(fillAbsentWeekly(raw, allEmployees, dates))
        setWeeklyLoading(false)
      })
      .catch(err => {
        setWeeklyError(err.message ?? 'Failed to load weekly data')
        setWeeklyLoading(false)
      })
  }, [weekMonday, tab, allEmployees])

  function shiftWeek(delta) {
    setWeekMonday(prev => {
      const d = new Date(prev)
      d.setDate(d.getDate() + delta * 7)
      return d
    })
  }

  const isCurrentWeek = toYMD(weekMonday) === toYMD(getWeekMonday())
  const sharedProps = { GlassCard, NavBtn, WorkerAvatar }

  return (
    <div style={{ maxWidth: 1280, margin: '0 auto', padding: '2rem 1.5rem' }}>

      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between',
        marginBottom: '1.75rem', flexWrap: 'wrap', gap: '1rem',
      }}>
        <div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: 'var(--c-text,#fff)', letterSpacing: '-0.01em' }}>
            Records
          </h2>
          <p style={{ fontSize: '0.75rem', color: 'var(--c-text3,#666)', marginTop: '0.2rem' }}>
            Attendance history &amp; logs
          </p>
        </div>

        {/* Tab switcher */}
        <div style={{
          display: 'flex',
          border: '1px solid var(--c-border,rgba(255,255,255,0.1))',
          borderRadius: '0.5rem', overflow: 'hidden',
        }}>
          {tabs.map((t, idx) => (
            <button key={t.key} onClick={() => setTab(t.key)} style={{
              padding: '0.5rem 1.25rem', fontSize: '0.82rem', fontFamily: 'inherit',
              fontWeight: tab === t.key ? 600 : 400,
              color: tab === t.key ? 'var(--c-accent,#3b82f6)' : 'var(--c-text2,#aaa)',
              background: tab === t.key ? 'rgba(59,130,246,0.08)' : 'transparent',
              border: 'none',
              borderRight: idx === 0 ? '1px solid var(--c-border,rgba(255,255,255,0.1))' : 'none',
              cursor: 'pointer', transition: 'all 0.15s',
            }}>{t.label}</button>
          ))}
        </div>
      </div>

      {/* Daily view */}
      {tab === 'daily' && (
        <DailyView
          {...sharedProps}
          records={records}
          loading={dailyLoading}
          error={dailyError}
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
        />
      )}

      {/* Weekly view */}
      {tab === 'weekly' && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
            <NavBtn onClick={() => shiftWeek(-1)}>← Prev</NavBtn>
            <NavBtn ghost disabled={isCurrentWeek} onClick={() => setWeekMonday(getWeekMonday())}>
              This Week
            </NavBtn>
            <NavBtn disabled={isCurrentWeek} onClick={() => shiftWeek(1)}>Next →</NavBtn>
            <span style={{ fontSize: '0.78rem', color: 'var(--c-text2,#aaa)', marginLeft: '0.5rem' }}>
              {weekDates[0]} – {weekDates[4]}
            </span>
          </div>

          <WeeklyView
            {...sharedProps}
            employees={weekEmployees}
            weekDates={weekDates}
            loading={weeklyLoading}
            error={weeklyError}
          />
        </>
      )}

    </div>
  )
}