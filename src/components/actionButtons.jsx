// Shared button state for the employee Dashboard and Attendance kiosk.
// Single source of truth so both pages flip in lock-step.

export function getAttendanceState(rec) {
  // 1 = no record (not logged in)
  // 2 = logged in, not on break, not logged out  → Logout + Start Break
  // 3 = on break                                 → End Break (logout disabled)
  // 4 = logged out                               → both disabled
  // 5 = on leave                                 → both disabled
  if (rec?.onLeave) return 5
  if (!rec || !rec.loginTime) return 1
  if (rec.logoutTime) return 4
  if (rec.onBreak) return 3
  return 2
}

export const statusLabelFor = {
  1: 'Absent',
  2: 'Present',
  3: 'On Break',
  4: 'Done',
  5: 'On Leave',
}

// Pill button styles (consistent with the existing kiosk look)
const pillBase = {
  padding: '0.45rem 1.125rem', borderRadius: '0.5rem',
  fontFamily: "'Space Mono',monospace", fontSize: '0.68rem', fontWeight: 700,
  letterSpacing: '0.1em', textTransform: 'uppercase', whiteSpace: 'nowrap',
  transition: 'opacity 0.15s, transform 0.15s',
  border: '1px solid transparent',
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem',
}

const styles = {
  login:    { ...pillBase, background: 'linear-gradient(135deg,#4f6ef7,#00d4ff)', color: 'white', boxShadow: '0 0 14px rgba(0,212,255,0.28)', border: 'none' },
  logout:   { ...pillBase, background: 'rgba(255,79,94,0.12)', color: 'var(--c-danger)', border: '1px solid rgba(255,79,94,0.32)' },
  startBrk: { ...pillBase, background: 'rgba(255,179,0,0.12)', color: '#ffb300', border: '1px solid rgba(255,179,0,0.32)' },
  endBrk:   { ...pillBase, background: 'rgba(0,200,150,0.12)', color: 'var(--c-success)', border: '1px solid rgba(0,200,150,0.32)' },
  disabled: { ...pillBase, background: 'rgba(255,255,255,0.03)', color: 'var(--c-text3)', border: '1px solid rgba(255,255,255,0.06)', cursor: 'not-allowed', opacity: 0.55 },
  scanning: { ...pillBase, background: 'rgba(255,200,0,0.12)', color: '#ffcc00', border: '1px solid rgba(255,200,0,0.3)' },
  onLeave:  { ...pillBase, background: 'rgba(239,68,68,0.10)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.25)', cursor: 'not-allowed', opacity: 0.7 },
}

export function getActionButtons(state, onAttendance, onBreak, isScanningAtt = false, isScanningBreak = false) {
  let attendance, breakBtn

  if (state === 5) {
    // On leave — both buttons disabled with leave label
    attendance = { label: '🏖 On Leave', style: styles.onLeave, onClick: () => {}, disabled: true }
    breakBtn   = { label: '☕ Start Break', style: styles.disabled, onClick: () => {}, disabled: true }
  } else if (state === 1) {
    attendance = { label: isScanningAtt ? 'Scanning…' : 'Clock in',  style: isScanningAtt ? styles.scanning : styles.login,  onClick: onAttendance, disabled: isScanningAtt }
    breakBtn   = { label: '☕ Start Break',                        style: styles.disabled,                                  onClick: () => {},     disabled: true }
  } else if (state === 2) {
    attendance = { label: isScanningAtt ? 'Scanning…' : '⏻ Clock out', style: isScanningAtt ? styles.scanning : styles.logout, onClick: onAttendance, disabled: isScanningAtt }
    breakBtn   = { label: isScanningBreak ? 'Scanning…' : '☕ Start Break', style: isScanningBreak ? styles.scanning : styles.startBrk, onClick: onBreak, disabled: isScanningBreak }
  } else if (state === 3) {
    attendance = { label: '⏻ Clock Out',                              style: styles.disabled,                                  onClick: () => {},     disabled: true }
    breakBtn   = { label: isScanningBreak ? 'Scanning…' : '▶ End Break', style: isScanningBreak ? styles.scanning : styles.endBrk, onClick: onBreak, disabled: isScanningBreak }
  } else {
    attendance = { label: '✓ Logged Out',                          style: styles.disabled,                                  onClick: () => {},     disabled: true }
    breakBtn   = { label: '☕ Start Break',                        style: styles.disabled,                                  onClick: () => {},     disabled: true }
  }

  return { attendance, breakBtn }
}

// Render helper — keeps JSX identical in both pages
import React from 'react'
export function ActionButtons({ buttons }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
      <button style={buttons.attendance.style} disabled={buttons.attendance.disabled} onClick={buttons.attendance.onClick}>
        {buttons.attendance.label}
      </button>
      <button style={buttons.breakBtn.style} disabled={buttons.breakBtn.disabled} onClick={buttons.breakBtn.onClick}>
        {buttons.breakBtn.label}
      </button>
    </div>
  )
}