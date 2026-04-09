import { createContext, useCallback, useContext, useRef, useState } from 'react'

export type ToastType = 'success' | 'error' | 'warning'

export interface Toast {
    id: number
    type: ToastType
    message: string
}

interface ToastContextValue {
    toasts: Toast[]
    addToast: (type: ToastType, message: string) => void
    removeToast: (id: number) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

const AUTO_DISMISS_MS = 4000

export function ToastProvider({ children }: { children: React.ReactNode }) {
    const [toasts, setToasts] = useState<Toast[]>([])
    const nextId = useRef(0)

    const removeToast = useCallback((id: number) => {
        setToasts(prev => prev.filter(t => t.id !== id))
    }, [])

    const addToast = useCallback((type: ToastType, message: string) => {
        const id = ++nextId.current
        setToasts(prev => [...prev, { id, type, message }])
        setTimeout(() => removeToast(id), AUTO_DISMISS_MS)
    }, [removeToast])

    return (
        <ToastContext.Provider value={{ toasts, addToast, removeToast }}>
            {children}
        </ToastContext.Provider>
    )
}

export function useToast(): Pick<ToastContextValue, 'addToast'> {
    const ctx = useContext(ToastContext)
    if (!ctx) throw new Error('useToast must be used inside <ToastProvider>')
    return { addToast: ctx.addToast }
}

export function useToastState(): Pick<ToastContextValue, 'toasts' | 'removeToast'> {
    const ctx = useContext(ToastContext)
    if (!ctx) throw new Error('useToastState must be used inside <ToastProvider>')
    return { toasts: ctx.toasts, removeToast: ctx.removeToast }
}
