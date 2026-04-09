import { AuthProvider, useAuth } from './contexts/AuthContext'
import { ToastProvider } from './contexts/ToastContext'
import ToastContainer from './components/Toast/ToastContainer'
import LoginPage from './views/LoginPage'
import Dashboard from './views/Dashboard'
import AdminDashboard from './views/AdminDashboard'
import { useBackendReady } from './hooks/useBackendReady'

function AppRoutes() {
    const { user } = useAuth()

    if (!user) return <LoginPage />
    if (user.role === 'admin') return <AdminDashboard />
    return <Dashboard />
}

function BackendGate({ children }: { children: React.ReactNode }) {
    const status = useBackendReady()

    if (status === 'checking') {
        return (
            <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center gap-4">
                <span className="text-4xl" aria-hidden="true">⚡</span>
                <p className="text-white text-lg font-semibold tracking-tight">VoltWise</p>
                <div className="flex items-center gap-2 text-slate-400 text-sm">
                    <span className="w-2 h-2 rounded-full bg-slate-400 animate-ping inline-block" />
                    Connecting to backend…
                </div>
            </div>
        )
    }

    if (status === 'error') {
        return (
            <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center gap-4">
                <span className="text-4xl" aria-hidden="true">⚡</span>
                <p className="text-white text-lg font-semibold">VoltWise</p>
                <div className="flex items-center gap-2 text-rose-400 text-sm">
                    <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
                    Backend unreachable — please check the server is running.
                </div>
                <button
                    onClick={() => window.location.reload()}
                    className="mt-2 text-xs text-slate-400 hover:text-white border border-slate-600 hover:border-slate-400 rounded px-3 py-1.5 transition-colors"
                >
                    Retry
                </button>
            </div>
        )
    }

    return <>{children}</>
}

export default function App() {
    return (
        <BackendGate>
            <AuthProvider>
                <ToastProvider>
                    <AppRoutes />
                    <ToastContainer />
                </ToastProvider>
            </AuthProvider>
        </BackendGate>
    )
}

