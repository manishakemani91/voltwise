import { useState, useCallback } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchConnectionRequests } from '../api/connectionRequests'
import type { TableFilters } from '../types'
import Header from '../components/Layout/Header'
import FilterBar from '../components/RequestTable/FilterBar'
import RequestTable from '../components/RequestTable/RequestTable'
import RequestMap from '../components/Map/RequestMap'
import RequestDrawer from '../components/RequestDrawer/RequestDrawer'

/** The filter state the table and map start with on first load. */
const DEFAULT_FILTERS: TableFilters = {
    status: '',
    connection_type: '',
    sort_by: 'submitted_at',
    sort_order: 'desc',
}

/**
 * Root dashboard — Design 4 layout:
 *
 *   ┌───────────────────────────────────┬──────────────┐
 *   │ Header                            │              │
 *   ├───────────────────────────────────┤              │
 *   │ FilterBar                         │  Detail      │
 *   ├───────────────────────────────────┤  panel       │
 *   │ Table (paginated, scrollable)     │  (w-0 when   │
 *   ├───────────────────────────────────┤  closed →    │
 *   │ Map (flex-1, fills rest)          │  w-440 open) │
 *   └───────────────────────────────────┴──────────────┘
 *
 * The detail panel is an inline flex child — it pushes the left column
 * left rather than overlaying it. Width transitions 0 → 440 px on open.
 */
export default function Dashboard() {
    const [filters, setFilters] = useState<TableFilters>(DEFAULT_FILTERS)
    const [selectedId, setSelectedId] = useState<string | null>(null)

    const { data: requests = [] } = useQuery({
        queryKey: ['connection-requests', filters],
        queryFn: () => fetchConnectionRequests(filters),
    })

    const handleFilterChange = useCallback(
        (updated: Partial<TableFilters>) =>
            setFilters(prev => ({ ...prev, ...updated })),
        [],
    )

    const handleCloseDrawer = useCallback(() => setSelectedId(null), [])

    return (
        <div className="flex flex-col h-screen overflow-hidden bg-slate-50">
            <Header />
            <FilterBar filters={filters} onChange={handleFilterChange} />

            {/* Outer row: left stacked column + right sliding panel */}
            <div className="flex flex-1 overflow-hidden min-h-0">

                {/* Left column: table on top, map below */}
                <div className="flex flex-col flex-1 min-w-0 overflow-hidden">

                    {/* Table — fixed height, vertically scrollable with pagination */}
                    <div className="h-[46%] shrink-0 overflow-hidden border-b bg-white">
                        <RequestTable
                            filters={filters}
                            selectedId={selectedId}
                            onSelect={setSelectedId}
                            readonly
                        />
                    </div>

                    {/* Map — fills the remaining height */}
                    <div className="flex-1 overflow-hidden">
                        <RequestMap
                            requests={requests}
                            selectedId={selectedId}
                            onSelect={setSelectedId}
                        />
                    </div>
                </div>

                {/*
                 * Right panel wrapper.
                 * overflow-hidden + transition-[width] creates the push animation:
                 * the inner panel is always 440 px wide; the wrapper clips it
                 * and grows from 0 to 440 px when a row is selected.
                 */}
                <div
                    className={`shrink-0 overflow-hidden border-l border-slate-200 bg-white
                        transition-[width] duration-300 ease-in-out
                        ${selectedId ? 'w-[440px]' : 'w-0'}`}
                >
                    <RequestDrawer requestId={selectedId} onClose={handleCloseDrawer} />
                </div>
            </div>
        </div>
    )
}
