import React, { useState } from 'react'
import { useAuth } from '../auth'
import { submitLeaveRequest } from '../api'

const LEAVE_TYPES = ['Casual', 'Sick', 'Other']

function today() {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().split('T')[0]
}

function dayCount(from, to) {
  if (!from || !to) return 0
  const diff = (new Date(to) - new Date(from)) / 86400000
  return diff < 0 ? 0 : diff + 1
}

export default function LeavePage() {
  const { user } = useAuth()

  const [leaveType, setLeaveType] = useState('Casual')
  const [fromDate,  setFromDate]  = useState(today())
  const [toDate,    setToDate]    = useState(today())
  const [reason,    setReason]    = useState('')
  const [loading,   setLoading]   = useState(false)
  const [error,     setError]     = useState(null)
  const [success,   setSuccess]   = useState(false)

  const days = dayCount(fromDate, toDate)

  async function handleSubmit() {
    if (new Date(toDate) < new Date(fromDate)) {
      setError('"To" date cannot be before "From" date.')
      return
    }
    setLoading(true)
    setError(null)
    try {
      await submitLeaveRequest({
        employeeId:   Number(user.id),
        employeeName: user.name,
        leaveType,
        fromDate,
        toDate,
        reason: reason.trim() || null,
      })
      setSuccess(true)
      setReason('')
      setFromDate(today())
      setToDate(today())
      setLeaveType('Casual')
      setTimeout(() => setSuccess(false), 4000)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  const inputStyle = {
    width: '100%', background: 'rgba(255,255,255,0.04)',
    border: '1px solid var(--c-border2)', borderRadius: '0.5rem',
    color: 'var(--c-text)', padding: '0.55rem 0.75rem',
    fontSize: '0.875rem', fontFamily: "'DM Sans', sans-serif",
    outline: 'none', boxSizing: 'border-box',
  }
  const labelStyle = {
    fontSize: '0.72rem', fontFamily: "'Space Mono', monospace",
    color: 'var(--c-text3)', textTransform: 'uppercase',
    letterSpacing: '0.08em', marginBottom: '0.4rem', display: 'block',
  }

  return (
    <div style={{ maxWidth: 560, margin: '0 auto', padding: '2rem 1.5rem' }}>

      {/* Header */}
      <div style={{ marginBottom: '2rem' }}>
        <p style={{ fontFamily: "'Space Mono', monospace", fontSize: '0.62rem', color: 'var(--c-text3)', textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: '0.375rem' }}>
          Leave
        </p>
        <h1 style={{ fontFamily: "'Syne', sans-serif", fontSize: '1.75rem', fontWeight: 800, color: 'var(--c-text)', letterSpacing: '-0.03em' }}>
          Apply for Leave
        </h1>
      </div>

      <div className="card" style={{ padding: '1.5rem' }}>

        {/* Leave type */}
        <div style={{ marginBottom: '1.25rem' }}>
          <label style={labelStyle}>Leave Type</label>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {LEAVE_TYPES.map(t => (
              <button key={t} onClick={() => setLeaveType(t)} style={{
                padding: '0.4rem 1rem', borderRadius: '999px', fontSize: '0.8rem',
                fontFamily: "'DM Sans', sans-serif", cursor: 'pointer', fontWeight: 500,
                border: leaveType === t ? '1px solid var(--c-accent)' : '1px solid var(--c-border2)',
                background: leaveType === t ? 'rgba(0,212,255,0.12)' : 'rgba(255,255,255,0.04)',
                color: leaveType === t ? 'var(--c-accent)' : 'var(--c-text2)',
                transition: 'all 0.15s',
              }}>
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Dates */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
          <div>
            <label style={labelStyle}>From</label>
            <input type="date" value={fromDate} min={today()}
              onChange={e => { setFromDate(e.target.value); setError(null) }} style={inputStyle} />
          </div>
          <div>
            <label style={labelStyle}>To</label>
            <input type="date" value={toDate} min={fromDate}
              onChange={e => { setToDate(e.target.value); setError(null) }} style={inputStyle} />
          </div>
        </div>

        {days > 0 && (
          <p style={{ fontFamily: "'Space Mono', monospace", fontSize: '0.72rem', color: 'var(--c-accent)', marginBottom: '1.25rem' }}>
            {days} day{days !== 1 ? 's' : ''}
          </p>
        )}

        {/* Reason */}
        <div style={{ marginBottom: '1.25rem' }}>
          <label style={labelStyle}>Reason (optional)</label>
          <textarea rows={3} value={reason} onChange={e => setReason(e.target.value)}
            placeholder="Brief reason for leave..."
            style={{ ...inputStyle, resize: 'vertical', minHeight: '72px' }} />
        </div>

        {error && (
          <p style={{ fontSize: '0.8rem', color: 'var(--c-danger)', marginBottom: '1rem' }}>{error}</p>
        )}

        {success && (
          <p style={{ fontSize: '0.8rem', color: 'var(--c-success)', marginBottom: '1rem' }}>
            ✓ Leave request submitted successfully.
          </p>
        )}

        <button onClick={handleSubmit} disabled={loading || days === 0} style={{
          width: '100%', padding: '0.65rem', borderRadius: '0.5rem',
          background: loading || days === 0 ? 'rgba(0,212,255,0.06)' : 'rgba(0,212,255,0.15)',
          border: '1px solid rgba(0,212,255,0.3)',
          color: loading || days === 0 ? 'var(--c-text3)' : 'var(--c-accent)',
          fontFamily: "'DM Sans', sans-serif", fontSize: '0.875rem', fontWeight: 600,
          cursor: loading || days === 0 ? 'not-allowed' : 'pointer', transition: 'all 0.15s',
        }}>
          {loading ? 'Submitting…' : 'Submit Leave Request'}
        </button>

      </div>
    </div>
  )
}