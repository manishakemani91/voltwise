import type { TableFilters, RequestStatus, ConnectionType, SortField } from '../../types'

interface Props {
    filters: TableFilters
    /** Called with only the changed fields — merging is done by the parent. */
    onChange: (updated: Partial<TableFilters>) => void
}

/**
 * Filter bar rendered above the request table.
 * Controls status filter, connection type filter, sort field, and sort direction.
 * All state lives in the parent (Dashboard) so it survives drawer open/close.
 */
export default function FilterBar({ filters, onChange }: Props) {
    const selectClass = 'rounded border border-slate-300 px-3 py-1.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-slate-400'

    return (
        <div className="flex flex-wrap items-center gap-3 px-4 py-3 bg-white border-b shrink-0">

            {/* Status filter */}
            <select
                aria-label="Filter by status"
                value={filters.status}
                onChange={e => onChange({ status: e.target.value as RequestStatus | '' })}
                className={selectClass}
            >
                <option value="">All statuses</option>
                <option value="PENDING">Pending</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
            </select>

            {/* Connection type filter */}
            <select
                aria-label="Filter by type"
                value={filters.connection_type}
                onChange={e => onChange({ connection_type: e.target.value as ConnectionType | '' })}
                className={selectClass}
            >
                <option value="">All types</option>
                <option value="EV_CHARGER">EV Charger</option>
                <option value="RESIDENTIAL">Residential</option>
                <option value="SOLAR">Solar</option>
            </select>

            {/* Sort field */}
            <select
                aria-label="Sort by"
                value={filters.sort_by}
                onChange={e => onChange({ sort_by: e.target.value as SortField })}
                className={selectClass}
            >
                <option value="submitted_at">Submitted date</option>
                <option value="requested_load_kw">Requested load</option>
            </select>

            {/* Sort direction toggle */}
            <button
                onClick={() => onChange({ sort_order: filters.sort_order === 'asc' ? 'desc' : 'asc' })}
                className="rounded border border-slate-300 px-3 py-1.5 text-sm bg-white hover:bg-slate-50"
                title="Toggle sort direction"
            >
                {filters.sort_order === 'asc' ? '↑ Asc' : '↓ Desc'}
            </button>

            {/* Reset all filters to defaults */}
            <button
                onClick={() => onChange({ status: '', connection_type: '', sort_by: 'submitted_at', sort_order: 'desc' })}
                className="rounded border border-slate-300 px-3 py-1.5 text-sm text-slate-500 bg-white hover:bg-slate-50 ml-auto"
            >
                Reset
            </button>
        </div>
    )
}
