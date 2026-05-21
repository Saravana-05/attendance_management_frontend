import React, { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../auth'

const MANAGER_NAV = [
  { to: '/',         label: 'Dashboard', end: true, icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z"/></svg> },
  { to: '/employees',label: 'Employees', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"><path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z"/></svg> },
  { to: '/logs',     label: 'Logs',      icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z"/></svg> },
]

const EMPLOYEE_NAV = [
  { to: '/',           label: 'Dashboard',  end: true, icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z"/></svg> },
  { to: '/attendance', label: 'Attendance', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"><path strokeLinecap="round" strokeLinejoin="round" d="M7.5 3.75H6A2.25 2.25 0 003.75 6v1.5M16.5 3.75H18A2.25 2.25 0 0120.25 6v1.5m0 9V18A2.25 2.25 0 0118 20.25h-1.5m-9 0H6A2.25 2.25 0 013.75 18v-1.5M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg> },
  { to: '/my-logs',    label: 'My Logs',    icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z"/></svg> },
  { to: '/leave',      label: 'Leave',      icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75"><path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5"/></svg> },
]

export default function Sidebar({ collapsed, onToggle }) {
  const { user, logout, isManager } = useAuth()
  const navItems = isManager ? MANAGER_NAV : EMPLOYEE_NAV
  const roleColor = isManager ? 'var(--c-accent)' : 'var(--c-success)'
  const roleLabel = isManager ? 'Manager' : 'Employee'
  const roleBg    = isManager ? 'rgba(0,212,255,0.1)' : 'rgba(0,200,150,0.1)'

  return (
    <aside style={{ width: collapsed ? '64px' : '220px', flexShrink:0, background:'rgba(7,8,15,0.97)', borderRight:'1px solid var(--c-border)', display:'flex', flexDirection:'column', height:'100%', transition:'width 0.25s cubic-bezier(0.4,0,0.2,1)', overflow:'hidden' }}>
      {/* Logo */}
      <div style={{ padding:'0 0.75rem', height:'56px', display:'flex', alignItems:'center', gap:'0.625rem', borderBottom:'1px solid var(--c-border)', flexShrink:0, overflow:'hidden' }}>
        <div style={{ width:'32px', height:'32px', borderRadius:'8px', background:'linear-gradient(135deg,var(--c-accent2),var(--c-accent))', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, boxShadow:'0 0 16px rgba(79,110,247,0.35)' }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><path strokeLinecap="round" strokeLinejoin="round" d="M7.5 3.75H6A2.25 2.25 0 003.75 6v1.5M16.5 3.75H18A2.25 2.25 0 0120.25 6v1.5m0 9V18A2.25 2.25 0 0118 20.25h-1.5m-9 0H6A2.25 2.25 0 013.75 18v-1.5M15 12a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
        </div>
        {!collapsed && (
          <div style={{ overflow:'hidden', whiteSpace:'nowrap' }}>
            <div style={{ fontFamily:"'Syne',sans-serif", fontSize:'0.9rem', fontWeight:700, color:'var(--c-text)', letterSpacing:'-0.01em' }}>AttendanceAI</div>
            <div style={{ fontFamily:"'Space Mono',monospace", fontSize:'0.58rem', color:'var(--c-text3)', letterSpacing:'0.06em' }}>v1.0.0</div>
          </div>
        )}
      </div>

      {/* Role badge */}
      {!collapsed && (
        <div style={{ margin:'0.625rem 0.5rem 0', padding:'0.375rem 0.625rem', borderRadius:'0.4rem', background: roleBg, border:`1px solid ${roleColor}22`, display:'flex', alignItems:'center', gap:'0.4rem' }}>
          <span style={{ width:6, height:6, borderRadius:'50%', background: roleColor, boxShadow:`0 0 6px ${roleColor}`, flexShrink:0 }}/>
          <span style={{ fontFamily:"'Space Mono',monospace", fontSize:'0.6rem', color: roleColor, letterSpacing:'0.08em', textTransform:'uppercase' }}>{roleLabel} View</span>
        </div>
      )}

      {/* Nav */}
      <nav style={{ flex:1, padding:'0.625rem 0.5rem', display:'flex', flexDirection:'column', gap:'2px' }}>
        {!collapsed && (
          <p style={{ fontFamily:"'Space Mono',monospace", fontSize:'0.58rem', color:'var(--c-text3)', textTransform:'uppercase', letterSpacing:'0.1em', padding:'0.5rem 0.625rem 0.375rem', whiteSpace:'nowrap' }}>Navigation</p>
        )}
        {navItems.map(item => (
          <NavLink key={item.to} to={item.to} end={item.end} title={collapsed ? item.label : undefined}
            style={({ isActive }) => ({
              display:'flex', alignItems:'center', gap:'0.625rem',
              padding: collapsed ? '0.625rem' : '0.625rem 0.75rem',
              borderRadius:'0.5rem', fontSize:'0.8125rem', fontFamily:"'DM Sans',sans-serif",
              fontWeight: isActive ? 600 : 400,
              color: isActive ? 'var(--c-accent)' : 'var(--c-text2)',
              background: isActive ? 'rgba(0,212,255,0.07)' : 'transparent',
              border: isActive ? '1px solid rgba(0,212,255,0.15)' : '1px solid transparent',
              textDecoration:'none', transition:'all 0.15s',
              justifyContent: collapsed ? 'center' : 'flex-start',
              whiteSpace:'nowrap', overflow:'hidden',
            })}>
            {item.icon}
            {!collapsed && <span>{item.label}</span>}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div style={{ borderTop:'1px solid var(--c-border)', flexShrink:0 }}>
        {!collapsed && (
          <div style={{ padding:'0.75rem', display:'flex', alignItems:'center', gap:'0.5rem', overflow:'hidden' }}>
            <div style={{ width:'28px', height:'28px', borderRadius:'50%', background:'linear-gradient(135deg,var(--c-accent2),var(--c-accent))', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'0.65rem', fontWeight:700, color:'#fff', flexShrink:0 }}>
              {user?.initials || 'U'}
            </div>
            <div style={{ overflow:'hidden', whiteSpace:'nowrap', flex:1 }}>
              <div style={{ fontSize:'0.75rem', fontWeight:600, color:'var(--c-text)', overflow:'hidden', textOverflow:'ellipsis' }}>{user?.name || 'User'}</div>
              <div style={{ fontSize:'0.62rem', color:'var(--c-text3)' }}>{roleLabel}</div>
            </div>
            <button onClick={logout} title="Sign out" style={{ background:'none', border:'none', color:'var(--c-text3)', cursor:'pointer', padding:'0.25rem', flexShrink:0, display:'flex', alignItems:'center' }}
              onMouseEnter={e => e.currentTarget.style.color='var(--c-danger)'}
              onMouseLeave={e => e.currentTarget.style.color='var(--c-text3)'}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9"/></svg>
            </button>
          </div>
        )}
        <button onClick={onToggle} title={collapsed ? 'Expand' : 'Collapse'}
          style={{ width:'100%', padding:'0.75rem', display:'flex', alignItems:'center', justifyContent: collapsed ? 'center' : 'flex-start', gap:'0.5rem', background:'transparent', border:'none', borderTop: collapsed ? 'none' : '1px solid var(--c-border)', color:'var(--c-text3)', cursor:'pointer', fontSize:'0.75rem', fontFamily:"'DM Sans',sans-serif", transition:'color 0.15s' }}
          onMouseEnter={e => e.currentTarget.style.color='var(--c-text)'}
          onMouseLeave={e => e.currentTarget.style.color='var(--c-text3)'}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ flexShrink:0, transition:'transform 0.25s', transform: collapsed ? 'rotate(180deg)' : 'rotate(0deg)' }}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5"/>
          </svg>
          {!collapsed && <span>Collapse</span>}
        </button>
      </div>
    </aside>
  )
}