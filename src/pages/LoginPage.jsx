import React, { useState } from 'react'
import { authenticate } from '../auth'

export default function LoginPage({ onLogin }) {
  const [email,    setEmail]    = useState('')
  const [password, setPassword] = useState('')
  const [error,    setError]    = useState('')
  const [loading,  setLoading]  = useState(false)
  const [showPass, setShowPass] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError(''); setLoading(true)
    try {
      const user = await authenticate(email.trim(), password)
      if (user) { onLogin(user) }
      else { setError('Invalid email or password. Please try again.') }
    } catch { setError('Login failed. Please try again.') }
    finally { setLoading(false) }
  }

  const fieldStyle = {
    width: '100%', padding: '0.75rem 1rem',
    background: 'rgba(255,255,255,0.04)',
    border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: '0.5rem', color: 'var(--c-text)',
    fontSize: '0.875rem', fontFamily: "'DM Sans',sans-serif",
    outline: 'none', transition: 'border-color 0.15s', boxSizing: 'border-box',
  }

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--c-bg)',
      backgroundImage: 'radial-gradient(ellipse at 20% 50%, rgba(79,110,247,0.08) 0%, transparent 60%), radial-gradient(ellipse at 80% 20%, rgba(0,212,255,0.06) 0%, transparent 50%)',
    }}>
      <div style={{ width: '100%', maxWidth: '420px', padding: '1.5rem' }}>

        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
          <div style={{
            width: '52px', height: '52px', borderRadius: '14px',
            background: 'linear-gradient(135deg,var(--c-accent2),var(--c-accent))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 1rem', boxShadow: '0 0 24px rgba(79,110,247,0.4)',
          }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 3.75H6A2.25 2.25 0 003.75 6v1.5M16.5 3.75H18A2.25 2.25 0 0120.25 6v1.5m0 9V18A2.25 2.25 0 0118 20.25h-1.5m-9 0H6A2.25 2.25 0 013.75 18v-1.5M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
            </svg>
          </div>
          <h1 style={{ fontFamily: "'Syne',sans-serif", fontSize: '1.5rem', fontWeight: 800, color: 'var(--c-text)', letterSpacing: '-0.03em' }}>
            AttendanceAI
          </h1>
          <p style={{ fontSize: '0.8rem', color: 'var(--c-text3)', marginTop: '0.25rem' }}>
            Sign in to your workspace
          </p>
        </div>

        {/* Card */}
        <div style={{
          background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)',
          borderRadius: '1rem', padding: '2rem',
          boxShadow: '0 24px 64px rgba(0,0,0,0.4)',
        }}>
          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', fontSize: '0.75rem', fontFamily: "'Space Mono',monospace", color: 'var(--c-text3)', letterSpacing: '0.08em', marginBottom: '0.5rem' }}>
                EMAIL
              </label>
              <input
                type="email" value={email} onChange={e => setEmail(e.target.value)}
                placeholder="you@company.com" required style={fieldStyle}
                onFocus={e => e.target.style.borderColor = 'rgba(0,212,255,0.4)'}
                onBlur={e => e.target.style.borderColor = 'rgba(255,255,255,0.1)'}
              />
            </div>

            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontSize: '0.75rem', fontFamily: "'Space Mono',monospace", color: 'var(--c-text3)', letterSpacing: '0.08em', marginBottom: '0.5rem' }}>
                PASSWORD
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPass ? 'text' : 'password'} value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••" required style={{ ...fieldStyle, paddingRight: '2.75rem' }}
                  onFocus={e => e.target.style.borderColor = 'rgba(0,212,255,0.4)'}
                  onBlur={e => e.target.style.borderColor = 'rgba(255,255,255,0.1)'}
                />
                <button type="button" onClick={() => setShowPass(v => !v)} style={{
                  position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', color: 'var(--c-text3)', cursor: 'pointer', padding: '0.25rem',
                }}>
                  {showPass ? (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                  ) : (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div style={{
                padding: '0.625rem 0.875rem', borderRadius: '0.5rem',
                background: 'rgba(255,79,94,0.1)', border: '1px solid rgba(255,79,94,0.25)',
                color: 'var(--c-danger)', fontSize: '0.8rem', marginBottom: '1.25rem',
              }}>
                {error}
              </div>
            )}

            <button type="submit" disabled={loading} style={{
              width: '100%', padding: '0.8rem',
              background: loading ? 'rgba(79,110,247,0.4)' : 'linear-gradient(135deg,var(--c-accent2),var(--c-accent))',
              border: 'none', borderRadius: '0.5rem',
              color: '#fff', fontSize: '0.875rem', fontWeight: 600,
              fontFamily: "'DM Sans',sans-serif", cursor: loading ? 'not-allowed' : 'pointer',
              transition: 'opacity 0.15s', boxShadow: '0 0 20px rgba(0,212,255,0.2)',
            }}>
              {loading ? 'Signing in…' : 'Sign In'}
            </button>
          </form>
        </div>

        {/* Demo hint */}
        <div style={{
          marginTop: '1.25rem', padding: '1rem 1.25rem',
          background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)',
          borderRadius: '0.75rem',
        }}>
          <p style={{ fontSize: '0.7rem', fontFamily: "'Space Mono',monospace", color: 'var(--c-text3)', letterSpacing: '0.06em', marginBottom: '0.5rem' }}>
            DEMO CREDENTIALS
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.375rem' }}>
            <p style={{ fontSize: '0.75rem', color: 'var(--c-text2)' }}>
              <span style={{ color: 'var(--c-accent)' }}>Manager:</span> priya@company.com / manager123
            </p>
            <p style={{ fontSize: '0.75rem', color: 'var(--c-text2)' }}>
              <span style={{ color: 'var(--c-success)' }}>Employee:</span> [firstname]@company.com / emp123
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}