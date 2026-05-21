// DailyView

function toYMD(d) {
  if (!d || !(d instanceof Date) || isNaN(d)) return ''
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
function rawToMinutes(raw) {
  if (!raw || raw === '') return null
  const s = typeof raw === 'string' ? raw.trim() : String(raw)
  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(s)) { const [h, m] = s.split(':').map(Number); return h * 60 + m }
  if (s.includes(' ')) {
    const [timePart, ampm] = s.split(' '); let [h, m] = timePart.split(':').map(Number)
    if (ampm === 'PM' && h !== 12) h += 12; if (ampm === 'AM' && h === 12) h = 0; return h * 60 + (m || 0)
  }
  const d = new Date(raw); if (isNaN(d)) return null; return d.getHours() * 60 + d.getMinutes()
}

function getBreakIntervals(record) {
  if (!record || !Array.isArray(record.breaks)) return []
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes()
  const out = []
  for (const b of record.breaks) {
    const s = rawToMinutes(b.breakStart)
    const e = rawToMinutes(b.breakEnd) ?? nowMin
    if (s != null && e != null && e > s) out.push({ start: s, end: e })
  }
  return out
}

// Classify a 30-min half-hour interval [a, b) → 'work' | 'break' | 'gap'
function classifyHalf(a, b, loginMin, endMin, breakIntervals) {
  if (b <= loginMin || a >= endMin) return 'gap'
  let breakOverlap = 0
  for (const iv of breakIntervals) {
    const lo = Math.max(a, iv.start), hi = Math.min(b, iv.end)
    if (hi > lo) breakOverlap += hi - lo
  }
  return breakOverlap > (b - a) / 2 ? 'break' : 'work'
}

const TIME_SLOTS  = ['09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00']
const TOTAL_HOURS = 8

const COLORS = {
  work:        { bg: 'rgba(59,130,246,0.35)',  text: 'var(--color-primary,#3b82f6)' },
  break:       { bg: 'rgba(255,179,0,0.32)',   text: '#ffb300' },
  gap:         { bg: 'rgba(34,197,94,0.12)',   text: 'var(--color-success,#22c55e)' },
  // On Leave → Red
  onLeave:     { bg: 'rgba(239,68,68,0.18)',   text: '#ef4444' },
  // Absent → Orange
  absent:      { bg: 'rgba(249,115,22,0.22)',  text: '#f97316' },
  // Not logged in today → neutral white, no alarm
  notLoggedIn: { bg: 'rgba(255,255,255,0.04)', text: '#6b7280' },
}

function buildHalfHourGrid(record, recordDateStr, todayStr) {
  if (!record) {
    return TIME_SLOTS.map(h => ({ hour: h, leftType: 'gap', rightType: 'gap' }))
  }

  if (record.onLeave && !record.loginTime) {
    return TIME_SLOTS.map(h => ({ hour: h, leftType: 'onLeave', rightType: 'onLeave' }))
  }

  const loginMin  = rawToMinutes(record.loginTime ?? record.checkIn)
  const logoutMin = rawToMinutes(record.logoutTime ?? record.checkOut)

  if (!loginMin) {
    if (recordDateStr === todayStr) {
      return TIME_SLOTS.map(h => ({ hour: h, leftType: 'notLoggedIn', rightType: 'notLoggedIn' }))
    }
    return TIME_SLOTS.map(h => ({ hour: h, leftType: 'absent', rightType: 'absent' }))
  }

  const isToday  = recordDateStr === todayStr
  const isOnDuty = logoutMin == null && isToday
  const breakIntervals = getBreakIntervals(record)

  if (isOnDuty) {
    return TIME_SLOTS.map(hour => ({ hour, leftType: 'gap', rightType: 'gap', isOnDuty: true }))
  }

  const isPastDate = recordDateStr && recordDateStr < todayStr
  const nowMin     = new Date().getHours() * 60 + new Date().getMinutes()
  const endMin     = logoutMin ?? (isPastDate ? 18 * 60 : nowMin)

  return TIME_SLOTS.map(hour => {
    const [h] = hour.split(':').map(Number)
    const bs = h * 60
    return {
      hour,
      leftType:  classifyHalf(bs,      bs + 30, loginMin, endMin, breakIntervals),
      rightType: classifyHalf(bs + 30, bs + 60, loginMin, endMin, breakIntervals),
      isOnDuty: false,
    }
  })
}

function workloadPct(record) {
  let h = record?.hoursWorked ?? record?.hours ?? 0
  if (!h && record) {
    const s = rawToMinutes(record.loginTime ?? record.checkIn), e = rawToMinutes(record.logoutTime ?? record.checkOut)
    if (s != null && e != null && e > s) h = (e - s) / 60
  }
  return Math.min(100, Math.round((h / TOTAL_HOURS) * 100))
}

const thStyle = {
  padding: '0.4rem 0.5rem',
  fontSize: '0.65rem',
  color: 'var(--c-text3,#666)',
  fontWeight: 500,
  letterSpacing: '0.06em',
  textTransform: 'uppercase',
  borderBottom: '1px solid rgba(255,255,255,0.06)',
}

function HourCell({ leftType, rightType, isOnDuty, isFirst, loginStr }) {
  const leftBg  = COLORS[leftType]?.bg  ?? COLORS.gap.bg
  const rightBg = COLORS[rightType]?.bg ?? COLORS.gap.bg

  if (isOnDuty && isFirst && leftType === 'gap' && rightType === 'gap') {
    return (
      <div style={{ height: 34, borderRadius: 6, background: COLORS.gap.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, fontWeight: 600, color: COLORS.gap.text }}>
        ⏵ {loginStr}
      </div>
    )
  }

  if (leftType === rightType) {
    return (
      <div style={{ height: 34, borderRadius: 6, background: leftBg }} />
    )
  }

  return (
    <div style={{ height: 34, borderRadius: 6, overflow: 'hidden', display: 'flex' }}>
      <div style={{ flex: 1, background: leftBg }} />
      <div style={{ flex: 1, background: rightBg }} />
    </div>
  )
}

function AbsentBar({ type }) {
  const cfg = {
    absent:      { color: COLORS.absent.text,      label: '● Absent' },
    onLeave:     { color: COLORS.onLeave.text,      label: '✕ On Leave' },
    notLoggedIn: { color: COLORS.notLoggedIn.text,  label: 'Not logged in yet' },
  }[type] ?? { color: COLORS.absent.text, label: 'Absent' }

  return (
    <div style={{
      height: 34,
      borderRadius: 6,
      background: COLORS[type]?.bg ?? COLORS.absent.bg,
      border: type === 'notLoggedIn' ? '1px dashed rgba(255,255,255,0.1)' : 'none',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: 9,
      fontWeight: type === 'notLoggedIn' ? 500 : 600,
      color: cfg.color,
      letterSpacing: '0.04em',
    }}>
      {cfg.label}
    </div>
  )
}

export default function DailyView({ records, loading, error, selectedDate, onDateChange, GlassCard, NavBtn, WorkerAvatar }) {
  if (!selectedDate || !(selectedDate instanceof Date) || isNaN(selectedDate)) return null

  const dateStr  = toYMD(selectedDate)
  const todayStr = toYMD(new Date())
  const isToday  = dateStr === todayStr

  function shiftDay(delta) {
    const d = new Date(selectedDate)
    d.setDate(d.getDate() + delta)
    onDateChange(d)
  }

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
        <NavBtn onClick={() => shiftDay(-1)}>← Prev</NavBtn>
        <NavBtn ghost disabled={isToday} onClick={() => onDateChange(new Date())}>
          Today
        </NavBtn>
        <NavBtn disabled={isToday} onClick={() => shiftDay(1)}>Next →</NavBtn>
        <span style={{ fontSize: '0.78rem', color: 'var(--c-text2,#aaa)', marginLeft: '0.5rem' }}>
          {selectedDate.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}
        </span>
      </div>

      {error ? (
        <GlassCard><p style={{ color: 'var(--color-destructive,#ef4444)', fontSize: '0.82rem' }}>⚠ {error}</p></GlassCard>
      ) : loading ? (
        <GlassCard><p style={{ color: 'var(--c-text3,#666)', fontSize: '0.8rem', textAlign: 'center', padding: '2rem 0' }}>Loading records…</p></GlassCard>
      ) : records.length === 0 ? (
        <GlassCard><p style={{ color: 'var(--c-text3,#666)', fontSize: '0.8rem', textAlign: 'center', padding: '2rem 0' }}>No records for this date.</p></GlassCard>
      ) : (
        <GlassCard highlight={isToday}>
          <h3 style={{ fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: isToday ? 'var(--color-primary,#3b82f6)' : 'var(--c-text,#fff)' }}>
            {isToday && <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--color-primary,#3b82f6)', display: 'inline-block' }} />}
            {selectedDate.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}
            {isToday && <span style={{ fontSize: '0.62rem', fontWeight: 600, padding: '1px 7px', borderRadius: 20, background: 'rgba(59,130,246,0.1)', color: 'var(--color-primary,#3b82f6)' }}>Today</span>}
          </h3>

          {/* Legend */}
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
            {[
              { key: 'work',        label: 'Working' },
              { key: 'break',       label: 'Break' },
              { key: 'onLeave',     label: 'On Leave' },
              { key: 'absent',      label: 'Absent' },
              { key: 'notLoggedIn', label: 'Not Logged In' },
            ].map(({ key, label }) => (
              <div key={key} style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <div style={{ width: 10, height: 10, borderRadius: 3, background: COLORS[key].bg, border: `1px solid ${COLORS[key].text}` }} />
                <span style={{ fontSize: '0.6rem', color: COLORS[key].text, fontWeight: 500 }}>{label}</span>
              </div>
            ))}
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 700 }}>
              <thead>
                <tr>
                  <th style={{ ...thStyle, textAlign: 'left', width: 160 }}>Worker</th>
                  {TIME_SLOTS.map(s => <th key={s} style={{ ...thStyle, textAlign: 'center', minWidth: 54, fontWeight: 400 }}>{s}</th>)}
                  <th style={{ ...thStyle, textAlign: 'right', width: 64 }}>Avg WH</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r, i) => {
                  const cells    = buildHalfHourGrid(r, dateStr, todayStr)
                  const wl       = workloadPct(r)
                  const loginStr = fmtTime(r.loginTime ?? r.checkIn)

                  const barType = cells[0]?.leftType === 'absent'      ? 'absent'
                                : cells[0]?.leftType === 'onLeave'     ? 'onLeave'
                                : cells[0]?.leftType === 'notLoggedIn' ? 'notLoggedIn'
                                : null

                  const firstWorkIdx = cells.findIndex(c => c.leftType === 'work' || c.rightType === 'work')

                  return (
                    <tr key={r.id ?? i} style={{ borderTop: '1px solid rgba(255,255,255,0.04)' }}>
                      <td style={{ padding: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                          <WorkerAvatar name={r.employeeName ?? r.name} />
                          <div>
                            <p style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--c-text,#fff)', lineHeight: 1.2 }}>{(r.employeeName ?? r.name ?? '—').split(' ')[0]}</p>
                            <p style={{ fontSize: '0.65rem', color: 'var(--c-text3,#666)', lineHeight: 1.2 }}>{r.department ?? r.role ?? ''}</p>
                          </div>
                        </div>
                      </td>
                      {barType ? (
                        <td colSpan={TIME_SLOTS.length} style={{ padding: '0.3rem 0.2rem' }}>
                          <AbsentBar type={barType} />
                        </td>
                      ) : (
                        cells.map((cell, idx) => (
                          <td key={cell.hour} style={{ padding: '0.3rem 0.2rem' }}>
                            <HourCell
                              leftType={cell.leftType}
                              rightType={cell.rightType}
                              isOnDuty={cell.isOnDuty}
                              isFirst={idx === firstWorkIdx}
                              loginStr={loginStr}
                            />
                          </td>
                        ))
                      )}
                      <td style={{ padding: '0.5rem', textAlign: 'right' }}>
                        <span style={{ fontSize: '0.72rem', fontWeight: 700, color: wl > 80 ? 'var(--color-primary,#3b82f6)' : wl > 50 ? 'var(--color-success,#22c55e)' : 'var(--c-text3,#666)' }}>{wl}%</span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}
    </>
  )
}