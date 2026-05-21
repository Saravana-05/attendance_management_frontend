import React, { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import { useSession } from '../App'
import { fetchDailySummary, fetchWeeklyHours,fetchTodayWithLeave } from '../api'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { getAttendanceState, getActionButtons, statusLabelFor, ActionButtons } from '../components/actionButtons'

function toYMD(d) {
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
  return local.toISOString().split('T')[0]
}

function fmtTime(raw) {
  if (!raw) return '—'
  const s = typeof raw === 'string' ? raw.trim() : String(raw)
  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(s)) {
    const [h, m] = s.split(':')
    return `${h.padStart(2,'0')}:${m}`
  }
  const d = new Date(raw)
  return isNaN(d) ? raw : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

function StatusBadge({ status }) {
  const cfg = {
    Present:    { bg: 'rgba(0,200,150,0.12)', color: '#00c896', border: 'rgba(0,200,150,0.25)', dot: '#00c896' },
    'On Break': { bg: 'rgba(255,179,0,0.12)', color: '#ffb300', border: 'rgba(255,179,0,0.25)', dot: '#ffb300' },
    Done:       { bg: 'rgba(79,110,247,0.12)', color: '#4f6ef7', border: 'rgba(79,110,247,0.25)', dot: '#4f6ef7' },
    Absent:     { bg: 'rgba(255,79,94,0.12)',  color: '#ff4f5e', border: 'rgba(255,79,94,0.25)',  dot: '#ff4f5e' },
  }[status] || { bg: 'rgba(255,255,255,0.05)', color: 'var(--c-text2)', border: 'rgba(255,255,255,0.1)', dot: '#888' }
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.2rem 0.6rem', borderRadius: '999px', background: cfg.bg, border: `1px solid ${cfg.border}`, fontSize: '0.72rem', fontWeight: 600, color: cfg.color }}>
      <span style={{ width: 5, height: 5, borderRadius: '50%', background: cfg.dot, flexShrink: 0 }}/>
      {status}
    </span>
  )
}

export default function EmployeeDashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { startAttendance, startBreakScan } = useSession()

  const now = new Date()
  const today = toYMD(now)
  const empId = user?.id ? Number(user.id) : null

  const [todayRecord, setTodayRecord] = useState(null)
  const [weekData,    setWeekData]    = useState([])
  const [monthStats,  setMonthStats]  = useState({ present: 0, absent: 0, totalHours: 0 })
  const [loading,     setLoading]     = useState(true)

  const refreshToday = useCallback(async () => {
    if (!empId) return
    try { setTodayRecord(await fetchTodayWithLeave(empId)) }
    catch (e) { console.error(e) }
  }, [empId])

  useEffect(() => {
    async function load() {
      setLoading(true)
      try {
        try { setTodayRecord(await fetchTodayWithLeave(empId)) }
        catch { setTodayRecord(null) }

        const weekly = await fetchWeeklyHours()
        const emps = weekly?.employees ?? []
        const myWeek = emps.find(e => String(e.employeeId) === String(empId))

        if (myWeek?.days) {
          const days = Object.entries(myWeek.days).slice(-7).map(([date, entry]) => ({
            date: new Date(date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' }),
            hours: entry?.hoursWorked != null
              ? entry.hoursWorked
              : (entry?.loginTime && entry?.logoutTime
                  ? parseFloat(((new Date(`2000-01-01T${entry.logoutTime || '09:00'}`) - new Date(`2000-01-01T${entry.loginTime}`)) / 3600000).toFixed(1))
                  : 0),
            status: entry?.loginTime ? 'Present' : 'Absent',
          }))
          setWeekData(days)
        }

        const yr = now.getFullYear()
        const mon = now.getMonth()
        let present = 0, absent = 0, hours = 0
        for (let d = 1; d <= now.getDate(); d++) {
          const ds = `${yr}-${String(mon + 1).padStart(2,'0')}-${String(d).padStart(2,'0')}`
          try {
            const data = await fetchDailySummary(ds)
            const recs = Array.isArray(data) ? data : (data?.records ?? [])
            const rec = recs.find(r => String(r.employeeId) === String(empId))
            if (rec?.loginTime) { present++; if (rec.logoutTime) hours += 8 }
            else absent++
          } catch {}
        }
        setMonthStats({ present, absent, totalHours: hours })
      } catch(e) { console.error(e) }
      finally { setLoading(false) }
    }
    if (empId) load()
  }, [empId, today])

  // Re-fetch today's row whenever the tab regains focus
  useEffect(() => {
    const onFocus = () => refreshToday()
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [refreshToday])

  // When a break starts/ends (anywhere), useSSE() writes to IndexedDB
  // and fires 'db-updated'. Re-fetch so the button label flips immediately.
  useEffect(() => {
    const onDbUpdate = () => refreshToday()
    window.addEventListener('db-updated', onDbUpdate)
    return () => window.removeEventListener('db-updated', onDbUpdate)
  }, [refreshToday])

  // ── Midnight rollover — flip back to State 1 automatically ─────────
  const [currentYMD, setCurrentYMD] = useState(today)
  useEffect(() => {
    const next = new Date()
    next.setHours(24, 0, 5, 0)
    const ms = next.getTime() - Date.now()
    const timer = setTimeout(() => {
      setCurrentYMD(toYMD(new Date()))
      setTodayRecord(null)
      refreshToday()
    }, Math.max(ms, 1000))
    return () => clearTimeout(timer)
  }, [currentYMD, refreshToday])

  const currentState = getAttendanceState(todayRecord)
  const statusLabel = statusLabelFor[currentState]
  const attendanceRate = (monthStats.present + monthStats.absent) > 0
    ? Math.round((monthStats.present / (monthStats.present + monthStats.absent)) * 100) : 0

  function goAttendance() { startAttendance(); navigate('/attendance') }
  function goBreak()      { startBreakScan(); navigate('/attendance') }

  const buttons = getActionButtons(currentState, goAttendance, goBreak)

  const cardTint = {
    1: { bg: 'rgba(255,79,94,0.06)',  border: 'rgba(255,79,94,0.2)'  },
    2: { bg: 'rgba(0,200,150,0.06)',  border: 'rgba(0,200,150,0.2)'  },
    3: { bg: 'rgba(255,179,0,0.06)',  border: 'rgba(255,179,0,0.2)'  },
    4: { bg: 'rgba(79,110,247,0.06)', border: 'rgba(79,110,247,0.2)' },
  }[currentState]

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '2rem 1.5rem' }}>
      {/* Header */}
      <div style={{
        marginBottom: '2rem',
        display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between',
        flexWrap: 'wrap', gap: '1rem',
      }}>
        <div>
          <p style={{ fontFamily:"'Space Mono',monospace", fontSize:'0.62rem', color:'var(--c-text3)', textTransform:'uppercase', letterSpacing:'0.12em', marginBottom:'0.375rem' }}>
            My Dashboard
          </p>
          <h1 style={{ fontFamily:"'Syne',sans-serif", fontSize:'1.75rem', fontWeight:800, color:'var(--c-text)', letterSpacing:'-0.03em' }}>
            Welcome back, {user?.name?.split(' ')[0]}
          </h1>
          <p style={{ fontSize:'0.875rem', color:'var(--c-text2)', marginTop:'0.25rem' }}>
            {now.toLocaleDateString('en-GB', { weekday:'long', day:'numeric', month:'long', year:'numeric' })}
          </p>
        </div>

        <div style={{ paddingTop:'0.25rem' }}>
          <ActionButtons buttons={buttons} />
        </div>
      </div>

      {/* Helper note under status card */}
      {currentState === 3 && (
        <p style={{ fontSize:'0.78rem', color:'var(--c-text3)', marginBottom:'1.25rem' }}>
          End your break before logging out.
        </p>
      )}
      {currentState === 4 && (
        <p style={{ fontSize:'0.875rem', color:'#4f6ef7', fontWeight:600, marginBottom:'1.25rem' }}>
          ✓ All done for the day. See you tomorrow!
        </p>
      )}
      {currentState === 5 && (
        <p style={{ fontSize:'0.875rem', color:'#ef4444', fontWeight:600, marginBottom:'1.25rem' }}>
          🏖 You are on leave today.
        </p>
      )}

      {/* Stats grid */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:'1rem', marginBottom:'1.5rem' }} className="emp-stats">
        {[
          { label:'This Month Present', value: loading ? '—' : monthStats.present, color:'var(--c-success)', glow:'#00c896' },
          { label:'This Month Absent',  value: loading ? '—' : monthStats.absent,  color:'var(--c-danger)',  glow:'#ff4f5e' },
          { label:'Attendance Rate',    value: loading ? '—' : `${attendanceRate}%`, color:'var(--c-accent)', glow:'#00d4ff' },
        ].map(({ label, value, color, glow }) => (
          <div key={label} className="card" style={{ padding:'1.25rem', borderColor:`${glow}33` }}>
            <p style={{ fontFamily:"'Space Mono',monospace", fontSize:'0.62rem', color:'var(--c-text3)', textTransform:'uppercase', letterSpacing:'0.1em', marginBottom:'0.75rem' }}>{label}</p>
            <p style={{ fontFamily:"'Syne',sans-serif", fontSize:'2rem', fontWeight:800, color, lineHeight:1 }}>{value}</p>
          </div>
        ))}
      </div>

      {/* Weekly hours chart */}
      <div className="card" style={{ padding:'1.5rem' }}>
        <h2 style={{ fontFamily:"'Syne',sans-serif", fontSize:'1rem', fontWeight:700, color:'var(--c-text)', marginBottom:'0.25rem' }}>
          My Weekly Hours
        </h2>
        <p style={{ fontSize:'0.78rem', color:'var(--c-text2)', marginBottom:'1.25rem' }}>Hours worked this week</p>
        {weekData.length === 0 ? (
          <p style={{ color:'var(--c-text2)', fontSize:'0.875rem', textAlign:'center', padding:'2rem 0' }}>No data yet.</p>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={weekData} barCategoryGap="40%">
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false}/>
              <XAxis dataKey="date" tick={{ fontFamily:"'Space Mono',monospace", fontSize:10, fill:'#3e4560' }} axisLine={false} tickLine={false}/>
              <YAxis tick={{ fontFamily:"'Space Mono',monospace", fontSize:10, fill:'#3e4560' }} axisLine={false} tickLine={false} width={28}/>
              <Tooltip contentStyle={{ background:'var(--c-surface-s)', border:'1px solid var(--c-border2)', borderRadius:'0.5rem', fontSize:'0.75rem' }} cursor={{ fill:'rgba(255,255,255,0.03)' }}/>
              <Bar dataKey="hours" fill="url(#hoursGrad)" radius={[4,4,0,0]}/>
              <defs>
                <linearGradient id="hoursGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--c-accent)" stopOpacity={0.9}/>
                  <stop offset="100%" stopColor="var(--c-accent2)" stopOpacity={0.6}/>
                </linearGradient>
              </defs>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      <style>{`@media(max-width:640px){.emp-stats{grid-template-columns:1fr!important}}`}</style>
    </div>
  )
}