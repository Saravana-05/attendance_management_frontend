import { useEffect } from 'react'
import {
  clearAll,
  upsertEmployee,
  removeEmployee,
  upsertAttendance,
  removeAttendance,
  upsertBreak,                                    // ← added
  removeBreak,                                    // ← added
  upsertLeave,
  removeLeave,
} from '../db/indexeddb'

const BASE_URL = 'http://localhost:8000'

function notifyDBUpdate() {
  window.dispatchEvent(new Event('db-updated'))
}

async function initialSync() {
  try {
    console.log('[SSE] Starting initial sync from PostgreSQL...')

    const [employees, attendance, breaks, leaves] = await Promise.all([ // ← added breaks
      fetch(`${BASE_URL}/employees`).then((r) => {
        if (!r.ok) throw new Error(`GET /employees failed: ${r.status}`)
        return r.json()
      }),
      fetch(`${BASE_URL}/attendance`).then((r) => {
        if (!r.ok) throw new Error(`GET /attendance failed: ${r.status}`)
        return r.json()
      }),
      fetch(`${BASE_URL}/breaks`).then((r) => {                         // ← added
        if (!r.ok) throw new Error(`GET /breaks failed: ${r.status}`)
        return r.json()
      }),
      fetch(`${BASE_URL}/leaves`).then((r) => {
        if (!r.ok) throw new Error(`GET /leaves failed: ${r.status}`)
        return r.json()
      }),
    ])

    await clearAll()

    for (const emp of employees)  await upsertEmployee(emp)
    for (const rec of attendance) await upsertAttendance(rec)
    for (const rec of breaks)     await upsertBreak(rec)               // ← added
    for (const rec of leaves)     await upsertLeave(rec)

    console.log(
      '[SSE] Initial sync done —',
      employees.length,  'employees,',
      attendance.length, 'attendance records,',
      breaks.length,     'break records,',                              // ← added
      leaves.length,     'leave records',
    )

    notifyDBUpdate()

  } catch (err) {
    console.error('[SSE] Initial sync failed:', err)
  }
}

export function useSSE() {
  useEffect(() => {
    let es = null
    const pendingEvents = []
    let syncDone = false

    es = new EventSource(`${BASE_URL}/attendance/stream`)

    es.addEventListener('connected', () => {
      console.log('[SSE] Stream connected')
    })

    es.onmessage = async (e) => {
      try {
        const msg = JSON.parse(e.data)
        if (!syncDone) {
          pendingEvents.push(msg)
          return
        }
        await applyEvent(msg)
        notifyDBUpdate()
      } catch (err) {
        console.error('[SSE] Parse error:', err)
      }
    }

    es.onerror = () => {
      console.warn('[SSE] Disconnected — browser will auto-retry...')
    }

    initialSync().then(async () => {
      syncDone = true
      for (const msg of pendingEvents) {
        try {
          await applyEvent(msg)
        } catch (err) {
          console.error('[SSE] Error replaying buffered event:', err)
        }
      }
      pendingEvents.length = 0
      notifyDBUpdate()
    })

    return () => {
      if (es) es.close()
    }
  }, [])
}

// ── Apply a single SSE event to IndexedDB ────────────────────────────────────
async function applyEvent({ type, data }) {
  console.log('[SSE] Applying event:', type, data)
  switch (type) {
    case 'employee_created':
      await upsertEmployee(data);    break
    case 'employee_deleted':
      await removeEmployee(data.id); break

    case 'attendance_created':
    case 'attendance_updated':
      await upsertAttendance(data);    break
    case 'attendance_deleted':
      await removeAttendance(data.id); break

    case 'break_created':                                               // ← added
    case 'break_updated':                                               // ← added
      await upsertBreak(data);    break
    case 'break_deleted':                                               // ← added
      await removeBreak(data.id); break

    case 'leave_created':
      await upsertLeave(data);    break
    case 'leave_deleted':
      await removeLeave(data.id); break

    default: break
  }
}