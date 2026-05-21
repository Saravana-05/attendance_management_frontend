import { openDB } from 'idb'

const DB_NAME = 'AttendanceDB'
const DB_VERSION = 3                // ← bumped from 2 to 3 (added attendance_breaks)

let _db = null

async function getDB() {
  if (_db) return _db
  _db = await openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      // ── employees ────────────────────────────────────────────────────────
      if (!db.objectStoreNames.contains('employees')) {
        db.createObjectStore('employees', { keyPath: 'id' })
      }

      // ── attendance ───────────────────────────────────────────────────────
      if (!db.objectStoreNames.contains('attendance')) {
        const store = db.createObjectStore('attendance', { keyPath: 'id' })
        store.createIndex('employeeId', 'employeeId')
        store.createIndex('date', 'date')
        store.createIndex('empDate', ['employeeId', 'date'])
      }

      // ── leaves ───────────────────────────────────────────────────────────
      if (!db.objectStoreNames.contains('leaves')) {
        const store = db.createObjectStore('leaves', { keyPath: 'id' })
        store.createIndex('employeeId', 'employeeId')
      }

      // ── attendance_breaks ────────────────────────────────────────────────
      if (!db.objectStoreNames.contains('attendance_breaks')) {  // ← added
        const store = db.createObjectStore('attendance_breaks', { keyPath: 'id' })
        store.createIndex('attendanceId', 'attendanceId')
      }
    },
  })
  return _db
}

// ── Clear all stores (called on every page load / refresh) ─────────────────

export async function clearAll() {
  const db = await getDB()
  const tx = db.transaction(
    ['employees', 'attendance', 'leaves', 'attendance_breaks'],  // ← added
    'readwrite'
  )
  await tx.objectStore('employees').clear()
  await tx.objectStore('attendance').clear()
  await tx.objectStore('leaves').clear()
  await tx.objectStore('attendance_breaks').clear()              // ← added
  await tx.done
  console.log('[IndexedDB] Cleared all stores')
}

// ── Employees ──────────────────────────────────────────────────────────────

export async function getAllEmployees() {
  const db = await getDB()
  return db.getAll('employees')
}

// ── Attendance ─────────────────────────────────────────────────────────────

function today() {
  return new Date().toLocaleDateString('en-CA') // YYYY-MM-DD
}

export async function getTodayRecord(employeeId) {
  const db = await getDB()
  const idx = db.transaction('attendance').store.index('empDate')
  const records = await idx.getAll(IDBKeyRange.only([employeeId, today()]))
  return records.length > 0 ? records[0] : null
}

export async function getAllAttendance() {
  const db = await getDB()
  const records = await db.getAll('attendance')
  return records.sort((a, b) => {
    if (b.date !== a.date) return b.date.localeCompare(a.date)
    return b.id - a.id
  })
}

export async function getAttendanceByDate(date) {
  const db = await getDB()
  const idx = db.transaction('attendance').store.index('date')
  return idx.getAll(IDBKeyRange.only(date))
}

// ── Attendance Breaks ──────────────────────────────────────────────────────

export async function getAllBreaks() {                           // ← added
  const db = await getDB()
  return db.getAll('attendance_breaks')
}

export async function getBreaksByAttendance(attendanceId) {     // ← added
  const db = await getDB()
  const idx = db.transaction('attendance_breaks').store.index('attendanceId')
  return idx.getAll(IDBKeyRange.only(attendanceId))
}

// ── Leaves ─────────────────────────────────────────────────────────────────

export async function getAllLeaves() {
  const db = await getDB()
  return db.getAll('leaves')
}

export async function getLeavesByEmployee(employeeId) {
  const db = await getDB()
  const idx = db.transaction('leaves').store.index('employeeId')
  return idx.getAll(IDBKeyRange.only(employeeId))
}

// ── SSE sync helpers (backend → IndexedDB) ─────────────────────────────────

export async function upsertEmployee(emp) {
  const db = await getDB()
  await db.put('employees', emp)
}

export async function removeEmployee(id) {
  const db = await getDB()
  await db.delete('employees', id)
  const tx = db.transaction('attendance', 'readwrite')
  const idx = tx.store.index('employeeId')
  let cursor = await idx.openCursor(IDBKeyRange.only(id))
  while (cursor) {
    await cursor.delete()
    cursor = await cursor.continue()
  }
  await tx.done
}

export async function upsertAttendance(record) {
  const db = await getDB()
  await db.put('attendance', record)
}

export async function removeAttendance(id) {
  const db = await getDB()
  await db.delete('attendance', id)
}

export async function upsertBreak(record) {                     // ← added
  const db = await getDB()
  await db.put('attendance_breaks', record)
}

export async function removeBreak(id) {                         // ← added
  const db = await getDB()
  await db.delete('attendance_breaks', id)
}

export async function upsertLeave(record) {
  const db = await getDB()
  await db.put('leaves', record)
}

export async function removeLeave(id) {
  const db = await getDB()
  await db.delete('leaves', id)
}