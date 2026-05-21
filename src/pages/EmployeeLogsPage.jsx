import React, { useState, useEffect } from 'react'
import { useAuth } from '../auth'
import DailyView from '../components/DailyView'
import WeeklyView from '../components/WeeklyView'
import { fetchDailySummary, fetchWeeklyHours } from '../api'

// ── Helpers ───────────────────────────────────────────────────────────────────
function toYMD(d) {
  if (!d || !(d instanceof Date) || isNaN(d)) return ''
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
  return local.toISOString().split('T')[0]
}

function getWeekMonday(d = new Date()) {
  const day = new Date(d)
  const diff = (day.getDay() + 6) % 7 // Mon = 0
  day.setDate(day.getDate() - diff)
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

// ── Shared UI Primitives ──────────────────────────────────────────────────────
function GlassCard({ children, highlight }) {
  return (
    <div style={{
      background: highlight ? 'rgba(0,212,255,0.03)' : 'rgba(255,255,255,0.02)',
      border: `1px solid ${highlight ? 'rgba(0,212,255,0.15)' : 'rgba(255,255,255,0.08)'}`,
      borderRadius: '0.875rem',
      padding: '1.25rem',
    }}>
      {children}
    </div>
  )
}

function NavBtn({ onClick, disabled, ghost, children }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        padding: '0.35rem 0.75rem',
        background: ghost ? 'rgba(0,212,255,0.08)' : 'rgba(255,255,255,0.05)',
        border: `1px solid ${ghost ? 'rgba(0,212,255,0.2)' : 'rgba(255,255,255,0.1)'}`,
        borderRadius: '0.5rem',
        color: ghost ? 'var(--c-accent, #00d4ff)' : disabled ? 'var(--c-text3, #555)' : 'var(--c-text2, #aaa)',
        cursor: disabled ? 'not-allowed' : 'pointer',
        fontSize: '0.78rem',
        fontFamily: "'DM Sans', sans-serif",
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.3rem',
        opacity: disabled ? 0.5 : 1,
        transition: 'all 0.15s ease',
      }}
    >
      {children}
    </button>
  )
}

function WorkerAvatar({ name }) {
  const initials = (name ?? '?')
    .split(' ')
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() ?? '')
    .join('')
  const hue = (name ?? '').split('').reduce((acc, c) => acc + c.charCodeAt(0), 0) % 360
  return (
    <div style={{
      width: 28, height: 28, borderRadius: '50%',
      background: `hsl(${hue},55%,38%)`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: '0.6rem', fontWeight: 700, color: '#fff',
      flexShrink: 0, letterSpacing: '0.03em',
    }}>
      {initials}
    </div>
  )
}

// ── Tabs config ───────────────────────────────────────────────────────────────
const TABS = [
  {
    id: 'daily',
    label: 'Daily View',
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="4" width="18" height="18" rx="2"/>
        <line x1="3" y1="10" x2="21" y2="10"/>
        <line x1="8" y1="2" x2="8" y2="6"/>
        <line x1="16" y1="2" x2="16" y2="6"/>
      </svg>
    ),
  },
  {
    id: 'weekly',
    label: 'Weekly View',
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="4" width="18" height="18" rx="2"/>
        <line x1="3" y1="10" x2="21" y2="10"/>
        <line x1="8" y1="2" x2="8" y2="6"/>
        <line x1="16" y1="2" x2="16" y2="6"/>
        <line x1="7" y1="14" x2="7" y2="18"/>
        <line x1="12" y1="14" x2="12" y2="18"/>
        <line x1="17" y1="14" x2="17" y2="18"/>
      </svg>
    ),
  },
]

// ── Page ──────────────────────────────────────────────────────────────────────
export default function EmployeeLogsPage() {
  const { user } = useAuth()
  const empId = user?.id ? Number(user.id) : null

  const [activeTab, setActiveTab] = useState('daily')

  // ── Daily state ───────────────────────────────────────────────────────────
  const [selectedDate, setSelectedDate] = useState(() => new Date())
  const [records, setRecords]           = useState([])
  const [dailyLoading, setDailyLoading] = useState(false)
  const [dailyError, setDailyError]     = useState(null)

  useEffect(() => {
    if (activeTab !== 'daily') return
    if (!empId) return
    const dateStr = toYMD(selectedDate)
    if (!dateStr) return

    setDailyLoading(true)
    setDailyError(null)

    fetchDailySummary(dateStr)
      .then(data => {
        setRecords(Array.isArray(data) ? data.filter(r => r.employeeId === empId) : [])
        setDailyLoading(false)
      })
      .catch(err => {
        setDailyError(err.message ?? 'Failed to load records')
        setDailyLoading(false)
      })
  }, [empId, selectedDate, activeTab])

  // ── Weekly state ──────────────────────────────────────────────────────────
  const [weekMonday, setWeekMonday]       = useState(() => getWeekMonday())
  const [weekEmployees, setWeekEmployees] = useState([])
  const [weekDates, setWeekDates]         = useState(() => getWeekDates(getWeekMonday()))
  const [weeklyLoading, setWeeklyLoading] = useState(false)
  const [weeklyError, setWeeklyError]     = useState(null)

  useEffect(() => {
    if (activeTab !== 'weekly') return
    if (!empId) return

    const mondayStr = toYMD(weekMonday)
    const dates     = getWeekDates(weekMonday)
    setWeekDates(dates)
    setWeeklyLoading(true)
    setWeeklyError(null)

    fetchWeeklyHours(mondayStr)
      .then(data => {
        const all = Array.isArray(data?.employees) ? data.employees : []
        setWeekEmployees(all.filter(e => e.employeeId === empId))
        setWeeklyLoading(false)
      })
      .catch(err => {
        setWeeklyError(err.message ?? 'Failed to load weekly data')
        setWeeklyLoading(false)
      })
  }, [empId, weekMonday, activeTab])

  // ── Week navigation ───────────────────────────────────────────────────────
  function shiftWeek(delta) {
    setWeekMonday(prev => {
      const d = new Date(prev)
      d.setDate(d.getDate() + delta * 7)
      return d
    })
  }

  const isCurrentWeek = toYMD(weekMonday) === toYMD(getWeekMonday())

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '2rem 1.5rem' }}>

      {/* Header + Tab switcher row */}
      <div style={{
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: '1rem',
        flexWrap: 'wrap',
        marginBottom: '1.5rem',
      }}>

        {/* Left: header text */}
        <div>
          <p style={{
            fontFamily: "'Space Mono', monospace",
            fontSize: '0.62rem',
            color: 'var(--c-text3, #666)',
            textTransform: 'uppercase',
            letterSpacing: '0.12em',
            marginBottom: '0.375rem',
          }}>
            My Attendance
          </p>
          <h1 style={{
            fontFamily: "'Syne', sans-serif",
            fontSize: '1.75rem',
            fontWeight: 800,
            color: 'var(--c-text, #fff)',
            letterSpacing: '-0.03em',
          }}>
            My Logs
          </h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--c-text2, #aaa)', marginTop: '0.25rem' }}>
            Your personal attendance history
          </p>
        </div>

        {/* Right: Tab switcher */}
        <div style={{
          display: 'inline-flex',
          gap: '0.25rem',
          background: 'rgba(255,255,255,0.04)',
          border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: '0.75rem',
          padding: '0.3rem',
          alignSelf: 'center',
        }}>
          {TABS.map(tab => {
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.45rem 1rem',
                  borderRadius: '0.5rem',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: '0.8rem',
                  fontWeight: isActive ? 700 : 500,
                  fontFamily: "'DM Sans', sans-serif",
                  color: isActive ? 'var(--c-accent, #00d4ff)' : 'var(--c-text3, #888)',
                  background: isActive ? 'rgba(0,212,255,0.1)' : 'transparent',
                  boxShadow: isActive ? 'inset 0 0 0 1px rgba(0,212,255,0.25)' : 'none',
                  transition: 'all 0.18s ease',
                }}
              >
                <span style={{ opacity: isActive ? 1 : 0.6 }}>{tab.icon}</span>
                {tab.label}
              </button>
            )
          })}
        </div>

      </div>

      {/* Daily view */}
      {activeTab === 'daily' && (
        <DailyView
          empId={empId}
          records={records}
          loading={dailyLoading}
          error={dailyError}
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
          GlassCard={GlassCard}
          NavBtn={NavBtn}
          WorkerAvatar={WorkerAvatar}
        />
      )}

      {/* Weekly view */}
      {activeTab === 'weekly' && (
        <>
          {/* Week navigation */}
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
            empId={empId}
            employees={weekEmployees}
            weekDates={weekDates}
            loading={weeklyLoading}
            error={weeklyError}
            GlassCard={GlassCard}
            NavBtn={NavBtn}
            WorkerAvatar={WorkerAvatar}
          />
        </>
      )}

    </div>
  )
}