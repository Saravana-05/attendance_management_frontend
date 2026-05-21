import React from 'react'

export default function EmployeeCard({ matchData }) {
  if (!matchData) return null
  const { employee, record, alreadyIn } = matchData

  const statusLabel = record.logoutTime ? 'Checked Out' : alreadyIn ? 'Session Active' : 'Checked In'
  const isActive = !record.logoutTime

  return (
    <div className="card animate-fade-up" style={{
      border: isActive ? '1px solid rgba(0,200,150,0.25)' : '1px solid var(--c-border)',
      boxShadow: isActive ? '0 0 30px rgba(0,200,150,0.06)' : 'none',
    }}>
      {/* Status bar */}
      <div style={{
        padding:'0.625rem 1.25rem',
        borderBottom:'1px solid var(--c-border)',
        display:'flex',alignItems:'center',justifyContent:'space-between',
        background: isActive ? 'rgba(0,200,150,0.05)' : 'rgba(255,255,255,0.02)',
      }}>
        <div style={{display:'flex',alignItems:'center',gap:'0.5rem'}}>
          <div style={{
            width:'8px',height:'8px',borderRadius:'50%',
            background: isActive ? 'var(--c-success)' : 'var(--c-text3)',
            boxShadow: isActive ? '0 0 8px var(--c-success)' : 'none',
            animation: isActive ? 'pulse 2s ease-in-out infinite' : 'none',
          }}/>
          <span style={{
            fontFamily:"'Space Mono',monospace",
            fontSize:'0.65rem',
            fontWeight: 400,
            color: isActive ? 'var(--c-success)' : 'var(--c-text3)',
            textTransform:'uppercase',
            letterSpacing:'0.1em',
          }}>
            {statusLabel}
          </span>
        </div>
        <span style={{
          fontFamily:"'Space Mono',monospace",
          fontSize:'0.6rem',
          color:'var(--c-text3)',
        }}>
          ID #{employee.id}
        </span>
      </div>

      {/* Employee info */}
      <div style={{padding:'1.25rem',display:'flex',alignItems:'center',gap:'1rem'}}>
        {employee.photo ? (
          <img
            src={employee.photo}
            alt={employee.name}
            style={{
              width:'60px',height:'60px',
              objectFit:'cover',
              borderRadius:'50%',
              border: isActive ? '2px solid rgba(0,200,150,0.4)' : '2px solid var(--c-border)',
              boxShadow: isActive ? '0 0 16px rgba(0,200,150,0.15)' : 'none',
            }}
          />
        ) : (
          <div style={{
            width:'60px',height:'60px',borderRadius:'50%',
            background:'linear-gradient(135deg,var(--c-accent2),var(--c-accent))',
            display:'flex',alignItems:'center',justifyContent:'center',
            fontSize:'1.25rem',fontWeight:700,color:'white',
            fontFamily:"'Syne',sans-serif",
            boxShadow:'0 0 20px var(--c-accent2-glow)',
          }}>
            {employee.name.charAt(0).toUpperCase()}
          </div>
        )}
        <div style={{flex:1,minWidth:0}}>
          <h3 style={{fontFamily:"'Syne',sans-serif",fontSize:'1.25rem',fontWeight:700,color:'var(--c-text)',letterSpacing:'-0.02em',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
            {employee.name}
          </h3>
          <p style={{fontFamily:"'Space Mono',monospace",fontSize:'0.65rem',color:'var(--c-text3)',marginTop:'0.25rem',letterSpacing:'0.08em'}}>
            Employee · Face ID Verified
          </p>
        </div>
        <div style={{
          padding:'0.375rem 0.875rem',
          borderRadius:'100px',
          background: isActive ? 'var(--c-success-glow)' : 'rgba(255,255,255,0.03)',
          border: isActive ? '1px solid rgba(0,200,150,0.25)' : '1px solid var(--c-border)',
        }}>
          <span style={{
            fontFamily:"'Space Mono',monospace",
            fontSize:'0.6rem',
            color: isActive ? 'var(--c-success)' : 'var(--c-text3)',
            textTransform:'uppercase',
            letterSpacing:'0.1em',
          }}>
            {isActive ? 'Active' : 'Out'}
          </span>
        </div>
      </div>

      {/* Times grid */}
      <div style={{padding:'0 1.25rem 1.25rem',display:'grid',gridTemplateColumns:'1fr 1fr',gap:'0.75rem'}}>
        {[
          { label:'Check In', value: record.loginTime || '—', accent: true },
          { label:'Check Out', value: record.logoutTime || '—', accent: false },
        ].map(({label, value, accent}) => (
          <div key={label} style={{
            background:'rgba(255,255,255,0.025)',
            border:'1px solid var(--c-border)',
            borderRadius:'0.5rem',
            padding:'0.875rem',
          }}>
            <p style={{fontFamily:"'Space Mono',monospace",fontSize:'0.6rem',color:'var(--c-text3)',textTransform:'uppercase',letterSpacing:'0.1em',marginBottom:'0.375rem'}}>
              {label}
            </p>
            <p style={{fontFamily:"'Space Mono',monospace",fontSize:'0.9375rem',fontWeight:700,color: accent && value !== '—' ? 'var(--c-accent)' : 'var(--c-text)',letterSpacing:'-0.01em'}}>
              {value}
            </p>
          </div>
        ))}
      </div>

      {isActive && (
        <div style={{padding:'0 1.25rem 1rem',textAlign:'center'}}>
          <p style={{fontFamily:"'Space Mono',monospace",fontSize:'0.6rem',color:'var(--c-text3)',letterSpacing:'0.06em'}}>
            Auto check-out after 15s of absence
          </p>
        </div>
      )}
    </div>
  )
}