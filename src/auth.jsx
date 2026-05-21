import React, { createContext, useContext, useState } from 'react'
import { getAllEmployees } from './db/indexeddb'

export const AuthContext = createContext(null)
export function useAuth() { return useContext(AuthContext) }

// Hardcoded manager credentials for demo
const MANAGERS = [
  { id: 'mgr_1', name: 'Priya Sharma', email: 'priya@company.com', password: 'manager123', initials: 'PS', role: 'manager' },
  { id: 'mgr_2', name: 'Rahul Mehta',  email: 'rahul@company.com',  password: 'manager123', initials: 'RM', role: 'manager' },
]

export async function authenticate(email, password) {
  // Check manager
  const mgr = MANAGERS.find(m => m.email === email && m.password === password)
  if (mgr) return { ...mgr }

  // Check employee: email = "name@company.com" (first name lowercase), password = emp id or "emp123"
  const employees = await getAllEmployees()
  for (const emp of employees) {
    const slug = (emp.name || '').toLowerCase().replace(/\s+/g, '')
    const generatedEmail = `${slug}@company.com`
    if (generatedEmail === email.toLowerCase() && (password === 'emp123' || password === String(emp.id))) {
      return { id: String(emp.id), name: emp.name, email, initials: emp.name.split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase(), role: 'employee', employeeData: emp }
    }
  }
  return null
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)

  function login(userData) { setUser(userData) }
  function logout() { setUser(null) }

  return (
    <AuthContext.Provider value={{ user, login, logout, isManager: user?.role === 'manager', isEmployee: user?.role === 'employee' }}>
      {children}
    </AuthContext.Provider>
  )
}