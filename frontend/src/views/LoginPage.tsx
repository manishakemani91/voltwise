import { useState, type FormEvent } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { loginRequest } from '../api/auth'

export default function LoginPage() {
    const { login } = useAuth()
    const [username, setUsername] = useState('')
    const [password, setPassword] = useState('')
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)

    async function handleSubmit(e: FormEvent) {
        e.preventDefault()
        setError(null)
        setLoading(true)
        try {
            const res = await loginRequest({ username, password })
            login({ username: res.username, role: res.role }, res.access_token)
        } catch (err: any) {
            const detail = err?.response?.data?.detail
            setError(detail ?? 'Login failed. Please check your credentials.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="min-h-screen bg-slate-900 flex items-center justify-center px-4">
            <div className="w-full max-w-sm">
                {/* Logo / brand */}
                <div className="flex items-center justify-center gap-3 mb-8">
                    <span className="text-3xl" aria-hidden="true">⚡</span>
                    <span className="text-white text-2xl font-semibold tracking-tight">VoltWise</span>
                </div>

                <form
                    onSubmit={handleSubmit}
                    className="bg-white rounded-2xl shadow-2xl px-8 py-8 flex flex-col gap-5"
                >
                    <h1 className="text-slate-800 text-lg font-semibold text-center">Sign in to your account</h1>

                    {error && (
                        <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-rose-700 text-sm">
                            {error}
                        </div>
                    )}

                    <div className="flex flex-col gap-1.5">
                        <label className="text-sm font-medium text-slate-700" htmlFor="username">
                            Username
                        </label>
                        <input
                            id="username"
                            type="text"
                            autoComplete="username"
                            required
                            value={username}
                            onChange={e => setUsername(e.target.value)}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            placeholder="Enter username"
                        />
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <label className="text-sm font-medium text-slate-700" htmlFor="password">
                            Password
                        </label>
                        <input
                            id="password"
                            type="password"
                            autoComplete="current-password"
                            required
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            placeholder="Enter password"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="mt-1 rounded-lg bg-blue-600 text-white py-2.5 text-sm font-semibold hover:bg-blue-700 active:bg-blue-800 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                        {loading ? 'Signing in…' : 'Sign in'}
                    </button>
                </form>

            </div>
        </div>
    )
}
