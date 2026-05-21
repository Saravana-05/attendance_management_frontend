import React, { useState, useCallback, createContext, useContext } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useFaceApi } from './hooks/useFaceApi'
import { useSSE } from './hooks/useSSE'
import Sidebar from './components/Sidebar'
import { AuthProvider, useAuth } from './auth'
import LoginPage from './pages/LoginPage'

// Manager pages
import DashboardPage  from './pages/DashboardPage'
import AdminPage      from './pages/AdminPage'
import LogsPage       from './pages/LogsPage'

// Employee pages
import AttendancePage         from './pages/AttendancePage'
import EmployeeDashboardPage  from './pages/EmployeeDashboardPage'
import EmployeeLogsPage       from './pages/EmployeeLogsPage'
import LeavePage              from './pages/LeavePage'

export const SessionContext = createContext(null)
export function useSession() { return useContext(SessionContext) }

function LoadingScreen({ progress, error }) {
  return (
    <div style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'var(--c-bg)' }}>
      <div className="card" style={{ padding:'2.5rem', width:'340px', textAlign:'center' }}>
        <div style={{ width:'48px', height:'48px', borderRadius:'12px', background:'linear-gradient(135deg,var(--c-accent2),var(--c-accent))', display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 1.25rem', boxShadow:'0 0 20px rgba(79,110,247,0.35)' }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 3.75H6A2.25 2.25 0 003.75 6v1.5M16.5 3.75H18A2.25 2.25 0 0120.25 6v1.5m0 9V18A2.25 2.25 0 0118 20.25h-1.5m-9 0H6A2.25 2.25 0 013.75 18v-1.5M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
          </svg>
        </div>
        <h1 style={{ fontFamily:"'Syne',sans-serif", fontSize:'1.25rem', fontWeight:700, color:'var(--c-text)', marginBottom:'1.25rem' }}>AttendanceAI</h1>
        {error ? (
          <p style={{ color:'var(--c-danger)', fontSize:'0.8rem' }}>{error}</p>
        ) : (
          <>
            <div style={{ height:'2px', background:'var(--c-border)', borderRadius:'2px', overflow:'hidden', marginBottom:'0.75rem' }}>
              <div className="load-bar" style={{ height:'100%', background:'linear-gradient(90deg,var(--c-accent2),var(--c-accent))', borderRadius:'2px' }}/>
            </div>
            <p style={{ fontSize:'0.7rem', color:'var(--c-text3)', fontFamily:"'Space Mono',monospace" }}>{progress}</p>
          </>
        )}
      </div>
    </div>
  )
}

function Layout({ children }) {
  const [collapsed, setCollapsed] = useState(false)
  const { user } = useAuth()

  return (
    <div style={{ minHeight:'100vh', display:'flex', flexDirection:'column' }}>
      <header style={{ background:'rgba(7,8,15,0.9)', backdropFilter:'blur(20px)', WebkitBackdropFilter:'blur(20px)', borderBottom:'1px solid var(--c-border)', position:'sticky', top:0, zIndex:50 }}>
        <div style={{ padding:'0 1.5rem', height:'54px', display:'flex', alignItems:'center', justifyContent:'space-between' }}>
          <div style={{ display:'flex', alignItems:'center', gap:'0.5rem' }}>
            <div style={{ width:'6px', height:'6px', borderRadius:'50%', background:'var(--c-success)', boxShadow:'0 0 8px var(--c-success)', animation:'pulse 2s ease-in-out infinite' }}/>
            <span style={{ fontFamily:"'Space Mono',monospace", fontSize:'0.68rem', color:'var(--c-text2)' }}>
              {new Date().toLocaleDateString('en-GB', { weekday:'short', day:'numeric', month:'short', year:'numeric' })}
            </span>
          </div>
          {user && (
            <div style={{ display:'flex', alignItems:'center', gap:'0.5rem' }}>
              <span style={{ fontFamily:"'Space Mono',monospace", fontSize:'0.65rem', color: user.role === 'manager' ? 'var(--c-accent)' : 'var(--c-success)', background: user.role === 'manager' ? 'rgba(0,212,255,0.1)' : 'rgba(0,200,150,0.1)', padding:'0.2rem 0.6rem', borderRadius:'4px', border: `1px solid ${user.role === 'manager' ? 'rgba(0,212,255,0.2)' : 'rgba(0,200,150,0.2)'}` }}>
                {user.role === 'manager' ? '⚙ Manager' : '👤 Employee'}
              </span>
            </div>
          )}
        </div>
      </header>
      <div style={{ flex:1, display:'flex', height:'calc(100vh - 54px)', overflow:'hidden' }}>
        <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(c => !c)} />
        <main style={{ flex:1, overflowY:'auto' }}>{children}</main>
      </div>
    </div>
  )
}

function AppRoutes() {
  const { user, login, isManager, isEmployee } = useAuth()
  const { loaded, error, progress } = useFaceApi()
  useSSE()

  const [mode, setMode] = useState('idle')
  const startAttendance = useCallback(() => setMode('verifying-attendance'), [])
  const startBreakScan  = useCallback(() => setMode('verifying-break'),      [])
  const resetMode       = useCallback(() => setMode('idle'),                 [])

  if (!loaded) return <LoadingScreen progress={progress} error={error} />
  if (!user)   return <LoginPage onLogin={login} />

  return (
    <SessionContext.Provider value={{ mode, startAttendance, startBreakScan, resetMode }}>
      <BrowserRouter>
        <Layout>
          <Routes>
            {isManager ? (
              <>
                <Route path="/"          element={<DashboardPage />} />
                <Route path="/employees" element={<AdminPage />} />
                <Route path="/logs"      element={<LogsPage />} />
                <Route path="*"          element={<Navigate to="/" replace />} />
              </>
            ) : (
              <>
                <Route path="/"           element={<EmployeeDashboardPage />} />
                <Route path="/attendance" element={<AttendancePage />} />
                <Route path="/my-logs"    element={<EmployeeLogsPage />} />
                <Route path="/leave"      element={<LeavePage />} />
                <Route path="*"           element={<Navigate to="/" replace />} />
              </>
            )}
          </Routes>
        </Layout>
      </BrowserRouter>
    </SessionContext.Provider>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  )
}