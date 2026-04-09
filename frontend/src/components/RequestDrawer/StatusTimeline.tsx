import type { StatusHistoryEntry, RequestStatus } from '../../types'

/** Dot colour for each status value on the timeline. */
const DOT_COLOR: Record<RequestStatus, string> = {
    PENDING: 'bg-amber-500',
    APPROVED: 'bg-emerald-500',
    REJECTED: 'bg-rose-500',
}

function formatDate(iso: string): string {
    return new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(new Date(iso))
}

/**
 * Vertical timeline rendering the full status audit trail for a request.
 * The oldest entry (creation) is at the top; the most recent is at the bottom.
 */
export default function StatusTimeline({ history }: { history: StatusHistoryEntry[] }) {
    if (history.length === 0) return (
        <p className="text-sm text-slate-400">No history recorded.</p>
    )

    return (
        <ol className="relative border-l border-slate-200 space-y-5 pl-5">
            {history.map(entry => (
                <li key={entry.id} className="relative">

                    {/* Coloured dot aligned to the vertical line */}
                    <span
                        className={`absolute -left-[1.35rem] mt-0.5 size-3 rounded-full border-2 border-white ${DOT_COLOR[entry.new_status]}`}
                    />

                    {/* Transition label */}
                    <p className="text-sm font-medium text-slate-800">
                        {entry.old_status
                            ? <>{entry.old_status} → <strong>{entry.new_status}</strong></>
                            : <>Created as <strong>{entry.new_status}</strong></>
                        }
                    </p>

                    {/* Timestamp and actor */}
                    <p className="text-xs text-slate-400 mt-0.5">
                        {formatDate(entry.changed_at)}
                        {entry.changed_by && <> · {entry.changed_by}</>}
                    </p>
                </li>
            ))}
        </ol>
    )
}
