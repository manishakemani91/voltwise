import { useState, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchConnectionRequests, updateRequestStatus } from '../api/connectionRequests'
import { fetchGridAreas } from '../api/gridAreas'
import { useToast } from '../contexts/ToastContext'
import type { TableFilters, ConnectionRequest, GridArea } from '../types'
import Header from '../components/Layout/Header'
import StatusBadge from '../components/StatusBadge'
import TypeBadge from '../components/TypeBadge'
import RequestMap from '../components/Map/RequestMap'

// Admin table only shows PENDING requests — nothing to action on resolved ones.
const PENDING_FILTERS: TableFilters = {
    status: 'PENDING',
    connection_type: '',
    sort_by: 'submitted_at',
    sort_order: 'asc',
}

// All requests (all statuses) are still fetched for the map and stats.
const ALL_FILTERS: TableFilters = {
    status: '',
    connection_type: '',
    sort_by: 'submitted_at',
    sort_order: 'desc',
}

const PAGE_SIZE = 10

/** Format ISO timestamp to short local date+time. */
function fmt(iso: string) {
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))
}

/**
 * Admin dashboard:
 *   - Summary stats bar (total capacity, total requested, utilisation %, pending count)
 *   - Grid areas capacity table
 *   - Connection requests table with Approve / Reject actions
 *   - Map below
 */
export default function AdminDashboard() {
    const { addToast } = useToast()
    const queryClient = useQueryClient()
    const [selectedId, setSelectedId] = useState<string | null>(null)
    const [page, setPage] = useState(1)

    // All requests → used for map and aggregate stats
    const { data: allRequests = [] } = useQuery({
        queryKey: ['connection-requests', ALL_FILTERS],
        queryFn: () => fetchConnectionRequests(ALL_FILTERS),
    })

    // Pending only → used for the actionable table
    const { data: pendingRequests = [] } = useQuery({
        queryKey: ['connection-requests', PENDING_FILTERS],
        queryFn: () => fetchConnectionRequests(PENDING_FILTERS),
    })

    const { data: gridAreas = [] } = useQuery({
        queryKey: ['grid-areas'],
        queryFn: fetchGridAreas,
    })

    const statusMutation = useMutation({
        mutationFn: ({ id, status }: { id: string; status: 'APPROVED' | 'REJECTED' }) =>
            updateRequestStatus(id, status),
        onSuccess: (_, { status }) => {
            queryClient.invalidateQueries({ queryKey: ['connection-requests'] })
            queryClient.invalidateQueries({ queryKey: ['grid-areas'] })
            addToast('success', status === 'APPROVED' ? 'Request approved.' : 'Request rejected.')
        },
        onError: (err: any, { status }) => {
            const detail = err?.response?.data?.detail
            addToast('error', detail ?? `Failed to ${status === 'APPROVED' ? 'approve' : 'reject'} request.`)
        },
    })

    // ── Aggregate stats ─────────────────────────────────────────────────────
    const totalCapacity = gridAreas.reduce((s, a) => s + a.total_capacity_kw, 0)
    const totalRequested = gridAreas.reduce((s, a) => s + a.current_requested_load_kw, 0)
    const utilPct = totalCapacity > 0 ? (totalRequested / totalCapacity) * 100 : 0
    const pendingCount = pendingRequests.length

    // ── Pagination (pending table only) ────────────────────────────────────
    const totalPages = Math.max(1, Math.ceil(pendingRequests.length / PAGE_SIZE))
    const currentPage = Math.min(page, totalPages)
    const pageRows = pendingRequests.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

    // Map from grid_area_id → area name for the table
    const areaNameMap = Object.fromEntries(gridAreas.map(a => [a.id, a.name]))

    return (
        <div className="flex flex-col h-screen overflow-hidden bg-slate-50">
            <Header />

            {/* ── Stats row ─────────────────────────────────────────────── */}
            <div className="shrink-0 grid grid-cols-2 md:grid-cols-4 gap-3 px-6 py-4 bg-white border-b">
                <StatCard label="Total Capacity" value={`${totalCapacity.toLocaleString()} kW`} color="blue" />
                <StatCard label="Total Requested" value={`${totalRequested.toLocaleString()} kW`} color="amber" />
                <StatCard
                    label="Utilisation"
                    value={`${utilPct.toFixed(1)}%`}
                    color={utilPct >= 90 ? 'red' : utilPct >= 70 ? 'amber' : 'emerald'}
                />
                <StatCard label="Pending Requests" value={String(pendingCount)} color="violet" />
            </div>

            {/* ── Grid areas capacity summary ────────────────────────────── */}
            <div className="shrink-0 px-6 pt-4 pb-2">
                <h2 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Grid Area Capacity</h2>
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                    <table className="w-full text-sm text-left">
                        <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider">
                            <tr>
                                <th className="px-4 py-2.5">Area</th>
                                <th className="px-4 py-2.5">Total Capacity (kW)</th>
                                <th className="px-4 py-2.5">Current Load (kW)</th>
                                <th className="px-4 py-2.5 w-48">Utilisation</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {gridAreas.map(area => (
                                <AreaRow key={area.id} area={area} />
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* ── Connection requests table + map ────────────────────────── */}
            <div className="flex flex-col flex-1 overflow-hidden min-h-0 px-6 pb-4 gap-3">
                <h2 className="shrink-0 text-xs font-semibold text-slate-500 uppercase tracking-wider pt-2">
                    Pending Requests
                </h2>

                {/* Requests table */}
                <div className="shrink-0 bg-white rounded-xl border border-slate-200 overflow-hidden" style={{ maxHeight: '34vh' }}>
                    {pendingRequests.length === 0 && (
                        <div className="p-6 text-center text-slate-400 text-sm">No pending requests.</div>
                    )}
                    <div className="overflow-auto h-full flex flex-col">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider sticky top-0 z-10">
                                <tr>
                                    <th className="px-4 py-2.5">Grid Area</th>
                                    <th className="px-4 py-2.5">Type</th>
                                    <th className="px-4 py-2.5">Status</th>
                                    <th className="px-4 py-2.5">Load (kW)</th>
                                    <th className="px-4 py-2.5">Submitted</th>
                                    <th className="px-4 py-2.5">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {pageRows.map(req => (
                                    <AdminRequestRow
                                        key={req.id}
                                        request={req}
                                        areaName={areaNameMap[req.grid_area_id] ?? '—'}
                                        isSelected={req.id === selectedId}
                                        onSelect={setSelectedId}
                                        onApprove={() => statusMutation.mutate({ id: req.id, status: 'APPROVED' })}
                                        onReject={() => statusMutation.mutate({ id: req.id, status: 'REJECTED' })}
                                        isActioning={statusMutation.isPending && statusMutation.variables?.id === req.id}
                                    />
                                ))}
                            </tbody>
                        </table>

                        {/* Pagination */}
                        <div className="shrink-0 mt-auto px-4 py-2 border-t bg-white flex items-center justify-between text-xs text-slate-500 select-none">
                            <span>{pendingRequests.length} pending · page {currentPage} of {totalPages}</span>
                            <span className="flex gap-1.5">
                                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}
                                    className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed">← Prev</button>
                                <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}
                                    className="px-2.5 py-1 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed">Next →</button>
                            </span>
                        </div>
                    </div>
                </div>

                {/* Map — shows all requests so admin sees full picture */}
                <div className="flex-1 min-h-0 rounded-xl border border-slate-200 overflow-hidden">
                    <RequestMap
                        requests={allRequests}
                        selectedId={selectedId}
                        onSelect={setSelectedId}
                    />
                </div>
            </div>
        </div>
    )
}

// ── Sub-components ─────────────────────────────────────────────────────────────

type ColorKey = 'blue' | 'amber' | 'emerald' | 'red' | 'violet'
const COLOR_MAP: Record<ColorKey, string> = {
    blue: 'bg-blue-50 text-blue-700 border-blue-100',
    amber: 'bg-amber-50 text-amber-700 border-amber-100',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    red: 'bg-rose-50 text-rose-700 border-rose-100',
    violet: 'bg-violet-50 text-violet-700 border-violet-100',
}

function StatCard({ label, value, color }: { label: string; value: string; color: ColorKey }) {
    return (
        <div className={`rounded-xl border px-4 py-3 ${COLOR_MAP[color]}`}>
            <div className="text-xs font-medium opacity-70 mb-0.5">{label}</div>
            <div className="text-xl font-bold">{value}</div>
        </div>
    )
}

function AreaRow({ area }: { area: GridArea }) {
    const pct = area.total_capacity_kw > 0
        ? (area.current_requested_load_kw / area.total_capacity_kw) * 100
        : 0
    const barColor = pct >= 90 ? 'bg-rose-500' : pct >= 70 ? 'bg-amber-400' : 'bg-emerald-500'

    return (
        <tr className="hover:bg-slate-50">
            <td className="px-4 py-2 font-medium">{area.name}</td>
            <td className="px-4 py-2 font-mono">{Number(area.total_capacity_kw).toLocaleString()}</td>
            <td className="px-4 py-2 font-mono">{Number(area.current_requested_load_kw).toLocaleString()}</td>
            <td className="px-4 py-2">
                <div className="flex items-center gap-2">
                    <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div className={`h-2 rounded-full transition-all ${barColor}`} style={{ width: `${Math.min(pct, 100)}%` }} />
                    </div>
                    <span className="text-xs text-slate-500 w-10 text-right">{pct.toFixed(0)}%</span>
                </div>
            </td>
        </tr>
    )
}

interface AdminRowProps {
    request: ConnectionRequest
    areaName: string
    isSelected: boolean
    onSelect: (id: string) => void
    onApprove: () => void
    onReject: () => void
    isActioning: boolean
}

function AdminRequestRow({ request, areaName, isSelected, onSelect, onApprove, onReject, isActioning }: AdminRowProps) {
    return (
        <tr
            onClick={() => onSelect(request.id)}
            className={`cursor-pointer transition-colors ${isSelected ? 'bg-blue-50' : 'hover:bg-slate-50'}`}
        >
            <td className="px-4 py-2.5 text-slate-600 text-xs">{areaName}</td>
            <td className="px-4 py-2.5"><TypeBadge type={request.connection_type} /></td>
            <td className="px-4 py-2.5"><StatusBadge status={request.status} /></td>
            <td className="px-4 py-2.5 font-mono">{Number(request.requested_load_kw).toFixed(1)}</td>
            <td className="px-4 py-2.5 text-slate-500 text-xs">{fmt(request.submitted_at)}</td>
            <td className="px-4 py-2.5" onClick={e => e.stopPropagation()}>
                {request.status === 'PENDING' ? (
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
                ) : (
                    <span className="text-xs text-slate-400 italic">—</span>
                )}
            </td>
        </tr>
    )
}
