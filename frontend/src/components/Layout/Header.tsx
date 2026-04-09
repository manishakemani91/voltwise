import { useAuth } from '../../contexts/AuthContext'

/** Top navigation bar for the VoltWise dashboard. */
export default function Header() {
    const { user, logout } = useAuth()

    return (
        <header className="bg-slate-900 text-white px-6 py-3 flex items-center gap-3 shrink-0">
            <span className="text-xl" aria-hidden="true">⚡</span>
            <span className="text-base font-semibold tracking-tight">VoltWise</span>
            <span className="text-slate-400 text-sm">
                {user?.role === 'admin' ? 'Admin Panel' : 'Grid Connection Dashboard'}
            </span>

            {user && (
                <div className="ml-auto flex items-center gap-3">
                    <span className="text-slate-400 text-xs">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium mr-2
                            ${user.role === 'admin' ? 'bg-amber-500/20 text-amber-300' : 'bg-blue-500/20 text-blue-300'}`}>
                            {user.role}
                        </span>
                        {user.username}
                    </span>
                    <button
                        onClick={logout}
                        className="text-xs text-slate-400 hover:text-white border border-slate-600 hover:border-slate-400 rounded px-2.5 py-1 transition-colors"
                    >
                        Sign out
                    </button>
                </div>
            )}
        </header>
    )
}
