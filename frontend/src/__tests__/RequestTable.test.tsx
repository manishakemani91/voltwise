import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'
import RequestTable from '../components/RequestTable/RequestTable'
import { ToastProvider } from '../contexts/ToastContext'
import type { TableFilters, ConnectionRequestDetail } from '../types'

// ── Mock the API module ────────────────────────────────────────────────────────
// Tests must not hit a real backend — all network calls are replaced by vi.fn().

vi.mock('../api/connectionRequests', () => ({
    fetchConnectionRequests: vi.fn(),
    updateRequestStatus: vi.fn(),
}))

import { fetchConnectionRequests, updateRequestStatus } from '../api/connectionRequests'

// ── Fixtures ───────────────────────────────────────────────────────────────────

const PENDING_REQUEST = {
    id: 'aaa',
    grid_area_id: 'g1',
    latitude: 59.9, longitude: 10.7,
    connection_type: 'EV_CHARGER' as const,
    requested_load_kw: 75,
    status: 'PENDING' as const,
    submitted_at: '2025-03-01T10:00:00Z',
    updated_at: null,
}

const APPROVED_REQUEST = {
    id: 'bbb',
    grid_area_id: 'g1',
    latitude: 59.8, longitude: 10.6,
    connection_type: 'SOLAR' as const,
    requested_load_kw: 50,
    status: 'APPROVED' as const,
    submitted_at: '2025-02-15T08:00:00Z',
    updated_at: null,
}

const DEFAULT_FILTERS: TableFilters = {
    status: '', connection_type: '', sort_by: 'submitted_at', sort_order: 'desc',
}

// ── Test helpers ───────────────────────────────────────────────────────────────

function renderWithQuery(ui: React.ReactElement) {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    return render(<ToastProvider><QueryClientProvider client={qc}>{ui}</QueryClientProvider></ToastProvider>)
}

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('RequestTable', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        vi.mocked(fetchConnectionRequests).mockResolvedValue([PENDING_REQUEST, APPROVED_REQUEST])
    })

    it('renders a row for each returned request', async () => {
        renderWithQuery(
            <RequestTable filters={DEFAULT_FILTERS} selectedId={null} onSelect={vi.fn()} />,
        )
        // Both type badges should appear once data resolves
        expect(await screen.findByText('EV Charger')).toBeInTheDocument()
        expect(screen.getByText('Solar')).toBeInTheDocument()
    })

    it('shows Approve and Reject buttons only on PENDING rows', async () => {
        renderWithQuery(
            <RequestTable filters={DEFAULT_FILTERS} selectedId={null} onSelect={vi.fn()} />,
        )
        await screen.findByText('EV Charger')
        // Exactly one set of action buttons (the PENDING row)
        expect(screen.getAllByText('Approve')).toHaveLength(1)
        expect(screen.getAllByText('Reject')).toHaveLength(1)
    })

    it('calls updateRequestStatus(id, APPROVED) when Approve is clicked', async () => {
        const detail: ConnectionRequestDetail = { ...PENDING_REQUEST, status: 'APPROVED', status_history: [] }
        vi.mocked(updateRequestStatus).mockResolvedValue(detail)

        renderWithQuery(
            <RequestTable filters={DEFAULT_FILTERS} selectedId={null} onSelect={vi.fn()} />,
        )
        fireEvent.click(await screen.findByText('Approve'))
        await waitFor(() => {
            expect(updateRequestStatus).toHaveBeenCalledWith('aaa', 'APPROVED')
        })
    })

    it('calls updateRequestStatus(id, REJECTED) when Reject is clicked', async () => {
        const detail: ConnectionRequestDetail = { ...PENDING_REQUEST, status: 'REJECTED', status_history: [] }
        vi.mocked(updateRequestStatus).mockResolvedValue(detail)

        renderWithQuery(
            <RequestTable filters={DEFAULT_FILTERS} selectedId={null} onSelect={vi.fn()} />,
        )
        fireEvent.click(await screen.findByText('Reject'))
        await waitFor(() => {
            expect(updateRequestStatus).toHaveBeenCalledWith('aaa', 'REJECTED')
        })
    })

    it('calls onSelect with the request id when a row is clicked', async () => {
        const onSelect = vi.fn()
        renderWithQuery(
            <RequestTable filters={DEFAULT_FILTERS} selectedId={null} onSelect={onSelect} />,
        )
        const cell = await screen.findByText('EV Charger')
        fireEvent.click(cell.closest('tr')!)
        expect(onSelect).toHaveBeenCalledWith('aaa')
    })

    it('highlights the selected row with bg-blue-50', async () => {
        renderWithQuery(
            <RequestTable filters={DEFAULT_FILTERS} selectedId="aaa" onSelect={vi.fn()} />,
        )
        const row = (await screen.findByText('EV Charger')).closest('tr')
        expect(row).toHaveClass('bg-blue-50')
    })

    it('shows an empty-state message when no requests match', async () => {
        vi.mocked(fetchConnectionRequests).mockResolvedValue([])
        renderWithQuery(
            <RequestTable filters={DEFAULT_FILTERS} selectedId={null} onSelect={vi.fn()} />,
        )
        expect(await screen.findByText(/no requests match/i)).toBeInTheDocument()
    })

    it('shows a "backend unavailable" state when the API call fails with no cached data', async () => {
        vi.mocked(fetchConnectionRequests).mockRejectedValue(new Error('network error'))
        renderWithQuery(
            <RequestTable filters={DEFAULT_FILTERS} selectedId={null} onSelect={vi.fn()} />,
        )
        expect(await screen.findByText(/backend unavailable/i)).toBeInTheDocument()
    })
})
