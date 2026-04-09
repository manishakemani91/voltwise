import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { updateRequestFields } from '../../api/connectionRequests'
import { useToast } from '../../contexts/ToastContext'
import type { ConnectionRequestDetail, ConnectionType } from '../../types'

interface FormState {
    latitude: string
    longitude: string
    connection_type: ConnectionType
    requested_load_kw: string
}

/**
 * Inline edit form for non-status fields of a connection request.
 * Submits a partial PATCH and invalidates the cache on success.
 */
export default function EditForm({ request }: { request: ConnectionRequestDetail }) {
    const queryClient = useQueryClient()
    const { addToast } = useToast()

    const [form, setForm] = useState<FormState>({
        latitude: String(request.latitude),
        longitude: String(request.longitude),
        connection_type: request.connection_type,
        requested_load_kw: String(request.requested_load_kw),
    })

    const mutation = useMutation({
        mutationFn: () =>
            updateRequestFields(request.id, {
                latitude: parseFloat(form.latitude),
                longitude: parseFloat(form.longitude),
                connection_type: form.connection_type,
                requested_load_kw: parseFloat(form.requested_load_kw),
            }),
        onSuccess: (updated) => {
            queryClient.invalidateQueries({ queryKey: ['connection-requests'] })
            queryClient.invalidateQueries({ queryKey: ['connection-request', request.id] })
            const reverted = updated.status === 'PENDING' && request.status !== 'PENDING'
            addToast(
                'success',
                reverted
                    ? `Changes saved. Status reverted to PENDING from ${request.status}.`
                    : 'Changes saved successfully.',
            )
        },
        onError: (err: any) => {
            const detail = err?.response?.data?.detail
            addToast('error', detail ?? 'Failed to save changes. Please try again.')
        },
    })

    function set(field: keyof FormState, value: string) {
        setForm(prev => ({ ...prev, [field]: value }))
    }

    return (
        <form onSubmit={e => { e.preventDefault(); mutation.mutate() }} className="space-y-4">

            {/* Coordinates */}
            <div className="grid grid-cols-2 gap-3">
                <Field label="Latitude">
                    <input
                        type="number" step="0.0001" value={form.latitude}
                        onChange={e => set('latitude', e.target.value)}
                        className={inputClass}
                    />
                </Field>
                <Field label="Longitude">
                    <input
                        type="number" step="0.0001" value={form.longitude}
                        onChange={e => set('longitude', e.target.value)}
                        className={inputClass}
                    />
                </Field>
            </div>

            {/* Connection type */}
            <Field label="Connection Type">
                <select
                    value={form.connection_type}
                    onChange={e => set('connection_type', e.target.value)}
                    className={inputClass}
                >
                    <option value="EV_CHARGER">EV Charger</option>
                    <option value="RESIDENTIAL">Residential</option>
                    <option value="SOLAR">Solar</option>
                </select>
            </Field>

            {/* Requested load */}
            <Field label="Requested Load (kW)">
                <input
                    type="number" step="0.1" min="0.1" value={form.requested_load_kw}
                    onChange={e => set('requested_load_kw', e.target.value)}
                    className={inputClass}
                />
            </Field>

            {/* Submit row */}
            <div className="flex items-center gap-3">
                <button
                    type="submit"
                    disabled={mutation.isPending}
                    className="rounded bg-slate-900 px-4 py-2 text-sm text-white font-medium hover:bg-slate-700 disabled:opacity-50"
                >
                    {mutation.isPending ? 'Saving…' : 'Save changes'}
                </button>
            </div>
        </form>
    )
}

// ── Helpers ────────────────────────────────────────────────────────────────────

const inputClass = 'w-full rounded border border-slate-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">{label}</label>
            {children}
        </div>
    )
}
