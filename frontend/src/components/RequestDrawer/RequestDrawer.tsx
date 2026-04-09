import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchConnectionRequestDetail } from '../../api/connectionRequests'
import StatusBadge from '../StatusBadge'
import TypeBadge from '../TypeBadge'
import StatusTimeline from './StatusTimeline'
import EditForm from './EditForm'

interface Props {
    requestId: string | null
    /** Called when the user dismisses the drawer (Escape, ✕, or backdrop click). */
    onClose: () => void
}

function formatDate(iso: string): string {
    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(new Date(iso))
}

/**
 * Inline detail panel — rendered as a plain flex child inside the Dashboard's
 * right-column wrapper. No fixed positioning, no backdrop, no translate.
 * The parent wrapper animates its own width (0 → 440 px), clipping this panel
 * via overflow-hidden, which creates the push-open effect.
 *
 * Closes on Escape key (only when a request is open).
 */
export default function RequestDrawer({ requestId, onClose }: Props) {
    const isOpen = requestId !== null

    useEffect(() => {
        if (!isOpen) return
        function onKeyDown(e: KeyboardEvent) {
            if (e.key === 'Escape') onClose()
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
    }, [isOpen, onClose])

    const { data: request, isLoading, isError } = useQuery({
        queryKey: ['connection-request', requestId],
        queryFn: () => fetchConnectionRequestDetail(requestId!),
        enabled: isOpen,
    })

    return (
        <aside
            role="dialog"
            aria-modal={isOpen}
            aria-label="Request detail"
            aria-hidden={!isOpen}
            className="w-[440px] h-full flex flex-col bg-white"
        >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b shrink-0">
                <h2 className="text-base font-semibold text-slate-800">Request Detail</h2>
                <button
                    onClick={onClose}
                    aria-label="Close drawer"
                    className="rounded p-1.5 hover:bg-slate-100 text-slate-400 hover:text-slate-600"
                >
                    ✕
                </button>
            </div>

            {/* Scrollable body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-7">

                {isLoading && <DrawerSkeleton />}

                {isError && (
                    <p className="text-sm text-rose-600">Failed to load request detail.</p>
                )}

                {request && (
                    <>
                        {/* Status + type badges */}
                        <div className="flex gap-2 flex-wrap">
                            <StatusBadge status={request.status} />
                            <TypeBadge type={request.connection_type} />
                        </div>

                        {/* Key metrics grid */}
                        <dl className="grid grid-cols-2 gap-4 text-sm">
                            <Stat label="Load" value={`${Number(request.requested_load_kw).toFixed(1)} kW`} />
                            <Stat label="Submitted" value={formatDate(request.submitted_at)} />
                            <Stat label="Latitude" value={request.latitude.toFixed(5)} />
                            <Stat label="Longitude" value={request.longitude.toFixed(5)} />
                            {request.updated_at && (
                                <Stat label="Last updated" value={formatDate(request.updated_at)} />
                            )}
                        </dl>

                        {/* Editable fields */}
                        <section>
                            <h3 className="text-sm font-semibold text-slate-700 mb-3">Edit values</h3>
                            <EditForm request={request} />
                        </section>

                        {/* Status history timeline */}
                        <section>
                            <h3 className="text-sm font-semibold text-slate-700 mb-3">Status history</h3>
                            <StatusTimeline history={request.status_history} />
                        </section>
                    </>
                )}
            </div>
        </aside>
    )
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function Stat({ label, value }: { label: string; value: string }) {
    return (
        <div>
            <dt className="text-xs text-slate-400 uppercase tracking-wide">{label}</dt>
            <dd className="mt-0.5 font-medium text-slate-800">{value}</dd>
        </div>
    )
}

function DrawerSkeleton() {
    return (
        <div className="animate-pulse space-y-4" aria-label="Loading detail">
            {[1, 2, 3].map(i => (
                <div key={i} className={`h-4 bg-slate-100 rounded w-${i % 2 === 0 ? '3/4' : '1/2'}`} />
            ))}
        </div>
    )
}
