import { createContext, useContext, useState, useCallback, type ReactNode } from 'react'
import type { AuthUser, UserRole } from '../types'

interface AuthContextValue {
    user: AuthUser | null
    token: string | null
    login: (user: AuthUser, token: string) => void
    logout: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

const TOKEN_KEY = 'voltwise_token'
const USER_KEY = 'voltwise_user'

function loadStored(): { user: AuthUser | null; token: string | null } {
    try {
        const token = localStorage.getItem(TOKEN_KEY)
        const raw = localStorage.getItem(USER_KEY)
        if (token && raw) {
            return { token, user: JSON.parse(raw) as AuthUser }
        }
    } catch {
        /* ignore malformed storage */
    }
    return { user: null, token: null }
}

export function AuthProvider({ children }: { children: ReactNode }) {
    const stored = loadStored()
    const [user, setUser] = useState<AuthUser | null>(stored.user)
    const [token, setToken] = useState<string | null>(stored.token)

    const login = useCallback((u: AuthUser, t: string) => {
        localStorage.setItem(TOKEN_KEY, t)
        localStorage.setItem(USER_KEY, JSON.stringify(u))
        setUser(u)
        setToken(t)
    }, [])

    const logout = useCallback(() => {
        localStorage.removeItem(TOKEN_KEY)
        localStorage.removeItem(USER_KEY)
        setUser(null)
        setToken(null)
    }, [])

    return (
        <AuthContext.Provider value={{ user, token, login, logout }}>
            {children}
        </AuthContext.Provider>
    )
}

export function useAuth(): AuthContextValue {
    const ctx = useContext(AuthContext)
    if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
    return ctx
}
