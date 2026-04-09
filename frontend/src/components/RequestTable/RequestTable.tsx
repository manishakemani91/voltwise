import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchConnectionRequests, updateRequestStatus } from '../../api/connectionRequests'
import { useToast } from '../../contexts/ToastContext'
import type { TableFilters, ConnectionRequest } from '../../types'

const PAGE_SIZE = 8
import StatusBadge from '../StatusBadge'
import TypeBadge from '../TypeBadge'

interface Props {
    filters: TableFilters
    selectedId: string | null
    onSelect: (id: string) => void
    readonly?: boolean
}

/** Format an ISO UTC timestamp to a short local date+time string. */
function formatDate(iso: string): string {
    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(new Date(iso))
}

/**
 * Scrollable table of connection requests.
 *
 * - Fetches data automatically when `filters` changes (React Query dedups with the map).
 * - Approve / Reject buttons appear only on PENDING rows.
 * - Clicking a row opens the detail drawer via `onSelect`.
 * - The currently selected row is highlighted in blue.
 */
export default function RequestTable({ filters, selectedId, onSelect, readonly = false }: Props) {
    const queryClient = useQueryClient()
    const { addToast } = useToast()
    const [page, setPage] = useState(1)

    // Reset to page 1 whenever filters change
    useEffect(() => { setPage(1) }, [filters])

    const { data: requests = [], isLoading, isFetching, isError } = useQuery({
        queryKey: ['connection-requests', filters],
        queryFn: () => fetchConnectionRequests(filters),
    })

    // Single mutation used for both approve and reject — action determined by caller
    const statusMutation = useMutation({
        mutationFn: ({ id, status }: { id: string; status: 'APPROVED' | 'REJECTED' }) =>
            updateRequestStatus(id, status),
        onSuccess: (_, { status }) => {
            queryClient.invalidateQueries({ queryKey: ['connection-requests'] })
            queryClient.invalidateQueries({ queryKey: ['connection-request'] })
            addToast(
                'success',
                status === 'APPROVED'
                    ? 'Request approved successfully.'
                    : 'Request rejected.',
            )
        },
        onError: (err: any, { status }) => {
            const detail = err?.response?.data?.detail
            addToast(
                'error',
                detail ?? `Failed to ${status === 'APPROVED' ? 'approve' : 'reject'} request.`,
            )
        },
    })

    // First-ever load with no cached data → show full skeleton
    if (isLoading) return <TableSkeleton />

    // Error but we have stale data → keep showing the table with a soft banner
    // Error with no data at all → show the full error state
    if (isError && requests.length === 0) return <TableError />

    if (requests.length === 0) return (
        <div className="p-6 text-center text-slate-400 text-sm">
            No requests match the current filters.
        </div>
    )

    const totalPages = Math.max(1, Math.ceil(requests.length / PAGE_SIZE))
    // Clamp page in case data shrinks (e.g. after a filter change mid-flight)
    const currentPage = Math.min(page, totalPages)
    const pageRows = requests.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

    return (
        <div className="flex flex-col h-full">

            {/* Soft banner: shown when a background refetch fails but stale rows are displayed */}
            {isError && (
                <div className="shrink-0 flex items-center gap-2 px-4 py-2 bg-amber-50 border-b border-amber-200 text-xs text-amber-700">
                    <span className="inline-block w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                    Reconnecting to backend… showing last known data
                </div>
            )}

            {/* Soft spinner: shown when silently refetching in the background */}
            {isFetching && !isLoading && !isError && (
                <div className="shrink-0 flex items-center gap-2 px-4 py-2 bg-slate-50 border-b border-slate-100 text-xs text-slate-400">
                    <span className="inline-block w-2 h-2 rounded-full bg-slate-400 animate-ping" />
                    Refreshing…
                </div>
            )}

            {/* Scrollable table area */}
            <div className="flex-1 overflow-auto min-h-0">
                <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider sticky top-0 z-10">
                        <tr>
                            <th className="px-4 py-3">Type</th>
                            <th className="px-4 py-3">Status</th>
                            <th className="px-4 py-3">Load (kW)</th>
                            <th className="px-4 py-3">Submitted</th>
                            {!readonly && <th className="px-4 py-3">Actions</th>}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {pageRows.map(req => (
                            <RequestRow
                                key={req.id}
                                request={req}
                                isSelected={req.id === selectedId}
                                onSelect={onSelect}
                                readonly={readonly}
                                onApprove={() => statusMutation.mutate({ id: req.id, status: 'APPROVED' })}
                                onReject={() => statusMutation.mutate({ id: req.id, status: 'REJECTED' })}
                                isActioning={statusMutation.isPending && statusMutation.variables?.id === req.id}
                            />
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Pagination footer — always visible at the bottom */}
            <div className="shrink-0 px-4 py-2.5 border-t bg-white flex items-center justify-between text-xs text-slate-500 select-none">
                <span>{requests.length} total &middot; page {currentPage} of {totalPages}</span>
                <span className="flex gap-1.5">
                    <button
                        onClick={() => setPage(p => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                        className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                        ← Prev
                    </button>
                    <button
                        onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                        className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                        Next →
                    </button>
                </span>
            </div>
        </div>
    )
}

// ── Row sub-component ──────────────────────────────────────────────────────────

interface RowProps {
    request: ConnectionRequest
    isSelected: boolean
    onSelect: (id: string) => void
    readonly: boolean
    onApprove: () => void
    onReject: () => void
    isActioning: boolean
}

function RequestRow({ request, isSelected, onSelect, readonly, onApprove, onReject, isActioning }: RowProps) {
    return (
        <tr
            onClick={() => onSelect(request.id)}
            className={`cursor-pointer transition-colors
                ${isSelected
                    ? 'bg-blue-50'
                    : 'hover:[background:linear-gradient(to_right,_#fff1f2,_#ffe4e6)] hover:shadow-[inset_0_-1px_0_#fecdd3]'
                }`}
        >
            <td className="px-4 py-3"><TypeBadge type={request.connection_type} /></td>
            <td className="px-4 py-3"><StatusBadge status={request.status} /></td>
            <td className="px-4 py-3 font-mono">{Number(request.requested_load_kw).toFixed(1)}</td>
            <td className="px-4 py-3 text-slate-500">{formatDate(request.submitted_at)}</td>

            {/* Stop row-click propagation so buttons don't also open the drawer */}
            {!readonly && (
                <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                    {request.status === 'PENDING' && (
                        <span className="flex gap-2">
                            <button
                                onClick={onApprove}
                                disabled={isActioning}
                                className="rounded bg-emerald-600 px-3 py-1 text-white text-xs font-medium hover:bg-emerald-700 disabled:opacity-50"
                            >
                                Approve
                            </button>
                            <button
                                onClick={onReject}
                                disabled={isActioning}
                                className="rounded bg-rose-600 px-3 py-1 text-white text-xs font-medium hover:bg-rose-700 disabled:opacity-50"
                            >
                                Reject
                            </button>
                        </span>
                    )}
                </td>
            )}
        </tr>
    )
}

// ── Loading skeleton ──────────────────────────────────────────────────────────

function TableSkeleton() {
    return (
        <div className="flex flex-col h-full">
            <div className="animate-pulse p-4 space-y-3 flex-1" aria-label="Loading requests">
                {/* Fake header */}
                <div className="h-8 bg-slate-100 rounded mb-4" />
                {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="h-10 bg-slate-100 rounded" />
                ))}
            </div>
            {/* Fake pagination footer */}
            <div className="shrink-0 h-10 border-t bg-white" />
        </div>
    )
}

// ── Hard error state (no data at all) ─────────────────────────────────────────

function TableError() {
    return (
        <div className="flex flex-col items-center justify-center h-full gap-3 text-center p-8">
            <span className="text-3xl">📡</span>
            <p className="text-sm font-medium text-slate-700">Backend unavailable</p>
            <p className="text-xs text-slate-400">Retrying in the background… the table will populate once the connection is restored.</p>
            <div className="flex gap-1 mt-1">
                {[0, 1, 2].map(i => (
                    <span
                        key={i}
                        className="w-2 h-2 rounded-full bg-slate-300 animate-bounce"
                        style={{ animationDelay: `${i * 0.15}s` }}
                    />
                ))}
            </div>
        </div>
    )
}
