import { useToastState, type Toast } from '../../contexts/ToastContext'

const STYLES: Record<Toast['type'], string> = {
    success: 'bg-emerald-50 border-emerald-300 text-emerald-800',
    error: 'bg-rose-50   border-rose-300   text-rose-800',
    warning: 'bg-amber-50  border-amber-300  text-amber-800',
}

const ICONS: Record<Toast['type'], string> = {
    success: '✓',
    error: '✕',
    warning: '⚠',
}

export default function ToastContainer() {
    const { toasts, removeToast } = useToastState()

    if (toasts.length === 0) return null

    return (
        <div
            aria-live="polite"
            className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-80"
        >
            {toasts.map(toast => (
                <div
                    key={toast.id}
                    className={`flex items-start gap-3 px-4 py-3 rounded-lg border shadow-md text-sm
                        animate-in slide-in-from-bottom-2 duration-200
                        ${STYLES[toast.type]}`}
                >
                    <span className="font-bold shrink-0 mt-0.5">{ICONS[toast.type]}</span>
                    <span className="flex-1">{toast.message}</span>
                    <button
                        onClick={() => removeToast(toast.id)}
                        className="shrink-0 opacity-50 hover:opacity-100 text-base leading-none"
                        aria-label="Dismiss"
                    >
                        ×
                    </button>
                </div>
            ))}
        </div>
    )
}
