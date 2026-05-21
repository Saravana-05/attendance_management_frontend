import React, { useState, useEffect } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer
} from 'recharts'
import { fetchDailySummary } from '../api'

function toYMD(d) {
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
  return local.toISOString().split('T')[0]
}

function getDaysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate()
}

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

export default function ReportsPage() {
  const now = new Date()
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth())
  const [selectedYear]  = useState(now.getFullYear())
  const [chartData, setChartData] = useState([])
  const [loading, setLoading]     = useState(false)
  const [totals, setTotals]       = useState({ present: 0, absent: 0, days: 0 })

  useEffect(() => {
    async function loadMonth() {
      setLoading(true)
      const daysInMonth = getDaysInMonth(selectedYear, selectedMonth)
      const todayStr    = toYMD(now)
      const results     = []

      for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = `${selectedYear}-${String(selectedMonth + 1).padStart(2,'0')}-${String(d).padStart(2,'0')}`
        if (dateStr > todayStr) break // don't fetch future dates

        try {
          const data    = await fetchDailySummary(dateStr)
          const records = Array.isArray(data) ? data : (data?.records ?? [])
          const present = records.filter(r => r.loginTime).length
          const absent  = records.length - present
          results.push({ day: String(d), present, absent, date: dateStr })
        } catch {
          results.push({ day: String(d), present: 0, absent: 0, date: dateStr })
        }
      }

      const totalPresent = results.reduce((a, r) => a + r.present, 0)
      const totalAbsent  = results.reduce((a, r) => a + r.absent,  0)
      setTotals({ present: totalPresent, absent: totalAbsent, days: results.length })
      setChartData(results)
      setLoading(false)
    }

    loadMonth()
  }, [selectedMonth, selectedYear])

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null
    return (
      <div style={{ background:'var(--c-surface-s)', border:'1px solid var(--c-border2)', borderRadius:'0.5rem', padding:'0.625rem 0.875rem', fontSize:'0.75rem' }}>
        <p style={{ color:'var(--c-text2)', marginBottom:'0.375rem', fontFamily:"'Space Mono',monospace", fontSize:'0.65rem' }}>Day {label}</p>
        {payload.map(p => (
          <p key={p.name} style={{ color: p.name === 'present' ? 'var(--c-success)' : 'var(--c-danger)', fontWeight:600 }}>
            {p.name === 'present' ? '● Present' : '● Absent'}: {p.value}
          </p>
        ))}
      </div>
    )
  }

  return (
    <div style={{ maxWidth:'1280px', margin:'0 auto', padding:'2rem 1.5rem' }}>

      {/* Page header */}
      <div className="page-rule animate-fade-up" style={{ marginBottom:'2rem' }}>
        <p style={{ fontFamily:"'Space Mono',monospace", fontSize:'0.65rem', color:'var(--c-text3)', textTransform:'uppercase', letterSpacing:'0.12em', marginBottom:'0.375rem' }}>
          Analytics
        </p>
        <h1 style={{ fontFamily:"'Syne',sans-serif", fontSize:'1.75rem', fontWeight:800, color:'var(--c-text)', letterSpacing:'-0.03em', lineHeight:1.1 }}>
          Attendance Reports
        </h1>
        <p style={{ fontSize:'0.875rem', color:'var(--c-text2)', marginTop:'0.375rem' }}>
          Monthly present and absent breakdown
        </p>
      </div>

      {/* Month selector */}
      <div className="card animate-fade-up" style={{ padding:'1rem 1.5rem', marginBottom:'1.5rem', display:'flex', alignItems:'center', gap:'0.75rem', flexWrap:'wrap', animationDelay:'0.05s' }}>
        <span style={{ fontFamily:"'Space Mono',monospace", fontSize:'0.7rem', color:'var(--c-text3)', textTransform:'uppercase', letterSpacing:'0.08em' }}>Month</span>
        <div style={{ display:'flex', gap:'0.375rem', flexWrap:'wrap' }}>
          {MONTHS.map((m, i) => (
            <button
              key={m}
              onClick={() => setSelectedMonth(i)}
              disabled={i > now.getMonth() && selectedYear >= now.getFullYear()}
              style={{
                padding:'0.3rem 0.75rem',
                borderRadius:'0.375rem',
                border: selectedMonth === i ? 'none' : '1px solid var(--c-border)',
                background: selectedMonth === i ? 'linear-gradient(135deg,var(--c-accent2),var(--c-accent))' : 'transparent',
                color: selectedMonth === i ? '#fff' : 'var(--c-text2)',
                fontSize:'0.75rem',
                fontFamily:"'DM Sans',sans-serif",
                cursor: (i > now.getMonth()) ? 'not-allowed' : 'pointer',
                opacity: (i > now.getMonth()) ? 0.3 : 1,
                fontWeight: selectedMonth === i ? 700 : 400,
                transition:'all 0.15s',
              }}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Summary cards */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:'1rem', marginBottom:'1.5rem' }}>
        {[
          { label:'Total Present', value: totals.present, color:'var(--c-success)', glow:'rgba(0,200,150,0.15)', border:'rgba(0,200,150,0.2)' },
          { label:'Total Absent',  value: totals.absent,  color:'var(--c-danger)',  glow:'rgba(255,79,94,0.1)',  border:'rgba(255,79,94,0.2)' },
          { label:'Days Tracked',  value: totals.days,    color:'var(--c-accent)',  glow:'rgba(0,212,255,0.1)',  border:'rgba(0,212,255,0.2)' },
        ].map(({ label, value, color, glow, border }) => (
          <div key={label} className="card animate-slide-in" style={{ padding:'1.25rem 1.5rem', background: glow, borderColor: border }}>
            <p style={{ fontFamily:"'Space Mono',monospace", fontSize:'0.65rem', color:'var(--c-text3)', textTransform:'uppercase', letterSpacing:'0.1em', marginBottom:'0.5rem' }}>{label}</p>
            <p style={{ fontFamily:"'Syne',sans-serif", fontSize:'2rem', fontWeight:800, color, lineHeight:1 }}>
              {loading ? '—' : value}
            </p>
          </div>
        ))}
      </div>

      {/* Bar chart */}
      <div className="card animate-fade-up" style={{ padding:'1.5rem', animationDelay:'0.1s' }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'1.25rem' }}>
          <div>
            <h2 className="section-title">{MONTHS[selectedMonth]} {selectedYear}</h2>
            <p style={{ fontSize:'0.8rem', color:'var(--c-text2)', marginTop:'0.25rem' }}>Daily present vs absent</p>
          </div>
          <div style={{ display:'flex', gap:'1rem' }}>
            {[
              { label:'Present', color:'var(--c-success)' },
              { label:'Absent',  color:'var(--c-danger)' },
            ].map(({ label, color }) => (
              <div key={label} style={{ display:'flex', alignItems:'center', gap:'0.375rem' }}>
                <div style={{ width:'10px', height:'10px', borderRadius:'2px', background: color }}/>
                <span style={{ fontFamily:"'Space Mono',monospace", fontSize:'0.65rem', color:'var(--c-text2)' }}>{label}</span>
              </div>
            ))}
          </div>
        </div>

        {loading ? (
          <div style={{ height:'320px', display:'flex', alignItems:'center', justifyContent:'center' }}>
            <p style={{ fontFamily:"'Space Mono',monospace", fontSize:'0.75rem', color:'var(--c-text3)' }}>Loading data…</p>
          </div>
        ) : chartData.length === 0 ? (
          <div style={{ height:'320px', display:'flex', alignItems:'center', justifyContent:'center' }}>
            <p style={{ fontSize:'0.875rem', color:'var(--c-text2)' }}>No attendance records for this month.</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={chartData} barCategoryGap="30%" barGap={4}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false}/>
              <XAxis
                dataKey="day"
                tick={{ fontFamily:"'Space Mono',monospace", fontSize:10, fill:'var(--c-text3)' }}
                axisLine={{ stroke:'rgba(255,255,255,0.07)' }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontFamily:"'Space Mono',monospace", fontSize:10, fill:'var(--c-text3)' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill:'rgba(255,255,255,0.03)' }}/>
              <Bar dataKey="present" name="present" fill="#00c896" radius={[4,4,0,0]}/>
              <Bar dataKey="absent"  name="absent"  fill="#ff4f5e" radius={[4,4,0,0]}/>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  )
}