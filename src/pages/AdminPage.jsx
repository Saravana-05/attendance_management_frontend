import React, { useState, useEffect, useRef } from 'react'
import * as faceapi from 'face-api.js'
import { getAllEmployees } from '../db/indexeddb'
import { addEmployee, deleteEmployee } from '../api'

export default function AdminPage() {
  const [employees, setEmployees] = useState([])
  const [name, setName]           = useState('')
  const [photoFile, setPhotoFile] = useState(null)
  const [preview, setPreview]     = useState(null)
  const [loading, setLoading]     = useState(false)
  const [error, setError]         = useState('')
  const [success, setSuccess]     = useState('')
  const fileRef = useRef(null)

  // ── Read employees from IndexedDB (SSE keeps it fresh) ──────────────────
  async function fetchEmployees() {
    const list = await getAllEmployees()
    setEmployees(list)
  }

  useEffect(() => {
    fetchEmployees()
    // useSSE (in App.jsx) dispatches 'db-updated' whenever IndexedDB changes
    window.addEventListener('db-updated', fetchEmployees)
    return () => window.removeEventListener('db-updated', fetchEmployees)
  }, [])

  function handleFileChange(e) {
    const file = e.target.files[0]
    if (!file) return
    setPhotoFile(file)
    setPreview(URL.createObjectURL(file))
    setError('')
  }

  // ── Register: POST → PostgreSQL → SSE → IndexedDB (don't touch IDB here) ──
  async function handleSubmit(e) {
    e.preventDefault()
    setError(''); setSuccess('')
    if (!name.trim()) { setError('Please enter a name.'); return }
    if (!photoFile)   { setError('Please upload a photo.'); return }
    setLoading(true)
    try {
      const imgUrl = URL.createObjectURL(photoFile)
      const img = await faceapi.fetchImage(imgUrl)
      const detection = await faceapi
        .detectSingleFace(img, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.4 }))
        .withFaceLandmarks()
        .withFaceDescriptor()

      if (!detection) {
        setError('No face detected. Please use a clear, front-facing photograph.')
        setLoading(false)
        return
      }

      const base64 = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload  = () => resolve(reader.result)
        reader.onerror = reject
        reader.readAsDataURL(photoFile)
      })

      // 1️⃣  POST to backend → saves in PostgreSQL
      // 2️⃣  Backend publishes SSE event "employee_created"
      // 3️⃣  useSSE.js receives event → calls upsertEmployee() → writes to IndexedDB
      // 4️⃣  useSSE.js dispatches 'db-updated' → fetchEmployees() re-reads IndexedDB
      const result = await addEmployee({
        name: name.trim(),
        photo: base64,
        encoding: Array.from(detection.descriptor),
      })

      if (result && result.id) {
        setSuccess(`${name.trim()} registered successfully.`)
      } else {
        setError('Server error: employee not saved. Check backend logs.')
      }

      setName(''); setPhotoFile(null); setPreview(null)
      if (fileRef.current) fileRef.current.value = ''

    } catch (err) {
      console.error(err)
      setError('An error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // ── Delete: DELETE → PostgreSQL → SSE → IndexedDB (don't touch IDB here) ──
  async function handleDelete(id, empName) {
    if (!confirm(`Remove ${empName}? This will also delete their attendance records.`)) return
    setError(''); setSuccess('')
    try {
      // 1️⃣  DELETE request → backend removes from PostgreSQL
      // 2️⃣  Backend publishes SSE event "employee_deleted"
      // 3️⃣  useSSE.js receives event → calls removeEmployee() → removes from IndexedDB
      // 4️⃣  useSSE.js dispatches 'db-updated' → fetchEmployees() re-reads IndexedDB
      await deleteEmployee(id)
      setSuccess(`${empName} removed from system.`)
      // ❌ DO NOT call removeEmployee(id) here — SSE handles the IndexedDB cleanup
    } catch (err) {
      console.error(err)
      setError('Failed to delete employee.')
    }
  }

  return (
    <div style={{maxWidth:'1280px',margin:'0 auto',padding:'2rem 1.5rem'}}>

      {/* Page header */}
      <div className="page-rule animate-fade-up" style={{marginBottom:'2rem'}}>
        <p style={{fontFamily:"'Space Mono',monospace",fontSize:'0.65rem',color:'var(--c-text3)',textTransform:'uppercase',letterSpacing:'0.12em',marginBottom:'0.375rem'}}>
          Administration
        </p>
        <h1 style={{fontFamily:"'Syne',sans-serif",fontSize:'1.75rem',fontWeight:800,color:'var(--c-text)',letterSpacing:'-0.03em',lineHeight:1.1}}>
          Employee Management
        </h1>
        <p style={{fontSize:'0.875rem',color:'var(--c-text2)',marginTop:'0.375rem'}}>
          Register personnel and manage face recognition profiles
        </p>
      </div>

      <div style={{display:'grid',gridTemplateColumns:'2fr 3fr',gap:'1.5rem',alignItems:'start'}}
           className="admin-grid">

        {/* Registration form */}
        <div className="card animate-slide-in" style={{padding:'1.75rem',animationDelay:'0.05s'}}>
          <div style={{marginBottom:'1.5rem',paddingBottom:'1.25rem',borderBottom:'1px solid var(--c-border)'}}>
            <h2 className="section-title">Register Employee</h2>
            <p style={{fontSize:'0.8125rem',color:'var(--c-text2)',marginTop:'0.25rem'}}>
              Add a new face recognition profile
            </p>
          </div>

          <form onSubmit={handleSubmit} style={{display:'flex',flexDirection:'column',gap:'1.25rem'}}>
            <div>
              <label className="label">Full Name</label>
              <input
                className="input"
                placeholder="e.g. Priya Sharma"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div>
              <label className="label">Photograph</label>
              <div
                onClick={() => fileRef.current?.click()}
                style={{
                  border:'1px dashed var(--c-border2)',
                  borderRadius:'0.625rem',
                  padding:'1.5rem',
                  textAlign:'center',
                  cursor:'pointer',
                  background:'rgba(255,255,255,0.02)',
                  transition:'all 0.2s',
                }}
                onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--c-accent)'; e.currentTarget.style.background = 'rgba(0,212,255,0.04)' }}
                onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--c-border2)'; e.currentTarget.style.background = 'rgba(255,255,255,0.02)' }}
              >
                {preview ? (
                  <img src={preview} alt="Preview" style={{width:'80px',height:'80px',objectFit:'cover',borderRadius:'50%',margin:'0 auto',border:'2px solid var(--c-accent)',boxShadow:'0 0 20px var(--c-accent-glow)'}} />
                ) : (
                  <div style={{display:'flex',flexDirection:'column',alignItems:'center',gap:'0.625rem'}}>
                    <div style={{
                      width:'44px',height:'44px',borderRadius:'50%',
                      background:'rgba(0,212,255,0.06)',
                      border:'1px solid rgba(0,212,255,0.2)',
                      display:'flex',alignItems:'center',justifyContent:'center',
                    }}>
                      <svg style={{width:'20px',height:'20px',color:'var(--c-text3)'}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0z" />
                      </svg>
                    </div>
                    <p style={{fontSize:'0.75rem',color:'var(--c-text3)',fontFamily:"'Space Mono',monospace"}}>
                      Click to upload · JPG or PNG
                    </p>
                  </div>
                )}
                <input ref={fileRef} type="file" accept="image/*" style={{display:'none'}} onChange={handleFileChange} />
              </div>
            </div>

            {error && (
              <div style={{
                fontSize:'0.8125rem',color:'var(--c-danger)',
                background:'var(--c-danger-glow)',
                border:'1px solid rgba(255,79,94,0.25)',
                borderRadius:'0.5rem',
                padding:'0.75rem 1rem',
              }}>
                {error}
              </div>
            )}
            {success && (
              <div style={{
                fontSize:'0.8125rem',color:'var(--c-success)',
                background:'var(--c-success-glow)',
                border:'1px solid rgba(0,200,150,0.25)',
                borderRadius:'0.5rem',
                padding:'0.75rem 1rem',
              }}>
                {success}
              </div>
            )}

            <button type="submit" className="btn-primary" disabled={loading} style={{width:'100%'}}>
              {loading ? (
                <span style={{display:'flex',alignItems:'center',justifyContent:'center',gap:'0.5rem'}}>
                  <svg style={{animation:'spin 1s linear infinite',width:'16px',height:'16px'}} fill="none" viewBox="0 0 24 24">
                    <circle style={{opacity:0.25}} cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path style={{opacity:0.75}} fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
                  </svg>
                  Processing…
                </span>
              ) : 'Register Employee'}
            </button>
          </form>
        </div>

        {/* Employee list */}
        <div className="card animate-slide-in" style={{animationDelay:'0.1s'}}>
          <div style={{
            padding:'1.25rem 1.5rem',
            borderBottom:'1px solid var(--c-border)',
            display:'flex',alignItems:'center',justifyContent:'space-between',
            background:'rgba(255,255,255,0.02)',
          }}>
            <div>
              <h2 className="section-title">Registered Employees</h2>
              <p style={{fontSize:'0.75rem',color:'var(--c-text2)',marginTop:'0.25rem'}}>
                Active face recognition profiles
              </p>
            </div>
            <div style={{
              fontFamily:"'Space Mono',monospace",
              fontSize:'0.7rem',
              color:'var(--c-accent)',
              background:'rgba(0,212,255,0.08)',
              border:'1px solid rgba(0,212,255,0.2)',
              borderRadius:'100px',
              padding:'0.25rem 0.875rem',
              boxShadow:'0 0 12px rgba(0,212,255,0.1)',
            }}>
              {employees.length} enrolled
            </div>
          </div>

          {employees.length === 0 ? (
            <div style={{padding:'4rem',textAlign:'center',display:'flex',flexDirection:'column',alignItems:'center',gap:'1rem'}}>
              <div style={{
                width:'56px',height:'56px',borderRadius:'50%',
                background:'rgba(255,255,255,0.03)',
                border:'1px solid var(--c-border)',
                display:'flex',alignItems:'center',justifyContent:'center',
              }}>
                <svg style={{width:'24px',height:'24px',color:'var(--c-text3)'}} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"/>
                </svg>
              </div>
              <p style={{fontSize:'0.875rem',color:'var(--c-text2)'}}>No personnel registered yet</p>
              <p style={{fontFamily:"'Space Mono',monospace",fontSize:'0.65rem',color:'var(--c-text3)'}}>Register an employee using the form</p>
            </div>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Employee</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((emp, i) => (
                  <tr key={emp.id} className="animate-fade-up" style={{animationDelay:`${i*0.04}s`}}>
                    <td style={{fontFamily:"'Space Mono',monospace",fontSize:'0.7rem',color:'var(--c-text3)'}}>
                      #{emp.id}
                    </td>
                    <td>
                      <div style={{display:'flex',alignItems:'center',gap:'0.75rem'}}>
                        {emp.photo ? (
                          <img src={emp.photo} alt={emp.name} style={{width:'36px',height:'36px',objectFit:'cover',borderRadius:'50%',border:'1px solid var(--c-border)'}} />
                        ) : (
                          <div style={{
                            width:'36px',height:'36px',borderRadius:'50%',
                            background:'linear-gradient(135deg,var(--c-accent2),var(--c-accent))',
                            display:'flex',alignItems:'center',justifyContent:'center',
                            fontSize:'0.875rem',fontWeight:700,color:'white',
                            fontFamily:"'Syne',sans-serif",
                          }}>
                            {emp.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <span style={{fontWeight:500,fontSize:'0.875rem',color:'var(--c-text)'}}>
                          {emp.name}
                        </span>
                      </div>
                    </td>
                    <td><span className="badge-active">Active</span></td>
                    <td>
                      <button onClick={() => handleDelete(emp.id, emp.name)} className="btn-danger">
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @media (max-width: 768px) { .admin-grid { grid-template-columns: 1fr !important; } }
      `}</style>
    </div>
  )
}