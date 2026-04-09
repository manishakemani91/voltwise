import type { RequestStatus } from '../types'

/** Display config for each status value — label and Tailwind colour classes. */
const CONFIG: Record<RequestStatus, { label: string; classes: string }> = {
    PENDING: { label: 'Pending', classes: 'bg-amber-100  text-amber-800' },
    APPROVED: { label: 'Approved', classes: 'bg-emerald-100 text-emerald-800' },
    REJECTED: { label: 'Rejected', classes: 'bg-rose-100   text-rose-800' },
}

export default function StatusBadge({ status }: { status: RequestStatus }) {
    const { label, classes } = CONFIG[status]
    return (
        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${classes}`}>
            {label}
        </span>
    )
}
