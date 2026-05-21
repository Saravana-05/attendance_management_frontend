import React, { useState, useCallback, useRef, useEffect } from 'react'
import WebcamView from '../components/WebcamView'
import { getTodayRecord } from '../db/indexeddb'
import {
  recordLogin, recordLogout,
  startBreak, endBreak, fetchTodayWithLeave
} from '../api'
import { useAuth } from '../auth'
import { useSession } from '../App'
import { getAttendanceState, getActionButtons, ActionButtons } from '../components/actionButtons'

export default function AttendancePage() {
  const { user } = useAuth()
  const { mode, resetMode, startAttendance, startBreakScan } = useSession()
  const empId = user?.id ? Number(user.id) : null

  const [result,      setResult]      = useState(null)
  const [statusMsg,   setStatusMsg]   = useState(null)
  const [todayRecord, setTodayRecord] = useState(null)
  const statusTimerRef    = useRef(null)
  const processingRef     = useRef(false)

  const isVerifyingAtt   = mode === 'verifying-attendance'
  const isVerifyingBreak = mode === 'verifying-break'
  const isVerifying      = isVerifyingAtt || isVerifyingBreak
  const isIdle           = mode === 'idle'

  // ── Today's record for this user — drives the buttons ───────────────
  const refreshToday = useCallback(async () => {
    if (!empId) return
    try { setTodayRecord(await fetchTodayWithLeave(empId)) }
    catch { setTodayRecord(null) }
  }, [empId])

  useEffect(() => { refreshToday() }, [refreshToday])

  // Refresh whenever the kiosk goes idle (after a scan completes)
  useEffect(() => {
    if (isIdle) refreshToday()
  }, [isIdle, refreshToday])

  // Re-fetch on SSE push (start/end break, login, logout from anywhere)
  useEffect(() => {
    const onDbUpdate = () => refreshToday()
    window.addEventListener('db-updated', onDbUpdate)
    return () => window.removeEventListener('db-updated', onDbUpdate)
  }, [refreshToday])

  function flashStatus(text, type = 'info') {
    clearTimeout(statusTimerRef.current)
    setStatusMsg({ text, type })
    statusTimerRef.current = setTimeout(() => setStatusMsg(null), 5000)
  }

  function finishAction(ms = 3000) {
    resetMode()
    setTimeout(() => {
      setResult(null)
      processingRef.current = false
    }, ms)
  }

  async function getServerToday(id) {
    try { return await fetchTodayWithLeave(id) }
    catch { return null }
  }

  const handleMatch = useCallback(async (data) => {
    if (processingRef.current) return
    processingRef.current = true

    const { employee } = data

    // Reject if the recognized face isn't the logged-in user
    if (empId && employee.id !== empId) {
      setResult({ type: 'wrong-user', employee })
      flashStatus(`This kiosk is signed in as a different user.`, 'error')
      finishAction(3000)
      return
    }

    // Always re-fetch latest record from server
    const rec = await getServerToday(employee.id)

    // ── ATTENDANCE TOGGLE (Login ↔ Logout) ─────────────────────────────
    if (isVerifyingAtt) {
      if (!rec || !rec.loginTime) {
        try {
          const created = await recordLogin(employee.id, employee.name)
          setTodayRecord(created)
          setResult({ type: 'login-success', employee, record: created })
          flashStatus(`Welcome, ${employee.name}! Check-in recorded.`, 'success')
        } catch (e) {
          setResult({ type: 'error', employee, record: null, error: e.message })
          flashStatus(e.message || 'Login failed.', 'error')
        }
        finishAction(3000)
        return
      }
      if (rec.logoutTime) {
        setResult({ type: 'already-done', employee, record: rec })
        flashStatus(`${employee.name} has already completed attendance today.`, 'warn')
        finishAction(3000)
        return
      }
      if (rec.onBreak) {
        setResult({ type: 'on-break-cant-logout', employee, record: rec })
        flashStatus(`End the active break before logging out, ${employee.name}.`, 'warn')
        finishAction(3000)
        return
      }
      try {
        const updated = await recordLogout(rec.id)
        setTodayRecord(updated)
        setResult({ type: 'logout-success', employee, record: updated })
        flashStatus(`Goodbye, ${employee.name}! Check-out recorded.`, 'success')
      } catch (e) {
        setResult({ type: 'error', employee, record: rec, error: e.message })
        flashStatus(e.message || 'Logout failed.', 'error')
      }
      finishAction(3000)
      return
    }

    // ── BREAK TOGGLE (Start Break ↔ End Break) ─────────────────────────
    if (isVerifyingBreak) {
      if (!rec || !rec.loginTime) {
        setResult({ type: 'not-in', employee, record: null })
        flashStatus(`${employee.name} is not checked in yet today.`, 'error')
        finishAction(3000)
        return
      }
      if (rec.logoutTime) {
        setResult({ type: 'already-done', employee, record: rec })
        flashStatus(`${employee.name} is already logged out for the day.`, 'warn')
        finishAction(3000)
        return
      }
      if (rec.onBreak) {
        try {
          const updated = await endBreak(rec.id)
          setTodayRecord(updated)
          setResult({ type: 'break-end-success', employee, record: updated })
          flashStatus(`Welcome back, ${employee.name}.`, 'success')
        } catch (e) {
          setResult({ type: 'error', employee, record: rec, error: e.message })
          flashStatus(e.message || 'Could not end break.', 'error')
        }
        finishAction(3000)
        return
      }
      try {
        const updated = await startBreak(rec.id)
        setTodayRecord(updated)
        setResult({ type: 'break-start-success', employee, record: updated })
        flashStatus(`Enjoy your break, ${employee.name}.`, 'success')
      } catch (e) {
        setResult({ type: 'error', employee, record: rec, error: e.message })
        flashStatus(e.message || 'Could not start break.', 'error')
      }
      finishAction(3000)
    }
  }, [isVerifyingAtt, isVerifyingBreak, empId])

  const handleUnknown = useCallback(() => {
    setResult({ type: 'unknown' })
    flashStatus('Face not recognised. Please try again.', 'error')
    finishAction(3000)
  }, [])

  const handleNoFace = useCallback(async ({ autoCheckout, employeeId }) => {
    if (!autoCheckout) return
    if (!isVerifyingAtt) return
    const record = await getTodayRecord(employeeId)
    if (!record || record.logoutTime || record.onBreak) return
    const updated = await recordLogout(record.id).catch(() => null)
    if (!updated) return
    setResult(prev => prev ? { ...prev, record: updated, type: 'logout-success' } : null)
    flashStatus('Auto check-out recorded.', 'success')
    finishAction(2000)
  }, [isVerifyingAtt])

  // ── Result card configs ─────────────────────────────────────────────
  function ResultCard() {
    if (!result) return null
    const { type, employee, record } = result

    const configs = {
      'login-success':         { icon: '✓', color: 'var(--c-success)', bg: 'var(--c-success-glow)', border: 'rgba(0,200,150,0.25)', label: 'Checked In',          sub: `at ${record?.loginTime || ''}` },
      'logout-success':        { icon: '✓', color: 'var(--c-success)', bg: 'var(--c-success-glow)', border: 'rgba(0,200,150,0.25)', label: 'Checked Out',         sub: `at ${record?.logoutTime || ''}` },
      'break-start-success':   { icon: '☕', color: '#ffb300',          bg: 'rgba(255,179,0,0.06)',  border: 'rgba(255,179,0,0.25)', label: 'Break Started',
                                 sub: `at ${record?.breaks?.[record.breaks.length - 1]?.breakStart || ''}` },
      'break-end-success':     { icon: '▶', color: 'var(--c-success)', bg: 'var(--c-success-glow)', border: 'rgba(0,200,150,0.25)', label: 'Break Ended',
                                 sub: `at ${record?.breaks?.[record.breaks.length - 1]?.breakEnd || ''}` },
      'already-done':          { icon: '!', color: '#ffcc00',           bg: 'rgba(255,200,0,0.06)',  border: 'rgba(255,200,0,0.25)', label: 'Attendance Complete', sub: 'In & out recorded today' },
      'on-break-cant-logout':  { icon: '!', color: '#ffcc00',           bg: 'rgba(255,200,0,0.06)',  border: 'rgba(255,200,0,0.25)', label: 'On Break',            sub: 'End the break before logging out' },
      'not-in':                { icon: '✕', color: 'var(--c-danger)',   bg: 'var(--c-danger-glow)',  border: 'rgba(255,79,94,0.25)', label: 'Not Checked In',      sub: 'No login record found today' },
      'unknown':               { icon: '?', color: 'var(--c-danger)',   bg: 'var(--c-danger-glow)',  border: 'rgba(255,79,94,0.25)', label: 'Unknown Face',        sub: 'Not registered in system' },
      'wrong-user':            { icon: '!', color: 'var(--c-danger)',   bg: 'var(--c-danger-glow)',  border: 'rgba(255,79,94,0.25)', label: 'Wrong User',          sub: 'Face does not match signed-in user' },
      'error':                 { icon: '✕', color: 'var(--c-danger)',   bg: 'var(--c-danger-glow)',  border: 'rgba(255,79,94,0.25)', label: 'Action Failed',       sub: result.error || 'Try again' },
    }

    const cfg = configs[type]
    if (!cfg) return null

    return (
      <div className="card animate-fade-up" style={{border:`1px solid ${cfg.border}`,background:cfg.bg,boxShadow:`0 0 24px ${cfg.border}`}}>
        <div style={{padding:'0.625rem 1.25rem',borderBottom:'1px solid var(--c-border)',display:'flex',alignItems:'center',justifyContent:'space-between',background:'rgba(255,255,255,0.02)'}}>
          <div style={{display:'flex',alignItems:'center',gap:'0.5rem'}}>
            <div style={{width:'8px',height:'8px',borderRadius:'50%',background:cfg.color,boxShadow:`0 0 8px ${cfg.color}`}}/>
            <span style={{fontFamily:"'Space Mono',monospace",fontSize:'0.65rem',color:cfg.color,textTransform:'uppercase',letterSpacing:'0.1em'}}>
              {cfg.label}
            </span>
          </div>
          {employee && (
            <span style={{fontFamily:"'Space Mono',monospace",fontSize:'0.6rem',color:'var(--c-text3)'}}>ID #{employee.id}</span>
          )}
        </div>

        {employee && (
          <div style={{padding:'1.25rem',display:'flex',alignItems:'center',gap:'1rem'}}>
            {employee.photo ? (
              <img src={employee.photo} alt={employee.name} style={{width:'60px',height:'60px',objectFit:'cover',borderRadius:'50%',border:`2px solid ${cfg.color}`,boxShadow:`0 0 16px ${cfg.border}`}}/>
            ) : (
              <div style={{width:'60px',height:'60px',borderRadius:'50%',background:'linear-gradient(135deg,var(--c-accent2),var(--c-accent))',display:'flex',alignItems:'center',justifyContent:'center',fontSize:'1.25rem',fontWeight:700,color:'white',fontFamily:"'Syne',sans-serif"}}>
                {employee.name.charAt(0).toUpperCase()}
              </div>
            )}
            <div style={{flex:1,minWidth:0}}>
              <h3 style={{fontFamily:"'Syne',sans-serif",fontSize:'1.25rem',fontWeight:700,color:'var(--c-text)',letterSpacing:'-0.02em',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
                {employee.name}
              </h3>
              <p style={{fontFamily:"'Space Mono',monospace",fontSize:'0.65rem',color:'var(--c-text3)',marginTop:'0.25rem',letterSpacing:'0.08em'}}>
                {cfg.sub}
              </p>
            </div>
            <div style={{width:'40px',height:'40px',borderRadius:'50%',background:cfg.bg,border:`1px solid ${cfg.border}`,display:'flex',alignItems:'center',justifyContent:'center',fontSize:'1.1rem',color:cfg.color,fontWeight:700}}>
              {cfg.icon}
            </div>
          </div>
        )}

        {record && (
          <div style={{padding:'0 1.25rem 1.25rem',display:'grid',gridTemplateColumns:'1fr 1fr',gap:'0.75rem'}}>
            {[
              { label:'Check In',  value: record.loginTime  || '—' },
              { label:'Check Out', value: record.logoutTime || '—' },
            ].map(({label, value}) => (
              <div key={label} style={{background:'rgba(255,255,255,0.025)',border:'1px solid var(--c-border)',borderRadius:'0.5rem',padding:'0.875rem'}}>
                <p style={{fontFamily:"'Space Mono',monospace",fontSize:'0.6rem',color:'var(--c-text3)',textTransform:'uppercase',letterSpacing:'0.1em',marginBottom:'0.375rem'}}>{label}</p>
                <p style={{fontFamily:"'Space Mono',monospace",fontSize:'0.9375rem',fontWeight:700,color:'var(--c-text)',letterSpacing:'-0.01em'}}>{value}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  // ── Compute buttons from the user's current state ───────────────────
  const currentState = getAttendanceState(todayRecord)
  const buttons = getActionButtons(
    currentState,
    startAttendance,
    startBreakScan,
    isVerifyingAtt,
    isVerifyingBreak,
  )

  const headerSub =
    isIdle              ? 'Tap the buttons above and face the camera' :
    isVerifyingAtt      ? 'Webcam scanning — face the camera to check in or out' :
    isVerifyingBreak    ? 'Webcam scanning — face the camera to start or end your break' : ''

  return (
    <div style={{maxWidth:'1280px',margin:'0 auto',padding:'2rem 1.5rem'}}>

      {/* Page header */}
      <div className="page-rule animate-fade-up" style={{marginBottom:'2rem',display:'flex',alignItems:'flex-start',justifyContent:'space-between',flexWrap:'wrap',gap:'1rem'}}>
        <div>
          <p style={{fontFamily:"'Space Mono',monospace",fontSize:'0.65rem',color:'var(--c-text3)',textTransform:'uppercase',letterSpacing:'0.12em',marginBottom:'0.375rem'}}>
            Face Recognition
          </p>
          <h1 style={{fontFamily:"'Syne',sans-serif",fontSize:'1.75rem',fontWeight:800,color:'var(--c-text)',letterSpacing:'-0.03em',lineHeight:1.1}}>
            Attendance Portal
          </h1>
          <p style={{fontSize:'0.8rem',color:'var(--c-text2)',marginTop:'0.35rem'}}>{headerSub}</p>
        </div>

        <div style={{paddingTop:'0.25rem'}}>
          <ActionButtons buttons={buttons} />
        </div>
      </div>

      {/* Status notification */}
      {statusMsg && (
        <div className="animate-fade-up" style={{
          fontSize:'0.8125rem',padding:'0.75rem 1.125rem',borderRadius:'0.625rem',
          display:'flex',alignItems:'center',gap:'0.625rem',marginBottom:'1.25rem',
          background: statusMsg.type === 'success' ? 'var(--c-success-glow)' : statusMsg.type === 'error' ? 'var(--c-danger-glow)' : statusMsg.type === 'warn' ? 'rgba(255,200,0,0.06)' : 'rgba(255,255,255,0.04)',
          border: `1px solid ${statusMsg.type === 'success' ? 'rgba(0,200,150,0.3)' : statusMsg.type === 'error' ? 'rgba(255,79,94,0.3)' : statusMsg.type === 'warn' ? 'rgba(255,200,0,0.3)' : 'var(--c-border)'}`,
          color: statusMsg.type === 'success' ? 'var(--c-success)' : statusMsg.type === 'error' ? 'var(--c-danger)' : statusMsg.type === 'warn' ? '#ffcc00' : 'var(--c-text2)',
        }}>
          <svg style={{width:'16px',height:'16px',flexShrink:0}} viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd"/>
          </svg>
          {statusMsg.text}
        </div>
      )}

      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'1.5rem',alignItems:'start'}} className="lg-grid">

        {/* Webcam panel */}
        <div className="animate-slide-in" style={{animationDelay:'0.05s'}}>
          <div className="card" style={{overflow:'hidden'}}>
            <div style={{padding:'0.875rem 1.25rem',borderBottom:'1px solid var(--c-border)',display:'flex',alignItems:'center',justifyContent:'space-between',background:'rgba(255,255,255,0.02)'}}>
              <div style={{display:'flex',alignItems:'center',gap:'0.625rem'}}>
                <div style={{
                  width:'8px',height:'8px',borderRadius:'50%',
                  background: isVerifying ? (isVerifyingAtt ? 'var(--c-accent)' : '#ffb300') : 'var(--c-text3)',
                  boxShadow: isVerifying ? `0 0 8px ${isVerifyingAtt ? 'var(--c-accent)' : '#ffb300'}` : 'none',
                  animation: isVerifying ? 'pulse 1.5s ease-in-out infinite' : 'none',
                }}/>
                <span style={{fontFamily:"'Space Mono',monospace",fontSize:'0.65rem',color:'var(--c-text2)',textTransform:'uppercase',letterSpacing:'0.1em'}}>
                  {isVerifying ? 'Live Camera Feed' : 'Camera Off'}
                </span>
              </div>
              {isVerifying && (
                <span style={{fontFamily:"'Space Mono',monospace",fontSize:'0.65rem',fontWeight:700,letterSpacing:'0.15em',color: isVerifyingAtt ? 'var(--c-accent)' : '#ffb300'}}>
                  {isVerifyingAtt ? 'LOGIN / LOGOUT' : 'BREAK'}
                </span>
              )}
            </div>

            <WebcamView
              onMatch={handleMatch}
              onUnknown={handleUnknown}
              onNoFace={handleNoFace}
              active={isVerifying}
            />

            {!isVerifying && (
              <div style={{aspectRatio:'4/3',background:'#000',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:'0.75rem'}}>
                <svg style={{width:'40px',height:'40px',color:'#333'}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z"/>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM18.75 10.5h.008v.008h-.008V10.5z"/>
                </svg>
                <span style={{fontFamily:"'Space Mono',monospace",fontSize:'0.65rem',color:'#444',textTransform:'uppercase',letterSpacing:'0.1em'}}>
                  Use buttons above to begin
                </span>
              </div>
            )}

            <div style={{padding:'0.75rem 1.25rem',borderTop:'1px solid var(--c-border)',textAlign:'center'}}>
              <p style={{fontFamily:"'Space Mono',monospace",fontSize:'0.65rem',color:'var(--c-text3)',letterSpacing:'0.06em'}}>
                {isVerifying ? 'Face the camera · Recognition every 3s' : 'Webcam activates when an action is pressed'}
              </p>
            </div>
          </div>
        </div>

        {/* Result / idle panel */}
        <div className="animate-slide-in" style={{display:'flex',flexDirection:'column',gap:'1rem',animationDelay:'0.1s'}}>
          {result ? (
            <ResultCard />
          ) : (
            <div className="card animate-fade-up" style={{padding:'3rem 2rem',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',textAlign:'center',gap:'1.25rem',minHeight:'220px'}}>
              <div style={{position:'relative',width:'72px',height:'72px'}}>
                <div style={{position:'absolute',inset:0,borderRadius:'50%',border:'1px solid rgba(0,212,255,0.2)',animation: isVerifying ? 'pulse 2s ease-in-out infinite' : 'none'}}/>
                <div style={{position:'absolute',inset:'8px',borderRadius:'50%',border:'1px solid rgba(0,212,255,0.1)',animation: isVerifying ? 'pulse 2s ease-in-out infinite 0.3s' : 'none'}}/>
                <div style={{position:'absolute',inset:0,display:'flex',alignItems:'center',justifyContent:'center'}}>
                  <svg style={{width:'28px',height:'28px',color:'var(--c-text3)'}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"/>
                  </svg>
                </div>
              </div>
              <div>
                <p style={{fontSize:'0.875rem',color:'var(--c-text2)',fontWeight:500}}>
                  {isIdle           && 'Awaiting action'}
                  {isVerifyingAtt   && 'Scanning for login/logout…'}
                  {isVerifyingBreak && 'Scanning for break action…'}
                </p>
                <p style={{fontFamily:"'Space Mono',monospace",fontSize:'0.65rem',color:'var(--c-text3)',marginTop:'0.375rem',letterSpacing:'0.08em'}}>
                  {isIdle      && 'Press a button above'}
                  {isVerifying && 'Stand in front of the camera'}
                </p>
              </div>
            </div>
          )}

          <div className="card" style={{padding:'1rem 1.25rem'}}>
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:'0.75rem'}}>
              {[
                { label:'Scan Rate',     value:'3s'  },
                { label:'Auto Checkout', value:'15s' },
                { label:'Confidence',    value:'50%' },
              ].map(({label, value}) => (
                <div key={label} style={{textAlign:'center'}}>
                  <div style={{fontFamily:"'Space Mono',monospace",fontSize:'1rem',fontWeight:700,color:'var(--c-accent)',letterSpacing:'-0.02em'}}>{value}</div>
                  <div style={{fontFamily:"'Space Mono',monospace",fontSize:'0.6rem',color:'var(--c-text3)',textTransform:'uppercase',letterSpacing:'0.08em',marginTop:'0.125rem'}}>{label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <style>{`@media (max-width: 768px) { .lg-grid { grid-template-columns: 1fr !important; } }`}</style>
    </div>
  )
}