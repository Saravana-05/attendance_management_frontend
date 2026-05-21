// WeeklyView — pure render component, no API calls.
// Props:
//   employees  — array from weeklyData.employees
//   weekDates  — array of 5 date strings ['2025-05-19', ...]
//   loading    — boolean
//   error      — string | null
//   GlassCard, NavBtn, WorkerAvatar — shared UI primitives from parent

function toYMD(d) {
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
  return local.toISOString().split('T')[0]
}
function fmtTime(raw) {
  if (!raw) return '—'
  const s = typeof raw === 'string' ? raw.trim() : String(raw)
  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(s)) { const [h, m] = s.split(':'); return `${h.padStart(2, '0')}:${m}` }
  if (s.includes(' ')) { const parts = s.split(':'); return parts[0] + ':' + parts[1] + ' ' + s.split(' ')[1] }
  const d = new Date(raw); return isNaN(d) ? raw : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}
function fmtHours(h) {
  if (h == null || h === 0) return '—'
  const hrs = Math.floor(h), mins = Math.round((h - hrs) * 60)
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`
}
function rawToMinutes(raw) {
  if (!raw) return null
  const s = typeof raw === 'string' ? raw.trim() : String(raw)
  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(s)) { const [h, m] = s.split(':').map(Number); return h * 60 + m }
  if (s.includes(' ')) {
    const [timePart, ampm] = s.split(' '); let [h, m] = timePart.split(':').map(Number)
    if (ampm === 'PM' && h !== 12) h += 12; if (ampm === 'AM' && h === 12) h = 0; return h * 60 + (m || 0)
  }
  const d = new Date(raw); if (isNaN(d)) return null; return d.getHours() * 60 + d.getMinutes()
}

function deriveDayStatus(entry, dateStr) {
  const today = toYMD(new Date())
  if (dateStr && dateStr > today) return 'Future'
  if (entry && entry.onLeave === true) return 'OnLeave'
  if (entry?.loginTime) return 'Present'
  if (dateStr === today) return 'NotLoggedIn'
  return 'Absent'
}

function getBreakIntervals(entry) {
  if (!entry || !Array.isArray(entry.breaks)) return []
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes()
  const out = []
  for (const b of entry.breaks) {
    const s = rawToMinutes(b.breakStart)
    const e = rawToMinutes(b.breakEnd) ?? nowMin
    if (s != null && e != null && e > s) out.push({ start: s, end: e })
  }
  return out
}
function intervalIsBreak(a, b, breakIntervals) {
  if (!breakIntervals.length) return false
  const len = b - a
  let overlap = 0
  for (const iv of breakIntervals) {
    const lo = Math.max(a, iv.start), hi = Math.min(b, iv.end)
    if (hi > lo) overlap += hi - lo
  }
  return overlap >= len / 2
}

const DAY_SHORT   = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
const TOTAL_HOURS = 8
const HOUR_SLOTS  = [9, 10, 11, 12, 13, 14, 15, 16]

const BREAK_COLOR = '#ffb300'

const thStyle = { padding: '0.4rem 0.5rem', fontSize: '0.65rem', color: 'var(--c-text3,#666)', fontWeight: 500, letterSpacing: '0.06em', textTransform: 'uppercase', borderBottom: '1px solid rgba(255,255,255,0.06)' }

function HourBlocks({ loginTime, logoutTime, status, dateStr, entry }) {
  if (status === 'Future') return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      <div style={{ display: 'flex', gap: 3 }}>{HOUR_SLOTS.map((_, i) => <div key={i} style={{ width: 13, height: 13, borderRadius: 3, background: 'rgba(255,255,255,0.04)', border: '1px dashed rgba(255,255,255,0.1)' }} />)}</div>
      <span style={{ fontSize: 9, color: 'var(--c-text3,#555)', fontWeight: 500 }}>—</span>
    </div>
  )

  if (status === 'OnLeave') return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      <div style={{ display: 'flex', gap: 3 }}>{HOUR_SLOTS.map((_, i) => <div key={i} style={{ width: 13, height: 13, borderRadius: 3, background: 'rgba(239,68,68,0.18)', border: '1px solid rgba(239,68,68,0.3)' }} />)}</div>
      <span style={{ fontSize: 9, color: '#ef4444', fontWeight: 600 }}>On Leave</span>
    </div>
  )

  if (status === 'NotLoggedIn') return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      <div style={{ display: 'flex', gap: 3 }}>{HOUR_SLOTS.map((_, i) => <div key={i} style={{ width: 13, height: 13, borderRadius: 3, background: 'rgba(255,255,255,0.04)', border: '1px dashed rgba(255,255,255,0.1)' }} />)}</div>
      <span style={{ fontSize: 9, color: 'var(--c-text3,#6b7280)', fontWeight: 500 }}>Not logged in</span>
    </div>
  )

  // Absent → Orange (was red)
  if (status === 'Absent') return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      <div style={{ display: 'flex', gap: 3 }}>{HOUR_SLOTS.map((_, i) => <div key={i} style={{ width: 13, height: 13, borderRadius: 3, background: 'rgba(249,115,22,0.22)', border: '1px solid rgba(249,115,22,0.35)' }} />)}</div>
      <span style={{ fontSize: 9, color: '#f97316', fontWeight: 600 }}>Absent</span>
    </div>
  )

  const startMin = rawToMinutes(loginTime)
  const todayStr = toYMD(new Date())
  const isPastDate = dateStr && dateStr < todayStr
  const isToday    = dateStr === todayStr
  const isOnDuty   = !logoutTime && isToday
  const nowMin     = new Date().getHours() * 60 + new Date().getMinutes()
  const endMin     = rawToMinutes(logoutTime) ?? (isPastDate ? 18 * 60 : nowMin)

  const breakIntervals = getBreakIntervals(entry)

  if (isOnDuty) return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      <div style={{ display: 'flex', gap: 3 }}>
        {HOUR_SLOTS.map((_, i) => (
          <div key={i} style={{ width: 13, height: 13, borderRadius: 3, background: 'rgba(255,255,255,0.04)', border: '1px dashed rgba(59,130,246,0.3)' }} />
        ))}
      </div>
      <span style={{ fontSize: 9, fontWeight: 600, color: 'var(--color-primary,#3b82f6)' }}>⏵ {fmtTime(loginTime)}</span>
    </div>
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      <div style={{ display: 'flex', gap: 3 }}>
        {HOUR_SLOTS.map((h, i) => {
          const bs = h * 60, be = bs + 60
          const h1Filled = startMin != null && startMin < bs + 30 && endMin > bs
          const h2Filled = startMin != null && startMin < be      && endMin > bs + 30
          const h1Break  = h1Filled && intervalIsBreak(bs, bs + 30, breakIntervals)
          const h2Break  = h2Filled && intervalIsBreak(bs + 30, be, breakIntervals)

          const colorFor = (f, b) => !f ? 'rgba(255,255,255,0.05)' : (b ? BREAK_COLOR : 'var(--color-primary,#3b82f6)')

          const sameColor = colorFor(h1Filled, h1Break) === colorFor(h2Filled, h2Break)

          if (sameColor) {
            return (
              <div key={i} style={{ width: 13, height: 13, borderRadius: 3, background: colorFor(h1Filled, h1Break) }} />
            )
          }
          return (
            <div key={i} style={{ width: 13, height: 13, borderRadius: 3, overflow: 'hidden' }}>
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                <div style={{ flex: 1, background: colorFor(h1Filled, h1Break) }} />
                <div style={{ flex: 1, background: colorFor(h2Filled, h2Break) }} />
              </div>
            </div>
          )
        })}
      </div>
      <span style={{ fontSize: 9, fontWeight: 600, color: 'var(--color-primary,#3b82f6)' }}>{fmtTime(loginTime)} – {fmtTime(logoutTime)}</span>
    </div>
  )
}

export default function WeeklyView({ employees, weekDates, loading, error, GlassCard, WorkerAvatar }) {
  const today        = toYMD(new Date())
  const maxWeekHours = 5 * TOTAL_HOURS

  const weekDateObjs = weekDates.map(ds => new Date(ds + 'T00:00:00'))

  return (
    <GlassCard>
      {error ? (
        <p style={{ color: 'var(--color-destructive,#ef4444)', fontSize: '0.82rem' }}>⚠ {error}</p>
      ) : loading ? (
        <p style={{ color: 'var(--c-text3,#666)', fontSize: '0.8rem', textAlign: 'center', padding: '2rem 0' }}>Loading weekly data…</p>
      ) : employees.length === 0 ? (
        <p style={{ color: 'var(--c-text3,#666)', fontSize: '0.8rem', textAlign: 'center', padding: '2rem 0' }}>No data for this week.</p>
      ) : (
        <>
        {/* Legend */}
        <div style={{ display: "flex", gap: "1rem", marginBottom: "0.75rem", flexWrap: "wrap" }}>
          {[
            { bg: "rgba(59,130,246,0.35)",  border: "rgba(59,130,246,0.5)",  text: "#3b82f6", label: "Working" },
            { bg: "#ffb300",                border: "#ffb300",               text: "#ffb300", label: "Break" },
            { bg: "rgba(239,68,68,0.18)",   border: "rgba(239,68,68,0.3)",   text: "#ef4444", label: "On Leave" },
            { bg: "rgba(249,115,22,0.22)",  border: "rgba(249,115,22,0.35)", text: "#f97316", label: "Absent" },
            { bg: "rgba(255,255,255,0.04)", border: "rgba(255,255,255,0.1)", text: "#6b7280", label: "Not Logged In", dashed: true },
          ].map(({ bg, border, text, label, dashed }) => (
            <div key={label} style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
              <div style={{ width: 10, height: 10, borderRadius: 3, background: bg, border: `1px ${dashed ? "dashed" : "solid"} ${border}` }} />
              <span style={{ fontSize: "0.6rem", color: text, fontWeight: 500 }}>{label}</span>
            </div>
          ))}
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={{ ...thStyle, textAlign: 'left', width: 176 }}>Worker</th>
                {weekDateObjs.map((d, i) => {
                  const isTodayCol = weekDates[i] === today
                  return (
                    <th key={i} style={{ ...thStyle, textAlign: 'center', minWidth: 130 }}>
                      <span style={{ display: 'block' }}>{DAY_SHORT[i]}</span>
                      <span style={{ display: 'block', fontWeight: 700, fontSize: '0.7rem', color: isTodayCol ? 'var(--color-primary,#3b82f6)' : 'var(--c-text2,#aaa)' }}>
                        {isTodayCol && <span style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--color-primary,#3b82f6)', display: 'inline-block', marginRight: 3, verticalAlign: 'middle' }} />}
                        {d.toLocaleString('default', { month: 'short', day: 'numeric' })}
                      </span>
                    </th>
                  )
                })}
                <th style={{ ...thStyle, textAlign: 'right', width: 80 }}>Total hrs</th>
              </tr>
            </thead>
            <tbody>
              {employees.map((emp, i) => (
                <tr key={emp.employeeId ?? i} style={{ borderTop: '1px solid rgba(255,255,255,0.04)' }}>
                  <td style={{ padding: '0.6rem 0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                      <WorkerAvatar name={emp.employeeName ?? emp.name} />
                      <div>
                        <p style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--c-text,#fff)', lineHeight: 1.2 }}>{emp.employeeName ?? emp.name ?? '—'}</p>
                        {emp.department && <p style={{ fontSize: '0.65rem', color: 'var(--c-text3,#666)', lineHeight: 1.2 }}>{emp.department}</p>}
                      </div>
                    </div>
                  </td>
                  {weekDates.map((ds, j) => {
                    const entry  = emp.days?.[ds] ?? null
                    const status = deriveDayStatus(entry, ds)
                    return (
                      <td key={j} style={{ padding: '0.6rem 0.4rem', textAlign: 'center', verticalAlign: 'middle' }}>
                        <HourBlocks
                          loginTime={entry?.loginTime}
                          logoutTime={entry?.logoutTime}
                          status={status}
                          dateStr={ds}
                          entry={entry}
                        />
                      </td>
                    )
                  })}
                  <td style={{ padding: '0.6rem 0.5rem', textAlign: 'right', verticalAlign: 'middle' }}>
                    <span style={{
                      fontWeight: 700, fontSize: '0.8rem', fontFamily: "'Space Mono',monospace",
                      color: (emp.totalHours ?? 0) >= maxWeekHours ? 'var(--color-primary,#3b82f6)'
                        : (emp.totalHours ?? 0) >= maxWeekHours * 0.6 ? 'var(--color-success,#22c55e)'
                        : 'var(--c-text3,#666)',
                    }}>{fmtHours(emp.totalHours)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </>
      )}
    </GlassCard>
  )
}