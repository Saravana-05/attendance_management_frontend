import React, { useState, useEffect } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from 'recharts'
import { fetchDailySummary } from '../api'

function toYMD(d) {
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
  return local.toISOString().split('T')[0]
}

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

function StatCard({ label, value, sub, color, glowColor, icon, delay = '0s' }) {
  return (
    <div
      className="card stat-card animate-fade-up"
      style={{
        padding: '1.25rem 1.5rem',
        animationDelay: delay,
        borderColor: glowColor ? `${glowColor}33` : undefined,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '0.875rem' }}>
        <p style={{
          fontFamily: "'Space Mono',monospace",
          fontSize: '0.62rem',
          color: 'var(--c-text3)',
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
        }}>
          {label}
        </p>
        <div style={{
          width: '32px', height: '32px', borderRadius: '8px',
          background: glowColor ? `${glowColor}18` : 'rgba(255,255,255,0.04)',
          border: `1px solid ${glowColor ? `${glowColor}30` : 'var(--c-border)'}`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: color || 'var(--c-text2)',
          flexShrink: 0,
        }}>
          {icon}
        </div>
      </div>
      <p style={{
        fontFamily: "'Syne',sans-serif",
        fontSize: '2rem',
        fontWeight: 800,
        color: color || 'var(--c-text)',
        lineHeight: 1,
        letterSpacing: '-0.03em',
      }}>
        {value}
      </p>
      {sub && (
        <p style={{ fontSize: '0.75rem', color: 'var(--c-text3)', marginTop: '0.375rem' }}>{sub}</p>
      )}
    </div>
  )
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div style={{
      background: 'var(--c-surface-s)',
      border: '1px solid var(--c-border2)',
      borderRadius: '0.5rem',
      padding: '0.625rem 0.875rem',
    }}>
      <p style={{ fontFamily:"'Space Mono',monospace", fontSize:'0.62rem', color:'var(--c-text2)', marginBottom:'0.375rem' }}>
        Day {label}
      </p>
      {payload.map(p => (
        <p key={p.name} style={{ fontSize:'0.75rem', fontWeight:600, color: p.name === 'present' ? 'var(--c-success)' : 'var(--c-danger)', marginTop:'2px' }}>
          {p.name === 'present' ? '● Present' : '● Absent'}: {p.value}
        </p>
      ))}
    </div>
  )
}

export default function DashboardPage() {
  const now   = new Date()
  const today = toYMD(now)

  const [todayStats, setTodayStats]   = useState({ present: 0, absent: 0, total: 0 })
  const [chartData,  setChartData]    = useState([])
  const [selMonth,   setSelMonth]     = useState(now.getMonth())
  const [loading,    setLoading]      = useState(true)
  const [chartLoad,  setChartLoad]    = useState(true)

  /* ── Today's summary ── */
  useEffect(() => {
    fetchDailySummary(today)
      .then(data => {
        const records = Array.isArray(data) ? data : (data?.records ?? [])
        const present = records.filter(r => r.loginTime).length
        setTodayStats({ present, absent: records.length - present, total: records.length })
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [today])

  /* ── Monthly chart data ── */
  useEffect(() => {
    async function loadMonth() {
      setChartLoad(true)
      const year  = now.getFullYear()
      const daysInMonth = new Date(year, selMonth + 1, 0).getDate()
      const results = []

      for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = `${year}-${String(selMonth + 1).padStart(2,'0')}-${String(d).padStart(2,'0')}`
        if (dateStr > today) break
        try {
          const data    = await fetchDailySummary(dateStr)
          const records = Array.isArray(data) ? data : (data?.records ?? [])
          const present = records.filter(r => r.loginTime).length
          results.push({ day: String(d), present, absent: records.length - present })
        } catch {
          results.push({ day: String(d), present: 0, absent: 0 })
        }
      }
      setChartData(results)
      setChartLoad(false)
    }
    loadMonth()
  }, [selMonth])

  const attendanceRate = todayStats.total > 0
    ? Math.round((todayStats.present / todayStats.total) * 100)
    : 0

  return (
    <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '2rem 1.5rem' }}>

      {/* Page header */}
      <div className="page-rule animate-fade-up" style={{ marginBottom: '2rem' }}>
        <p style={{ fontFamily:"'Space Mono',monospace", fontSize:'0.62rem', color:'var(--c-text3)', textTransform:'uppercase', letterSpacing:'0.12em', marginBottom:'0.375rem' }}>
          Overview
        </p>
        <h1 style={{ fontFamily:"'Syne',sans-serif", fontSize:'1.75rem', fontWeight:800, color:'var(--c-text)', letterSpacing:'-0.03em', lineHeight:1.1 }}>
          Dashboard
        </h1>
        <p style={{ fontSize:'0.875rem', color:'var(--c-text2)', marginTop:'0.375rem' }}>
          {now.toLocaleDateString('en-GB', { weekday:'long', day:'numeric', month:'long', year:'numeric' })}
        </p>
      </div>

      {/* Stat cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '1rem', marginBottom: '1.5rem' }} className="stats-grid">
        <StatCard
          label="Present Today"
          value={loading ? '—' : todayStats.present}
          sub={`of ${todayStats.total} employees`}
          color="var(--c-success)"
          glowColor="#00c896"
          delay="0s"
          icon={
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
            </svg>
          }
        />
        <StatCard
          label="Absent Today"
          value={loading ? '—' : todayStats.absent}
          sub="absent"
          color="var(--c-danger)"
          glowColor="#ff4f5e"
          delay="0.05s"
          icon={
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 9.75l4.5 4.5m0-4.5l-4.5 4.5M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
            </svg>
          }
        />
        <StatCard
          label="Attendance Rate"
          value={loading ? '—' : `${attendanceRate}%`}
          sub="today"
          color="var(--c-accent)"
          glowColor="#00d4ff"
          delay="0.1s"
          icon={
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18L9 11.25l4.306 4.307a11.95 11.95 0 015.814-5.519l2.74-1.22m0 0l-5.94-2.28m5.94 2.28l-2.28 5.941"/>
            </svg>
          }
        />
        <StatCard
          label="Total Employees"
          value={loading ? '—' : todayStats.total}
          sub="registered"
          delay="0.15s"
          icon={
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z"/>
            </svg>
          }
        />
      </div>

      {/* Monthly bar chart */}
      <div className="card animate-fade-up" style={{ padding: '1.5rem', animationDelay: '0.2s' }}>

        {/* Chart header */}
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'1.25rem', flexWrap:'wrap', gap:'0.75rem' }}>
          <div>
            <h2 className="section-title">Monthly Attendance</h2>
            <p style={{ fontSize:'0.8rem', color:'var(--c-text2)', marginTop:'0.25rem' }}>
              Daily present vs absent — {MONTHS[selMonth]} {now.getFullYear()}
            </p>
          </div>

          <div style={{ display:'flex', alignItems:'center', gap:'1rem' }}>
            {/* Legend */}
            <div style={{ display:'flex', gap:'0.875rem' }}>
              {[
                { label:'Present', color:'var(--c-success)' },
                { label:'Absent',  color:'var(--c-danger)'  },
              ].map(({ label, color }) => (
                <div key={label} style={{ display:'flex', alignItems:'center', gap:'0.375rem' }}>
                  <div style={{ width:'9px', height:'9px', borderRadius:'2px', background: color, flexShrink:0 }}/>
                  <span style={{ fontFamily:"'Space Mono',monospace", fontSize:'0.62rem', color:'var(--c-text2)' }}>{label}</span>
                </div>
              ))}
            </div>

            {/* Month tabs */}
            <div style={{ display:'flex', gap:'0.25rem' }}>
              {MONTHS.slice(0, now.getMonth() + 1).map((m, i) => (
                <button
                  key={m}
                  onClick={() => setSelMonth(i)}
                  style={{
                    padding: '0.3rem 0.625rem',
                    borderRadius: '0.375rem',
                    border: 'none',
                    background: selMonth === i ? 'linear-gradient(135deg,var(--c-accent2),var(--c-accent))' : 'rgba(255,255,255,0.04)',
                    color: selMonth === i ? '#fff' : 'var(--c-text2)',
                    fontSize: '0.72rem',
                    fontFamily: "'Space Mono',monospace",
                    cursor: 'pointer',
                    fontWeight: selMonth === i ? 700 : 400,
                    transition: 'all 0.15s',
                    boxShadow: selMonth === i ? '0 0 10px rgba(0,212,255,0.2)' : 'none',
                  }}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Chart */}
        {chartLoad ? (
          <div style={{ height:'300px', display:'flex', alignItems:'center', justifyContent:'center' }}>
            <p style={{ fontFamily:"'Space Mono',monospace", fontSize:'0.72rem', color:'var(--c-text3)' }}>
              Loading chart…
            </p>
          </div>
        ) : chartData.length === 0 ? (
          <div style={{ height:'300px', display:'flex', alignItems:'center', justifyContent:'center' }}>
            <p style={{ fontSize:'0.875rem', color:'var(--c-text2)' }}>No records for this month yet.</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={chartData} barCategoryGap="35%" barGap={3}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false}/>
              <XAxis
                dataKey="day"
                tick={{ fontFamily:"'Space Mono',monospace", fontSize:10, fill:'#3e4560' }}
                axisLine={{ stroke:'rgba(255,255,255,0.07)' }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontFamily:"'Space Mono',monospace", fontSize:10, fill:'#3e4560' }}
                axisLine={false}
                tickLine={false}
                width={28}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill:'rgba(255,255,255,0.03)' }}/>
              <Bar dataKey="present" name="present" fill="#00c896" radius={[4,4,0,0]}/>
              <Bar dataKey="absent"  name="absent"  fill="#ff4f5e" radius={[4,4,0,0]}/>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      <style>{`
        @media (max-width: 900px) {
          .stats-grid { grid-template-columns: repeat(2,1fr) !important; }
        }
        @media (max-width: 540px) {
          .stats-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  )
}