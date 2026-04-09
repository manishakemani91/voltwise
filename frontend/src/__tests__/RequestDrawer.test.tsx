import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import React from 'react'
import RequestDrawer from '../components/RequestDrawer/RequestDrawer'
import { ToastProvider } from '../contexts/ToastContext'
import type { ConnectionRequestDetail } from '../types'

// ── Mock the API module ────────────────────────────────────────────────────────

vi.mock('../api/connectionRequests', () => ({
    fetchConnectionRequestDetail: vi.fn(),
    updateRequestFields: vi.fn(),
    updateRequestStatus: vi.fn(),
}))

import { fetchConnectionRequestDetail } from '../api/connectionRequests'

// ── Fixtures ───────────────────────────────────────────────────────────────────

const MOCK_DETAIL: ConnectionRequestDetail = {
    id: 'req-1',
    grid_area_id: 'ga-1',
    latitude: 59.913,
    longitude: 10.740,
    connection_type: 'EV_CHARGER',
    requested_load_kw: 75,
    status: 'APPROVED',
    submitted_at: '2025-03-01T10:00:00Z',
    updated_at: '2025-03-02T09:00:00Z',
    status_history: [
        {
            id: 'h1',
            request_id: 'req-1',
            old_status: null,
            new_status: 'PENDING',
            changed_at: '2025-03-01T10:00:00Z',
            changed_by: 'system',
        },
        {
            id: 'h2',
            request_id: 'req-1',
            old_status: 'PENDING',
            new_status: 'APPROVED',
            changed_at: '2025-03-02T09:00:00Z',
            changed_by: 'admin@voltwise.no',
        },
    ],
}

// ── Test helpers ───────────────────────────────────────────────────────────────

function renderWithQuery(ui: React.ReactElement) {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    return render(<ToastProvider><QueryClientProvider client={qc}>{ui}</QueryClientProvider></ToastProvider>)
}

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('RequestDrawer', () => {
    beforeEach(() => {
        vi.mocked(fetchConnectionRequestDetail).mockResolvedValue(MOCK_DETAIL)
    })

    it('sets aria-hidden when requestId is null (parent wrapper hides it via w-0)', () => {
        const { container } = renderWithQuery(
            <RequestDrawer requestId={null} onClose={vi.fn()} />,
        )
        // The aside is always rendered; visibility is controlled by the parent's w-0.
        // aria-hidden signals the closed state to assistive technology.
        const panel = container.querySelector('aside[aria-hidden="true"]')
        expect(panel).toBeInTheDocument()
    })

    it('removes aria-hidden when requestId is provided (panel is open)', () => {
        const { container } = renderWithQuery(
            <RequestDrawer requestId="req-1" onClose={vi.fn()} />,
        )
        const panel = container.querySelector('aside')
        expect(panel).not.toHaveAttribute('aria-hidden', 'true')
    })

    it('displays the request detail content when open', async () => {
        renderWithQuery(
            <RequestDrawer requestId="req-1" isOpen={true} onClose={vi.fn()} />,
        )
        // Status badge text should be visible
        expect(await screen.findByText('Approved')).toBeInTheDocument()
        // EV Charger badge (also present in the EditForm select options)
        expect(screen.getAllByText('EV Charger').length).toBeGreaterThan(0)
    })

    it('renders both status history entries in the timeline', async () => {
        renderWithQuery(
            <RequestDrawer requestId="req-1" isOpen={true} onClose={vi.fn()} />,
        )
        await screen.findByText('Approved')
        // First history entry: created as PENDING
        expect(screen.getByText(/created as/i)).toBeInTheDocument()
        // Second history entry shows the PENDING → APPROVED transition and responsible user
        expect(screen.getAllByText(/pending/i).length).toBeGreaterThan(0)
        expect(screen.getByText(/admin@voltwise\.no/i)).toBeInTheDocument()
    })

    it('calls onClose when the close button is clicked', async () => {
        const onClose = vi.fn()
        renderWithQuery(
            <RequestDrawer requestId="req-1" isOpen={true} onClose={onClose} />,
        )
        await screen.findByText('Approved')
        fireEvent.click(screen.getByRole('button', { name: /close/i }))
        expect(onClose).toHaveBeenCalled()
    })

    it('calls onClose when the Escape key is pressed', async () => {
        const onClose = vi.fn()
        renderWithQuery(
            <RequestDrawer requestId="req-1" isOpen={true} onClose={onClose} />,
        )
        await screen.findByText('Approved')
        fireEvent.keyDown(document, { key: 'Escape' })
        expect(onClose).toHaveBeenCalled()
    })
})
